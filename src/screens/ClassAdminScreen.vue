<script setup>
import { computed, ref, watch } from 'vue';
import AppButton from '../components/AppButton.vue';
import {
  bindParticipants,
  createClass,
  updateClassParticipationRule,
} from '../services/classService';
import {
  createExercise,
  createLesson,
  createModule,
  seedBaseCurriculumForClass,
  setExercisePublished,
  setModulePublished,
} from '../services/curriculumService';
import { DEFAULT_PARTICIPATION_RULE } from '../services/gamificationService';

const props = defineProps({
  user: { type: Object, required: true },
  classes: { type: Array, default: () => [] },
  activeClassId: { type: String, default: null },
  modules: { type: Array, default: () => [] },
});

const emit = defineEmits(['select-class', 'classes-changed', 'curriculum-changed']);

const isProf = computed(() => props.user?.role === 'professor');
const activeClass = computed(() =>
  props.classes.find((c) => c.id === props.activeClassId) || props.classes[0] || null
);

const className = ref('');
const classTerm = ref('2026/2');
const studentEmailsInput = ref('');
const monitorEmailsInput = ref('');

const ruleMode = ref(DEFAULT_PARTICIPATION_RULE.mode);
const ruleMaxScore = ref(DEFAULT_PARTICIPATION_RULE.maxScore);
const ruleMasteryWeight = ref(DEFAULT_PARTICIPATION_RULE.masteryWeight);
const ruleBonusWeight = ref(DEFAULT_PARTICIPATION_RULE.bonusWeight);

const modTitle = ref('');
const modDesc = ref('');
const modBadge = ref('');

const lessonModuleId = ref('');
const lessonTitle = ref('');

const exModuleId = ref('');
const exLessonId = ref('');
const exType = ref('mcq');
const exText = ref('');
const exOptA = ref('');
const exOptB = ref('');
const exOptC = ref('');
const exOptD = ref('');
const exAnswerIndex = ref(0);
const exAcceptedAnswers = ref('');
const exHint = ref('');
const exUseGraph = ref(false);
const exGraphKind = ref('linear');
const exGraphA = ref(1);
const exGraphB = ref(0);
const exGraphC = ref(0);
const exGraphBase = ref(2);
const exPublished = ref(true);

const busy = ref(false);
const error = ref('');
const notice = ref('');

watch(
  activeClass,
  (cls) => {
    if (!cls) return;
    studentEmailsInput.value = (cls.studentEmails || []).join('\n');
    monitorEmailsInput.value = (cls.monitorEmails || []).join('\n');
    const r = { ...DEFAULT_PARTICIPATION_RULE, ...(cls.participationRule || {}) };
    ruleMode.value = r.mode;
    ruleMaxScore.value = r.maxScore;
    ruleMasteryWeight.value = r.masteryWeight;
    ruleBonusWeight.value = r.bonusWeight;
  },
  { immediate: true }
);

watch(
  () => props.modules,
  (mods) => {
    if (mods.length > 0 && !mods.some((m) => m.id === lessonModuleId.value)) {
      lessonModuleId.value = mods[0].id;
    }
    if (mods.length > 0 && !mods.some((m) => m.id === exModuleId.value)) {
      exModuleId.value = mods[0].id;
    }
  },
  { immediate: true }
);

const lessonsForExModule = computed(() => {
  const mod = props.modules.find((m) => m.id === exModuleId.value);
  return mod?.lessons || [];
});

watch(lessonsForExModule, (list) => {
  if (list.length > 0 && !list.some((l) => l.id === exLessonId.value)) {
    exLessonId.value = list[0].id;
  } else if (list.length === 0) {
    exLessonId.value = '';
  }
}, { immediate: true });

function parseEmailList(raw) {
  return String(raw || '')
    .split(/[\n,;]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

async function handleCreateClass() {
  error.value = '';
  notice.value = '';
  busy.value = true;
  try {
    const created = await createClass({
      professor: props.user,
      name: className.value,
      term: classTerm.value,
    });
    className.value = '';
    notice.value = `Turma "${created.name}" criada com sucesso.`;
    emit('classes-changed', created.id);
  } catch (err) {
    error.value = err.message || 'Erro ao criar turma.';
  } finally {
    busy.value = false;
  }
}

async function handleBindParticipants() {
  if (!activeClass.value) return;
  error.value = '';
  notice.value = '';
  busy.value = true;
  try {
    await bindParticipants({
      professor: props.user,
      classId: activeClass.value.id,
      studentEmails: parseEmailList(studentEmailsInput.value),
      monitorEmails: parseEmailList(monitorEmailsInput.value),
    });
    notice.value = 'Participantes autorizados atualizados.';
    emit('classes-changed', activeClass.value.id);
  } catch (err) {
    error.value = err.message || 'Erro ao vincular participantes.';
  } finally {
    busy.value = false;
  }
}

async function handleSaveRule() {
  if (!activeClass.value) return;
  error.value = '';
  notice.value = '';
  busy.value = true;
  try {
    await updateClassParticipationRule({
      professor: props.user,
      classId: activeClass.value.id,
      rule: {
        mode: ruleMode.value,
        maxScore: Number(ruleMaxScore.value),
        masteryWeight: Number(ruleMasteryWeight.value),
        bonusWeight: Number(ruleBonusWeight.value),
      },
    });
    notice.value = 'Regra da nota de participação salva.';
    emit('classes-changed', activeClass.value.id);
  } catch (err) {
    error.value = err.message || 'Erro ao salvar regra.';
  } finally {
    busy.value = false;
  }
}

async function handleSeedBase() {
  if (!activeClass.value) return;
  error.value = '';
  notice.value = '';
  busy.value = true;
  try {
    await seedBaseCurriculumForClass({
      professor: props.user,
      classId: activeClass.value.id,
    });
    notice.value = 'Trilha base ICD0002 importada para a turma.';
    emit('curriculum-changed');
  } catch (err) {
    error.value = err.message || 'Erro ao importar trilha base.';
  } finally {
    busy.value = false;
  }
}

async function handleCreateModule() {
  if (!activeClass.value) return;
  error.value = '';
  notice.value = '';
  busy.value = true;
  try {
    await createModule({
      professor: props.user,
      classId: activeClass.value.id,
      title: modTitle.value,
      description: modDesc.value,
      badgeTitle: modBadge.value,
      order: props.modules.length + 1,
      published: true,
    });
    modTitle.value = '';
    modDesc.value = '';
    modBadge.value = '';
    notice.value = 'Módulo criado e publicado.';
    emit('curriculum-changed');
  } catch (err) {
    error.value = err.message || 'Erro ao criar módulo.';
  } finally {
    busy.value = false;
  }
}

async function handleCreateLesson() {
  if (!activeClass.value) return;
  error.value = '';
  notice.value = '';
  busy.value = true;
  try {
    const mod = props.modules.find((m) => m.id === lessonModuleId.value);
    await createLesson({
      professor: props.user,
      classId: activeClass.value.id,
      moduleId: lessonModuleId.value,
      title: lessonTitle.value,
      order: (mod?.lessons?.length || 0) + 1,
      published: true,
    });
    lessonTitle.value = '';
    notice.value = 'Lição adicionada ao módulo.';
    emit('curriculum-changed');
  } catch (err) {
    error.value = err.message || 'Erro ao criar lição.';
  } finally {
    busy.value = false;
  }
}

async function handleCreateExercise() {
  if (!activeClass.value) return;
  error.value = '';
  notice.value = '';
  busy.value = true;
  try {
    const lesson = lessonsForExModule.value.find((l) => l.id === exLessonId.value);
    const graph = exUseGraph.value
      ? {
          kind: exGraphKind.value,
          a: Number(exGraphA.value),
          b: Number(exGraphB.value),
          c: Number(exGraphC.value),
          base: Number(exGraphBase.value),
          yMin: -5,
          yMax: 6,
        }
      : null;

    await createExercise({
      professor: props.user,
      classId: activeClass.value.id,
      moduleId: exModuleId.value,
      lessonId: exLessonId.value,
      type: exType.value,
      text: exText.value,
      options: [exOptA.value, exOptB.value, exOptC.value, exOptD.value],
      answerIndex: Number(exAnswerIndex.value),
      acceptedAnswers: exAcceptedAnswers.value.split(/[,;]+/).map((s) => s.trim()).filter(Boolean),
      hint: exHint.value,
      graph,
      published: exPublished.value,
      order: (lesson?.questions?.length || 0) + 1,
    });

    exText.value = '';
    exOptA.value = '';
    exOptB.value = '';
    exOptC.value = '';
    exOptD.value = '';
    exAcceptedAnswers.value = '';
    exHint.value = '';
    notice.value = exPublished.value ? 'Exercício cadastrado e publicado na trilha.' : 'Exercício salvo como rascunho.';
    emit('curriculum-changed');
  } catch (err) {
    error.value = err.message || 'Erro ao cadastrar exercício.';
  } finally {
    busy.value = false;
  }
}

async function toggleModule(mod) {
  error.value = '';
  try {
    await setModulePublished({
      professor: props.user,
      moduleId: mod.id,
      published: mod.published === false,
    });
    emit('curriculum-changed');
  } catch (err) {
    error.value = err.message;
  }
}

async function toggleExercise(ex) {
  error.value = '';
  try {
    await setExercisePublished({
      professor: props.user,
      exerciseId: ex.id,
      published: ex.published === false,
    });
    emit('curriculum-changed');
  } catch (err) {
    error.value = err.message;
  }
}
</script>

<template>
  <div class="screen">
    <header class="top-bar">
      <div class="top-bar-inner">
        <h1 class="page-title">Gestão de Turmas & Conteúdo</h1>
      </div>
    </header>

    <div class="scroll-area">
      <div class="content">
        <div v-if="!isProf" class="blocked-card">
          <h2>Operação exclusiva de Professor</h2>
          <p class="muted">
            Apenas usuários com perfil Professor autorizado podem criar turmas, vincular participantes ou cadastrar/publicar módulos e exercícios (RN03).
          </p>
        </div>

        <template v-else>
          <p v-if="notice" class="notice-ok">{{ notice }}</p>
          <p v-if="error" class="error-box">{{ error }}</p>

          <div class="grid-two">
            <section class="card">
              <h2 class="heading">1. Criar turma</h2>
              <label class="label">Nome da turma</label>
              <input v-model="className" class="input" placeholder="Ex.: ICD0002 - TADS Turma A" />
              <label class="label">Semestre</label>
              <input v-model="classTerm" class="input" placeholder="2026/2" />
              <AppButton label="Criar turma" :disabled="busy" @click="handleCreateClass" />

              <template v-if="classes.length > 0">
                <label class="label" style="margin-top: 14px">Turma selecionada</label>
                <select
                  class="input"
                  :value="activeClass?.id"
                  @change="emit('select-class', $event.target.value)"
                >
                  <option v-for="cls in classes" :key="cls.id" :value="cls.id">
                    {{ cls.name }} ({{ cls.term }})
                  </option>
                </select>
              </template>
            </section>

            <section v-if="activeClass" class="card">
              <h2 class="heading">2. Vincular participantes (@edu.udesc.br)</h2>
              <label class="label">E-mails dos alunos (um por linha ou vírgula)</label>
              <textarea v-model="studentEmailsInput" rows="3" class="input" placeholder="aluno@edu.udesc.br" />
              <label class="label">E-mails dos monitores</label>
              <textarea v-model="monitorEmailsInput" rows="2" class="input" placeholder="monitor@edu.udesc.br" />
              <AppButton label="Salvar vínculos" :disabled="busy" @click="handleBindParticipants" />
            </section>
          </div>

          <template v-if="activeClass">
            <div class="grid-two">
              <section class="card">
                <h2 class="heading">3. Regra da nota de participação</h2>
                <label class="label">Modelo de cálculo</label>
                <select v-model="ruleMode" class="input">
                  <option value="mastery_weighted">Maestria + Emblemas de metas (ponderado)</option>
                  <option value="mastery_only">Somente emblemas de maestria</option>
                </select>
                <div class="row-three">
                  <div>
                    <label class="label">Nota máx.</label>
                    <input v-model.number="ruleMaxScore" type="number" step="0.5" min="1" class="input" />
                  </div>
                  <div>
                    <label class="label">Peso maestria</label>
                    <input v-model.number="ruleMasteryWeight" type="number" step="0.1" min="0" class="input" />
                  </div>
                  <div>
                    <label class="label">Peso metas</label>
                    <input v-model.number="ruleBonusWeight" type="number" step="0.1" min="0" class="input" />
                  </div>
                </div>
                <AppButton label="Salvar regra" variant="ghost" :disabled="busy" @click="handleSaveRule" />
              </section>

              <section class="card">
                <h2 class="heading">4. Trilha inicial & Módulos</h2>
                <p class="muted">Importe os 4 módulos padrão de Introdução ao Cálculo ou crie novos módulos e lições.</p>
                <AppButton
                  label="Importar trilha base ICD0002"
                  variant="success"
                  :disabled="busy"
                  @click="handleSeedBase"
                />

                <div class="divider" />
                <label class="label">Novo módulo</label>
                <input v-model="modTitle" class="input" placeholder="Título do módulo" />
                <input v-model="modDesc" class="input" placeholder="Descrição curta" style="margin-top: 8px" />
                <input v-model="modBadge" class="input" placeholder="Nome do emblema de maestria" style="margin-top: 8px" />
                <AppButton label="Criar módulo" :disabled="busy" @click="handleCreateModule" />

                <template v-if="modules.length > 0">
                  <div class="divider" />
                  <label class="label">Nova lição em módulo</label>
                  <select v-model="lessonModuleId" class="input">
                    <option v-for="m in modules" :key="m.id" :value="m.id">{{ m.title }}</option>
                  </select>
                  <input v-model="lessonTitle" class="input" placeholder="Título da lição" style="margin-top: 8px" />
                  <AppButton label="Criar lição" variant="ghost" :disabled="busy" @click="handleCreateLesson" />
                </template>
              </section>
            </div>

            <section v-if="modules.length > 0" class="card">
              <h2 class="heading">5. Cadastrar e publicar exercício</h2>
              <div class="grid-two">
                <div>
                  <label class="label">Módulo</label>
                  <select v-model="exModuleId" class="input">
                    <option v-for="m in modules" :key="m.id" :value="m.id">{{ m.title }}</option>
                  </select>
                </div>
                <div>
                  <label class="label">Lição</label>
                  <select v-model="exLessonId" class="input">
                    <option v-for="l in lessonsForExModule" :key="l.id" :value="l.id">{{ l.title }}</option>
                  </select>
                </div>
              </div>

              <div class="grid-two">
                <div>
                  <label class="label">Tipo de questão</label>
                  <select v-model="exType" class="input">
                    <option value="mcq">Múltipla escolha (4 opções)</option>
                    <option value="numeric">Resposta numérica / simplificada</option>
                  </select>
                </div>
                <div class="check-wrap">
                  <label class="check-label">
                    <input v-model="exPublished" type="checkbox" />
                    Publicar imediatamente para a turma
                  </label>
                  <label class="check-label">
                    <input v-model="exUseGraph" type="checkbox" />
                    Incluir gráfico cartesiano
                  </label>
                </div>
              </div>

              <label class="label">Enunciado</label>
              <textarea v-model="exText" rows="2" class="input" placeholder="Ex.: Quanto vale f(2) para f(x) = 3x - 1?" />

              <div v-if="exType === 'mcq'" class="grid-two">
                <input v-model="exOptA" class="input" placeholder="Alternativa A" />
                <input v-model="exOptB" class="input" placeholder="Alternativa B" />
                <input v-model="exOptC" class="input" placeholder="Alternativa C" />
                <input v-model="exOptD" class="input" placeholder="Alternativa D" />
                <div>
                  <label class="label">Alternativa correta</label>
                  <select v-model.number="exAnswerIndex" class="input">
                    <option :value="0">A</option>
                    <option :value="1">B</option>
                    <option :value="2">C</option>
                    <option :value="3">D</option>
                  </select>
                </div>
              </div>

              <div v-else>
                <label class="label">Respostas aceitas (separadas por vírgula)</label>
                <input v-model="exAcceptedAnswers" class="input" placeholder="Ex.: 5, 5.0" />
              </div>

              <div v-if="exUseGraph" class="graph-config">
                <label class="label">Configuração do gráfico</label>
                <div class="row-three">
                  <select v-model="exGraphKind" class="input">
                    <option value="linear">Linear (ax + b)</option>
                    <option value="quadratic">Quadrática (ax² + bx + c)</option>
                    <option value="exponential">Exponencial (a·baseˣ + b)</option>
                  </select>
                  <input v-model.number="exGraphA" type="number" step="0.5" class="input" placeholder="a" />
                  <input v-model.number="exGraphB" type="number" step="0.5" class="input" placeholder="b" />
                  <input v-if="exGraphKind === 'quadratic'" v-model.number="exGraphC" type="number" step="0.5" class="input" placeholder="c" />
                  <input v-if="exGraphKind === 'exponential'" v-model.number="exGraphBase" type="number" step="0.5" class="input" placeholder="base" />
                </div>
              </div>

              <label class="label">Dica pedagógica (exibida ao errar)</label>
              <input v-model="exHint" class="input" placeholder="Dica para ajudar o aluno a deduzir a resposta" />
              <AppButton label="Salvar exercício" :disabled="busy || !exLessonId" @click="handleCreateExercise" />
            </section>

            <section v-if="modules.length > 0" class="card">
              <h2 class="heading">6. Módulos e exercícios da turma</h2>
              <div v-for="m in modules" :key="m.id" class="mod-row">
                <div class="mod-head">
                  <div>
                    <strong>{{ m.title }}</strong>
                    <span class="badge-pub" :class="{ 'is-off': m.published === false }">
                      {{ m.published === false ? 'Oculto' : 'Publicado' }}
                    </span>
                  </div>
                  <button type="button" class="toggle-btn" @click="toggleModule(m)">
                    {{ m.published === false ? 'Publicar módulo' : 'Ocultar módulo' }}
                  </button>
                </div>

                <div v-for="l in m.lessons" :key="l.id" class="lesson-block">
                  <div class="lesson-title">{{ l.title }} ({{ (l.questions || []).length }} questões)</div>
                  <div v-for="ex in l.questions" :key="ex.id" class="ex-row">
                    <span class="ex-text">{{ ex.text }}</span>
                    <button type="button" class="toggle-btn" @click="toggleExercise(ex)">
                      {{ ex.published === false ? 'Publicar' : 'Publicado' }}
                    </button>
                  </div>
                </div>
              </div>
            </section>
          </template>
        </template>
      </div>
    </div>
  </div>
</template>

<style scoped>
.screen {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-height: 0;
}

.top-bar {
  border-bottom: 2px solid var(--border);
  background: var(--card);
}

.top-bar-inner {
  max-width: 1120px;
  margin: 0 auto;
  padding: 14px 16px;
}

.page-title {
  margin: 0;
  font-size: 20px;
  font-weight: 900;
  color: var(--text);
}

.scroll-area {
  flex: 1;
  overflow-y: auto;
}

.content {
  max-width: 1120px;
  margin: 0 auto;
  padding: 16px 16px 40px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.grid-two {
  display: grid;
  grid-template-columns: 1fr;
  gap: 14px;
}

.row-three {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
}

.card,
.blocked-card {
  background: var(--card);
  border: 2px solid var(--border);
  border-radius: 18px;
  padding: 16px;
}

.heading {
  margin: 0 0 10px;
  font-size: 17px;
  font-weight: 900;
  color: var(--text);
}

.label {
  display: block;
  font-size: 13px;
  font-weight: 800;
  color: var(--text);
  margin: 10px 0 6px;
}

.input {
  width: 100%;
  border: 2px solid var(--border);
  border-radius: 12px;
  padding: 10px 12px;
  font-size: 14px;
  background: var(--surface);
  color: var(--text);
}

.check-wrap {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 8px;
  padding-top: 12px;
}

.check-label {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  font-weight: 700;
}

.graph-config {
  margin-top: 8px;
  padding: 10px;
  background: var(--surface);
  border-radius: 12px;
}

.divider {
  height: 1px;
  background: var(--border);
  margin: 14px 0;
}

.mod-row {
  border-top: 1px solid var(--border);
  padding: 12px 0;
}

.mod-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
}

.badge-pub {
  margin-left: 8px;
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 800;
  background: var(--green-light);
  color: var(--green-dark);
}

.badge-pub.is-off {
  background: var(--locked);
  color: var(--body);
}

.lesson-block {
  margin: 8px 0 0 12px;
}

.lesson-title {
  font-size: 13px;
  font-weight: 800;
  color: var(--primary);
}

.ex-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  padding: 6px 0;
  border-bottom: 1px dashed var(--border);
}

.ex-text {
  font-size: 13px;
  color: var(--text);
}

.toggle-btn {
  padding: 5px 10px;
  border-radius: 8px;
  border: 1px solid var(--border);
  font-size: 12px;
  font-weight: 800;
  color: var(--primary);
  background: var(--card);
}

.muted {
  color: var(--muted);
  font-size: 13px;
}

.notice-ok {
  background: var(--green-light);
  color: var(--green-dark);
  padding: 10px 12px;
  border-radius: 12px;
  font-weight: 700;
  font-size: 13px;
  margin: 0;
}

.error-box {
  background: var(--error-light);
  color: var(--error-dark);
  padding: 10px 12px;
  border-radius: 12px;
  font-weight: 700;
  font-size: 13px;
  margin: 0;
}

@media (min-width: 768px) {
  .top-bar-inner {
    padding: 14px 28px;
  }

  .content {
    padding: 24px 28px 48px;
  }

  .grid-two {
    grid-template-columns: repeat(2, 1fr);
  }
}
</style>
