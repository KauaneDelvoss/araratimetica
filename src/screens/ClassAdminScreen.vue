<script setup>
import { computed, ref, watch } from 'vue';
import AppButton from '../components/AppButton.vue';
import AppSheet from '../components/AppSheet.vue';
import {
  bindParticipants,
  createClass,
  deleteClass,
  regenerateClassCode,
  updateClassInfo,
  updateClassParticipationRule,
} from '../services/classService';
import {
  createExercise,
  createLesson,
  createModule,
  deleteExercise,
  deleteLesson,
  deleteModule,
  seedBaseCurriculumForClass,
  setExercisePublished,
  setModulePublished,
  updateExercise,
  updateLesson,
  updateModule,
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

// Abas dentro da turma e janela de formulário aberta.
const TABS = [
  { id: 'conteudo', label: 'Conteúdo' },
  { id: 'pessoas', label: 'Pessoas' },
  { id: 'nota', label: 'Nota' },
];
const section = ref('conteudo');
const sheet = ref(null); // null | 'class' | 'module' | 'lesson' | 'exercise'

// editingId: null ao criar; id do item ao editar (a mesma janela serve para os dois).
const editingId = ref(null);
const editingGraph = ref(null);

const SHEET_TITLES = {
  class: ['Nova turma', 'Editar turma'],
  module: ['Novo módulo', 'Editar módulo'],
  lesson: ['Nova lição', 'Editar lição'],
  exercise: ['Novo exercício', 'Editar exercício'],
};
const sheetTitle = computed(() => (SHEET_TITLES[sheet.value] || ['', ''])[editingId.value ? 1 : 0]);

const className = ref('');
const classTerm = ref('2026/2');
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
const OPTION_KEYS = ['A', 'B', 'C', 'D'];
const exOptions = ref(['', '', '', '']);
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

const studentEmails = computed(() =>
  [...(activeClass.value?.studentEmails || [])].sort((a, b) => a.localeCompare(b))
);
const lessonCount = computed(() =>
  props.modules.reduce((acc, m) => acc + (m.lessons?.length || 0), 0)
);

watch(
  activeClass,
  (cls) => {
    if (!cls) return;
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

function clearMessages() {
  error.value = '';
  notice.value = '';
}

function resetForm(kind) {
  if (kind === 'class') {
    className.value = '';
    classTerm.value = '2026/2';
  } else if (kind === 'module') {
    modTitle.value = '';
    modDesc.value = '';
    modBadge.value = '';
  } else if (kind === 'lesson') {
    lessonTitle.value = '';
  } else if (kind === 'exercise') {
    exType.value = 'mcq';
    exText.value = '';
    exOptions.value = ['', '', '', ''];
    exAnswerIndex.value = 0;
    exAcceptedAnswers.value = '';
    exHint.value = '';
    exUseGraph.value = false;
    exGraphKind.value = 'linear';
    exGraphA.value = 1;
    exGraphB.value = 0;
    exGraphC.value = 0;
    exGraphBase.value = 2;
    exPublished.value = true;
  }
}

// Abre a janela de edição já preenchida com os dados do item.
function openEdit(kind, item, { moduleId = null } = {}) {
  clearMessages();
  editingId.value = item.id;
  if (kind === 'class') {
    className.value = item.name || '';
    classTerm.value = item.term || '';
  } else if (kind === 'module') {
    modTitle.value = item.title || '';
    modDesc.value = item.description || '';
    modBadge.value = item.badge?.title || '';
  } else if (kind === 'lesson') {
    lessonModuleId.value = moduleId || item.moduleId;
    lessonTitle.value = item.title || '';
  } else if (kind === 'exercise') {
    exModuleId.value = item.moduleId;
    exLessonId.value = item.lessonId;
    exType.value = item.type === 'numeric' ? 'numeric' : 'mcq';
    exText.value = item.text || '';
    const opts = [...(item.options || [])];
    while (opts.length < 4) opts.push('');
    exOptions.value = opts.slice(0, 4);
    exAnswerIndex.value = Number(item.answerIndex ?? item.answer ?? 0);
    exAcceptedAnswers.value = (item.acceptedAnswers || []).join(', ');
    exHint.value = item.hint || '';
    exUseGraph.value = Boolean(item.graph);
    editingGraph.value = item.graph || null;
    if (item.graph) {
      exGraphKind.value = item.graph.kind || 'linear';
      exGraphA.value = item.graph.a ?? 1;
      exGraphB.value = item.graph.b ?? 0;
      exGraphC.value = item.graph.c ?? 0;
      exGraphBase.value = item.graph.base ?? 2;
    }
    exPublished.value = item.published !== false;
  }
  sheet.value = kind;
}

// Abre a janela já com o módulo/lição de onde o botão foi tocado.
function openSheet(kind, { moduleId = null, lessonId = null } = {}) {
  clearMessages();
  editingId.value = null;
  editingGraph.value = null;
  resetForm(kind);
  if (kind === 'lesson' && moduleId) lessonModuleId.value = moduleId;
  if (kind === 'exercise') {
    if (moduleId) exModuleId.value = moduleId;
    if (lessonId) exLessonId.value = lessonId;
  }
  sheet.value = kind;
}

function closeSheet() {
  if (busy.value) return;
  sheet.value = null;
  editingId.value = null;
  error.value = '';
}

// Botão "Salvar" da janela: cria ou atualiza, conforme o modo.
function submitSheet() {
  const kind = sheet.value;
  const editing = Boolean(editingId.value);
  if (kind === 'class') return editing ? handleUpdateClass() : handleCreateClass();
  if (kind === 'module') return editing ? handleUpdateModule() : handleCreateModule();
  if (kind === 'lesson') return editing ? handleUpdateLesson() : handleCreateLesson();
  if (kind === 'exercise') return editing ? handleUpdateExercise() : handleCreateExercise();
  return undefined;
}

const submitLabel = computed(() => {
  const editing = Boolean(editingId.value);
  if (editing) return 'Salvar alterações';
  return {
    class: 'Criar turma',
    module: 'Criar módulo',
    lesson: 'Criar lição',
    exercise: 'Salvar exercício',
  }[sheet.value] || 'Salvar';
});

const submitDisabled = computed(() => {
  if (busy.value) return true;
  if (sheet.value === 'lesson') return !lessonModuleId.value;
  if (sheet.value === 'exercise') return !exLessonId.value;
  return false;
});

const deleteLabel = computed(() => ({
  class: 'Excluir turma',
  module: 'Excluir módulo',
  lesson: 'Excluir lição',
  exercise: 'Excluir exercício',
}[sheet.value] || 'Excluir'));

function handleUpdateClass() {
  return run(async () => {
    await updateClassInfo({
      professor: props.user,
      classId: editingId.value,
      name: className.value,
      term: classTerm.value,
    });
    emit('classes-changed', editingId.value);
    return 'Turma atualizada.';
  });
}

function handleUpdateModule() {
  return run(async () => {
    await updateModule({
      professor: props.user,
      moduleId: editingId.value,
      title: modTitle.value,
      description: modDesc.value,
      badgeTitle: modBadge.value,
    });
    emit('curriculum-changed');
    return 'Módulo atualizado.';
  });
}

function handleUpdateLesson() {
  return run(async () => {
    await updateLesson({ professor: props.user, lessonId: editingId.value, title: lessonTitle.value });
    emit('curriculum-changed');
    return 'Lição atualizada.';
  });
}

function buildGraphFromForm() {
  if (!exUseGraph.value) return null;
  return {
    // Mantém os limites dos eixos de um gráfico já existente.
    ...(editingGraph.value || { yMin: -5, yMax: 6 }),
    kind: exGraphKind.value,
    a: Number(exGraphA.value),
    b: Number(exGraphB.value),
    c: Number(exGraphC.value),
    base: Number(exGraphBase.value),
  };
}

function exerciseFormFields() {
  return {
    moduleId: exModuleId.value,
    lessonId: exLessonId.value,
    type: exType.value,
    text: exText.value,
    options: [...exOptions.value],
    answerIndex: Number(exAnswerIndex.value),
    acceptedAnswers: exAcceptedAnswers.value.split(/[,;]+/).map((s) => s.trim()).filter(Boolean),
    hint: exHint.value,
    graph: buildGraphFromForm(),
    published: exPublished.value,
  };
}

function handleUpdateExercise() {
  return run(async () => {
    await updateExercise({ professor: props.user, exerciseId: editingId.value, ...exerciseFormFields() });
    emit('curriculum-changed');
    return 'Exercício atualizado.';
  });
}

// Exclusão sempre pede confirmação, porque não dá para desfazer.
function handleDelete() {
  const kind = sheet.value;
  const id = editingId.value;
  const classId = activeClass.value?.id;
  if (!kind || !id || !classId) return undefined;

  if (kind === 'class') {
    const cls = props.classes.find((c) => c.id === id);
    const typed = window.prompt(
      `Excluir a turma "${cls?.name}"?\n\nIsso apaga todo o conteúdo, o progresso e as notas dos alunos e os pedidos de ajuda. Não dá para desfazer.\n\nDigite o nome da turma para confirmar:`
    );
    if (typed === null) return undefined;
    if (typed.trim() !== String(cls?.name || '').trim()) {
      error.value = 'O nome digitado não confere. A turma não foi excluída.';
      return undefined;
    }
    return run(async () => {
      await deleteClass({ professor: props.user, classId: id });
      editingId.value = null;
      emit('classes-changed', null);
      return `Turma "${cls?.name}" excluída.`;
    });
  }

  if (kind === 'module') {
    const mod = props.modules.find((m) => m.id === id);
    const lessons = mod?.lessons || [];
    const exCount = lessons.reduce((acc, l) => acc + (l.questions || []).length, 0);
    if (!window.confirm(
      `Excluir o módulo "${mod?.title}"?\n\nIsso apaga ${lessons.length} lições e ${exCount} exercícios. Os alunos perdem o progresso dessas lições. Não dá para desfazer.`
    )) return undefined;
    return run(async () => {
      await deleteModule({ professor: props.user, classId, moduleId: id });
      editingId.value = null;
      emit('curriculum-changed');
      return 'Módulo excluído.';
    });
  }

  if (kind === 'lesson') {
    const lesson = props.modules.flatMap((m) => m.lessons || []).find((l) => l.id === id);
    const exCount = (lesson?.questions || []).length;
    if (!window.confirm(
      `Excluir a lição "${lesson?.title}"?\n\nIsso apaga ${exCount} exercícios. Os alunos perdem o progresso desta lição. Não dá para desfazer.`
    )) return undefined;
    return run(async () => {
      await deleteLesson({ professor: props.user, classId, lessonId: id });
      editingId.value = null;
      emit('curriculum-changed');
      return 'Lição excluída.';
    });
  }

  if (kind === 'exercise') {
    if (!window.confirm('Excluir este exercício? Não dá para desfazer.')) return undefined;
    return run(async () => {
      await deleteExercise({ professor: props.user, exerciseId: id });
      editingId.value = null;
      emit('curriculum-changed');
      return 'Exercício excluído.';
    });
  }
  return undefined;
}

async function run(action, { successMessage, closeOnSuccess = true } = {}) {
  clearMessages();
  busy.value = true;
  try {
    const msg = await action();
    notice.value = msg || successMessage || '';
    if (closeOnSuccess) sheet.value = null;
  } catch (err) {
    error.value = err?.message || 'Não foi possível concluir a operação.';
  } finally {
    busy.value = false;
  }
}

function handleCreateClass() {
  return run(async () => {
    const created = await createClass({
      professor: props.user,
      name: className.value,
      term: classTerm.value,
    });
    className.value = '';
    section.value = 'pessoas';
    emit('classes-changed', created.id);
    return `Turma "${created.name}" criada. Código para os alunos: ${created.joinCode}`;
  });
}

function handleRegenerateCode() {
  if (!activeClass.value) return;
  if (activeClass.value.joinCode && !window.confirm('Gerar um novo código? O código atual deixa de funcionar.')) {
    return;
  }
  return run(async () => {
    const code = await regenerateClassCode({ professor: props.user, classId: activeClass.value.id });
    emit('classes-changed', activeClass.value.id);
    return `Novo código da turma: ${code}`;
  });
}

async function copyCode() {
  const code = activeClass.value?.joinCode;
  if (!code) return;
  clearMessages();
  try {
    await navigator.clipboard.writeText(code);
    notice.value = `Código ${code} copiado.`;
  } catch {
    notice.value = `Código da turma: ${code}`;
  }
}

function handleBindParticipants() {
  if (!activeClass.value) return;
  return run(async () => {
    await bindParticipants({
      professor: props.user,
      classId: activeClass.value.id,
      monitorEmails: parseEmailList(monitorEmailsInput.value),
    });
    emit('classes-changed', activeClass.value.id);
    return 'Monitores atualizados.';
  });
}

function handleSaveRule() {
  if (!activeClass.value) return;
  return run(async () => {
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
    emit('classes-changed', activeClass.value.id);
    return 'Regra da nota de participação salva.';
  });
}

function handleSeedBase() {
  if (!activeClass.value) return;
  return run(async () => {
    await seedBaseCurriculumForClass({ professor: props.user, classId: activeClass.value.id });
    emit('curriculum-changed');
    return 'Trilha base ICD0002 importada para a turma.';
  });
}

function handleCreateModule() {
  if (!activeClass.value) return;
  return run(async () => {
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
    emit('curriculum-changed');
    return 'Módulo criado e publicado.';
  });
}

function handleCreateLesson() {
  if (!activeClass.value) return;
  return run(async () => {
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
    emit('curriculum-changed');
    return 'Lição adicionada ao módulo.';
  });
}

function handleCreateExercise() {
  if (!activeClass.value) return;
  return run(async () => {
    const lesson = lessonsForExModule.value.find((l) => l.id === exLessonId.value);
    await createExercise({
      professor: props.user,
      classId: activeClass.value.id,
      ...exerciseFormFields(),
      order: (lesson?.questions?.length || 0) + 1,
    });
    const published = exPublished.value;
    resetForm('exercise');
    emit('curriculum-changed');
    return published ? 'Exercício cadastrado e publicado na trilha.' : 'Exercício salvo como rascunho.';
  });
}

async function toggleModule(mod) {
  clearMessages();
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
  clearMessages();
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
        <h1 class="page-title">Turmas</h1>
        <button v-if="isProf" type="button" class="link-btn" @click="openSheet('class')">+ Nova turma</button>
      </div>
    </header>

    <div class="scroll-area">
      <div class="content">
        <div v-if="!isProf" class="card">
          <h2 class="heading">Operação exclusiva de Professor</h2>
          <p class="muted">
            Apenas usuários com perfil Professor autorizado podem criar turmas, vincular monitores ou cadastrar/publicar módulos e exercícios (RN03).
          </p>
        </div>

        <template v-else>
          <p v-if="notice" class="notice-ok">{{ notice }}</p>
          <p v-if="error && !sheet" class="error-box">{{ error }}</p>

          <!-- Sem turmas -->
          <section v-if="classes.length === 0" class="card empty">
            <h2 class="heading">Crie sua primeira turma</h2>
            <p class="muted">Ao criar a turma, o app gera um código para os alunos entrarem.</p>
            <AppButton label="Criar turma" @click="openSheet('class')" />
          </section>

          <template v-else-if="activeClass">
            <!-- Cabeçalho da turma -->
            <section class="card class-head">
              <label class="label" for="admin-class-select">Turma</label>
              <select
                id="admin-class-select"
                class="input"
                :value="activeClass.id"
                @change="emit('select-class', $event.target.value)"
              >
                <option v-for="cls in classes" :key="cls.id" :value="cls.id">
                  {{ cls.name }} ({{ cls.term }})
                </option>
              </select>
              <div class="code-inline">
                <span class="muted">Código:</span>
                <template v-if="activeClass.joinCode">
                  <strong class="code-small">{{ activeClass.joinCode }}</strong>
                  <button type="button" class="link-btn" @click="copyCode">Copiar</button>
                </template>
                <button v-else type="button" class="link-btn" :disabled="busy" @click="handleRegenerateCode">
                  Gerar código
                </button>
                <button type="button" class="link-btn edit-class" @click="openEdit('class', activeClass)">
                  Editar turma
                </button>
              </div>
            </section>

            <!-- Abas -->
            <nav class="tabs" role="tablist" aria-label="Seções da turma">
              <button
                v-for="t in TABS"
                :key="t.id"
                type="button"
                role="tab"
                class="tab"
                :class="{ 'is-active': section === t.id }"
                :aria-selected="section === t.id"
                @click="section = t.id"
              >
                {{ t.label }}
              </button>
            </nav>

            <!-- Conteúdo -->
            <template v-if="section === 'conteudo'">
              <section v-if="modules.length === 0" class="card empty">
                <h2 class="heading">Esta turma ainda não tem conteúdo</h2>
                <p class="muted">Importe os 4 módulos padrão de Introdução ao Cálculo ou comece do zero.</p>
                <AppButton label="Importar trilha base ICD0002" variant="success" :disabled="busy" @click="handleSeedBase" />
                <AppButton label="Criar módulo" variant="ghost" :disabled="busy" @click="openSheet('module')" />
              </section>

              <template v-else>
                <div class="toolbar">
                  <span class="muted">{{ modules.length }} módulos • {{ lessonCount }} lições</span>
                  <button type="button" class="pill-btn" @click="openSheet('module')">+ Módulo</button>
                </div>

                <section v-for="(m, mi) in modules" :key="m.id" class="card mod-card">
                  <div class="mod-head">
                    <div class="mod-title-wrap">
                      <span class="eyebrow">MÓDULO {{ mi + 1 }}</span>
                      <strong class="mod-title">{{ m.title }}</strong>
                      <span class="badge-pub" :class="{ 'is-off': m.published === false }">
                        {{ m.published === false ? 'Oculto' : 'Publicado' }}
                      </span>
                    </div>
                    <div class="row-actions">
                      <button type="button" class="toggle-btn" @click="toggleModule(m)">
                        {{ m.published === false ? 'Publicar' : 'Ocultar' }}
                      </button>
                      <button type="button" class="toggle-btn" @click="openEdit('module', m)">Editar</button>
                    </div>
                  </div>

                  <p v-if="(m.lessons || []).length === 0" class="muted">Nenhuma lição ainda.</p>

                  <div v-for="l in m.lessons" :key="l.id" class="lesson-block">
                    <div class="lesson-head">
                      <div class="lesson-title-wrap">
                        <span class="lesson-title">{{ l.title }}</span>
                        <span class="muted">{{ (l.questions || []).length }} questões</span>
                      </div>
                      <button type="button" class="toggle-btn" @click="openEdit('lesson', l, { moduleId: m.id })">
                        Editar
                      </button>
                    </div>
                    <div v-for="ex in l.questions" :key="ex.id" class="ex-row">
                      <span class="ex-text" :class="{ 'is-off': ex.published === false }">{{ ex.text }}</span>
                      <div class="row-actions">
                        <button type="button" class="toggle-btn" @click="toggleExercise(ex)">
                          {{ ex.published === false ? 'Publicar' : 'Ocultar' }}
                        </button>
                        <button type="button" class="toggle-btn" @click="openEdit('exercise', ex)">Editar</button>
                      </div>
                    </div>
                    <button
                      type="button"
                      class="add-row"
                      @click="openSheet('exercise', { moduleId: m.id, lessonId: l.id })"
                    >
                      + Exercício
                    </button>
                  </div>

                  <button type="button" class="add-row add-lesson" @click="openSheet('lesson', { moduleId: m.id })">
                    + Lição neste módulo
                  </button>
                </section>
              </template>
            </template>

            <!-- Pessoas -->
            <template v-else-if="section === 'pessoas'">
              <section class="card">
                <h2 class="heading">Código da turma</h2>
                <div class="code-box">
                  <strong v-if="activeClass.joinCode" class="code-value">{{ activeClass.joinCode }}</strong>
                  <span v-else class="muted">Esta turma ainda não tem código.</span>
                  <div class="code-actions">
                    <button v-if="activeClass.joinCode" type="button" class="pill-btn" @click="copyCode">Copiar</button>
                    <button type="button" class="pill-btn" :disabled="busy" @click="handleRegenerateCode">
                      {{ activeClass.joinCode ? 'Gerar novo código' : 'Gerar código' }}
                    </button>
                  </div>
                </div>
                <p class="muted">Os alunos digitam este código na aba Trilha para entrar na turma.</p>
              </section>

              <section class="card">
                <h2 class="heading">Alunos ({{ studentEmails.length }})</h2>
                <p v-if="studentEmails.length === 0" class="muted">
                  Nenhum aluno entrou ainda. Compartilhe o código acima.
                </p>
                <ul v-else class="people-list">
                  <li v-for="email in studentEmails" :key="email">{{ email }}</li>
                </ul>
              </section>

              <section class="card">
                <h2 class="heading">Monitores</h2>
                <p class="muted">Monitores são vinculados por e-mail @edu.udesc.br.</p>
                <label class="label" for="monitor-emails">E-mails (um por linha ou vírgula)</label>
                <textarea
                  id="monitor-emails"
                  v-model="monitorEmailsInput"
                  rows="3"
                  class="input"
                  placeholder="monitor@edu.udesc.br"
                />
                <AppButton label="Salvar monitores" :disabled="busy" @click="handleBindParticipants" />
              </section>
            </template>

            <!-- Nota -->
            <section v-else class="card">
              <h2 class="heading">Regra da nota de participação</h2>
              <p class="muted">
                Emblemas de maestria (1 por módulo) e de metas formam a nota de cada aluno nesta turma.
              </p>
              <label class="label" for="rule-mode">Modelo de cálculo</label>
              <select id="rule-mode" v-model="ruleMode" class="input">
                <option value="mastery_weighted">Maestria + Emblemas de metas (ponderado)</option>
                <option value="mastery_only">Somente emblemas de maestria</option>
              </select>
              <div class="row-three">
                <div>
                  <label class="label">Nota máx.</label>
                  <input v-model.number="ruleMaxScore" type="number" step="0.5" min="1" class="input" inputmode="decimal" />
                </div>
                <div>
                  <label class="label">Peso maestria</label>
                  <input v-model.number="ruleMasteryWeight" type="number" step="0.1" min="0" class="input" inputmode="decimal" />
                </div>
                <div>
                  <label class="label">Peso metas</label>
                  <input v-model.number="ruleBonusWeight" type="number" step="0.1" min="0" class="input" inputmode="decimal" />
                </div>
              </div>
              <AppButton label="Salvar regra" :disabled="busy" @click="handleSaveRule" />
            </section>
          </template>
        </template>
      </div>
    </div>

    <!-- Janelas de formulário -->
    <AppSheet :open="sheet !== null" :title="sheetTitle" @close="closeSheet">
      <p v-if="error" class="error-box sheet-error">{{ error }}</p>

      <template v-if="sheet === 'class'">
        <label class="label" for="class-name">Nome da turma</label>
        <input id="class-name" v-model="className" class="input" placeholder="Ex.: ICD0002 - TADS Turma A" />
        <label class="label" for="class-term">Semestre</label>
        <input id="class-term" v-model="classTerm" class="input" placeholder="2026/2" />
      </template>

      <template v-else-if="sheet === 'module'">
        <label class="label" for="mod-title">Título do módulo</label>
        <input id="mod-title" v-model="modTitle" class="input" placeholder="Ex.: Limites" />
        <label class="label" for="mod-desc">Descrição curta</label>
        <input id="mod-desc" v-model="modDesc" class="input" placeholder="Opcional" />
        <label class="label" for="mod-badge">Nome do emblema de maestria</label>
        <input id="mod-badge" v-model="modBadge" class="input" placeholder="Ex.: Mestre dos Limites" />
      </template>

      <template v-else-if="sheet === 'lesson'">
        <label class="label" for="lesson-module">Módulo</label>
        <select id="lesson-module" v-model="lessonModuleId" class="input" :disabled="Boolean(editingId)">
          <option v-for="m in modules" :key="m.id" :value="m.id">{{ m.title }}</option>
        </select>
        <label class="label" for="lesson-title">Título da lição</label>
        <input id="lesson-title" v-model="lessonTitle" class="input" placeholder="Ex.: Limites laterais" />
      </template>

      <template v-else-if="sheet === 'exercise'">
        <label class="label" for="ex-module">Módulo</label>
        <select id="ex-module" v-model="exModuleId" class="input">
          <option v-for="m in modules" :key="m.id" :value="m.id">{{ m.title }}</option>
        </select>
        <label class="label" for="ex-lesson">Lição</label>
        <select id="ex-lesson" v-model="exLessonId" class="input">
          <option v-for="l in lessonsForExModule" :key="l.id" :value="l.id">{{ l.title }}</option>
        </select>

        <label class="label" for="ex-type">Tipo de questão</label>
        <select id="ex-type" v-model="exType" class="input">
          <option value="mcq">Múltipla escolha (4 opções)</option>
          <option value="numeric">Resposta numérica / simplificada</option>
        </select>

        <label class="label" for="ex-text">Enunciado</label>
        <textarea id="ex-text" v-model="exText" rows="3" class="input" placeholder="Ex.: Quanto vale f(2) para f(x) = 3x - 1?" />

        <template v-if="exType === 'mcq'">
          <label class="label">Alternativas (toque na letra para marcar a correta)</label>
          <div v-for="(key, i) in OPTION_KEYS" :key="key" class="opt-row">
            <button
              type="button"
              class="opt-key"
              :class="{ 'is-correct': exAnswerIndex === i }"
              :aria-pressed="exAnswerIndex === i"
              :aria-label="`Marcar ${key} como correta`"
              @click="exAnswerIndex = i"
            >
              {{ key }}
            </button>
            <input v-model="exOptions[i]" class="input" :placeholder="`Alternativa ${key}`" />
          </div>
        </template>

        <template v-else>
          <label class="label" for="ex-accepted">Respostas aceitas (separadas por vírgula)</label>
          <input id="ex-accepted" v-model="exAcceptedAnswers" class="input" placeholder="Ex.: 5, 5.0" />
        </template>

        <label class="label" for="ex-hint">Dica (exibida ao errar)</label>
        <input id="ex-hint" v-model="exHint" class="input" placeholder="Dica para ajudar o aluno a deduzir a resposta" />

        <label class="check-label">
          <input v-model="exUseGraph" type="checkbox" />
          Incluir gráfico cartesiano
        </label>
        <div v-if="exUseGraph" class="graph-config">
          <select v-model="exGraphKind" class="input">
            <option value="linear">Linear (ax + b)</option>
            <option value="quadratic">Quadrática (ax² + bx + c)</option>
            <option value="exponential">Exponencial (a·baseˣ + b)</option>
          </select>
          <div class="row-three">
            <input v-model.number="exGraphA" type="number" step="0.5" class="input" placeholder="a" inputmode="decimal" />
            <input v-model.number="exGraphB" type="number" step="0.5" class="input" placeholder="b" inputmode="decimal" />
            <input v-if="exGraphKind === 'quadratic'" v-model.number="exGraphC" type="number" step="0.5" class="input" placeholder="c" inputmode="decimal" />
            <input v-if="exGraphKind === 'exponential'" v-model.number="exGraphBase" type="number" step="0.5" class="input" placeholder="base" inputmode="decimal" />
          </div>
        </div>

        <label class="check-label">
          <input v-model="exPublished" type="checkbox" />
          Publicar imediatamente para a turma
        </label>
      </template>

      <template #footer>
        <AppButton :label="submitLabel" :disabled="submitDisabled" @click="submitSheet" />
        <button
          v-if="editingId"
          type="button"
          class="danger-link"
          :disabled="busy"
          @click="handleDelete"
        >
          {{ deleteLabel }}
        </button>
      </template>
    </AppSheet>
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
  max-width: 820px;
  margin: 0 auto;
  padding: 12px 16px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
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
  max-width: 820px;
  margin: 0 auto;
  padding: 16px 16px 40px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.card {
  background: var(--card);
  border: 2px solid var(--border);
  border-radius: 18px;
  padding: 16px;
}

.card.empty {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.heading {
  margin: 0 0 8px;
  font-size: 17px;
  font-weight: 900;
  color: var(--text);
}

.label {
  display: block;
  font-size: 13px;
  font-weight: 800;
  color: var(--text);
  margin: 12px 0 6px;
}

/* 16px evita o zoom automático do iPhone ao focar o campo. */
.input {
  width: 100%;
  border: 2px solid var(--border);
  border-radius: 12px;
  padding: 11px 12px;
  font-size: 16px;
  background: var(--surface);
  color: var(--text);
  margin-bottom: 4px;
}

.muted {
  color: var(--muted);
  font-size: 13px;
  margin: 0;
}

.class-head .label {
  margin-top: 0;
}

.code-inline {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 8px;
}

.code-small {
  font-size: 16px;
  letter-spacing: 3px;
  color: var(--primary);
}

.tabs {
  position: sticky;
  top: 0;
  z-index: 2;
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 4px;
  padding: 4px;
  background: var(--surface);
  border: 2px solid var(--border);
  border-radius: 14px;
}

.tab {
  min-height: 42px;
  border: none;
  border-radius: 10px;
  background: none;
  font-size: 14px;
  font-weight: 800;
  color: var(--muted);
  cursor: pointer;
}

.tab.is-active {
  background: var(--card);
  color: var(--primary);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
}

.toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.pill-btn {
  min-height: 40px;
  padding: 0 16px;
  border-radius: 999px;
  border: 2px solid var(--border);
  background: var(--card);
  color: var(--primary);
  font-size: 14px;
  font-weight: 800;
  cursor: pointer;
}

.pill-btn:disabled {
  opacity: 0.5;
}

.mod-card {
  padding-bottom: 8px;
}

.mod-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 8px;
  margin-bottom: 6px;
}

.mod-title-wrap {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 8px;
  min-width: 0;
}

.eyebrow {
  width: 100%;
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 1.2px;
  color: var(--muted);
}

.mod-title {
  font-size: 16px;
  color: var(--text);
}

.badge-pub {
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
  border-top: 1px solid var(--border);
  padding: 10px 0 4px;
}

.lesson-head {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 8px;
}

.lesson-title {
  font-size: 14px;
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
  font-size: 14px;
  color: var(--text);
  min-width: 0;
  overflow-wrap: anywhere;
}

.ex-text.is-off {
  color: var(--muted);
  text-decoration: line-through;
}

.toggle-btn {
  flex-shrink: 0;
  min-height: 36px;
  padding: 0 12px;
  border-radius: 10px;
  border: 1px solid var(--border);
  font-size: 13px;
  font-weight: 800;
  color: var(--primary);
  background: var(--card);
  cursor: pointer;
}

.add-row {
  width: 100%;
  min-height: 40px;
  margin-top: 6px;
  border: 2px dashed var(--border);
  border-radius: 10px;
  background: none;
  color: var(--primary);
  font-size: 14px;
  font-weight: 800;
  cursor: pointer;
}

.add-lesson {
  margin: 10px 0 8px;
}

.code-box {
  margin-bottom: 10px;
  padding: 14px;
  border: 2px dashed var(--border);
  border-radius: 12px;
  background: var(--surface);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
}

.code-value {
  font-size: 32px;
  font-weight: 900;
  letter-spacing: 6px;
  color: var(--primary);
}

.code-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
}

.people-list {
  list-style: none;
  margin: 0;
  padding: 0;
}

.people-list li {
  padding: 10px 0;
  border-bottom: 1px solid var(--border);
  font-size: 14px;
  color: var(--text);
  overflow-wrap: anywhere;
}

.row-three {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
}

.opt-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 6px;
}

.opt-row .input {
  margin-bottom: 0;
}

.opt-key {
  flex-shrink: 0;
  width: 44px;
  height: 44px;
  border-radius: 12px;
  border: 2px solid var(--border);
  background: var(--card);
  font-weight: 900;
  color: var(--muted);
  cursor: pointer;
}

.opt-key.is-correct {
  border-color: var(--green);
  background: var(--green-light);
  color: var(--green-dark);
}

.check-label {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 44px;
  font-size: 14px;
  font-weight: 700;
}

.check-label input {
  width: 20px;
  height: 20px;
}

.graph-config {
  padding: 10px;
  background: var(--surface);
  border-radius: 12px;
}

.link-btn {
  border: none;
  background: none;
  padding: 8px 0;
  color: var(--primary);
  font-weight: 800;
  font-size: 14px;
  cursor: pointer;
}

.link-btn:disabled {
  opacity: 0.5;
  cursor: default;
}

.row-actions {
  display: flex;
  flex-shrink: 0;
  gap: 6px;
}

.lesson-title-wrap {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 8px;
  min-width: 0;
}

.lesson-head {
  align-items: center;
}

.edit-class {
  margin-left: auto;
}

.danger-link {
  display: block;
  width: 100%;
  min-height: 44px;
  margin-top: 8px;
  border: none;
  background: none;
  color: var(--error-dark, #b91c1c);
  font-size: 14px;
  font-weight: 800;
  cursor: pointer;
}

.danger-link:disabled {
  opacity: 0.5;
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

.sheet-error {
  margin-top: 12px;
}

@media (min-width: 768px) {
  .top-bar-inner {
    padding: 14px 28px;
  }

  .content {
    padding: 24px 28px 48px;
  }
}
</style>
