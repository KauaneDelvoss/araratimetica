<script setup>
import { computed, ref, watch } from 'vue';
import AppIcon from '../components/AppIcon.vue';
import ProfileStatCard from '../components/ProfileStatCard.vue';
import { colors, mascots } from '../theme';
import { getClassAnalytics } from '../services/classService';
import { downloadCsv, slugify, toCsv } from '../utils/csv';
import { getLocalDateKey } from '../services/gamificationService';

const props = defineProps({
  user: { type: Object, required: true },
  classes: { type: Array, default: () => [] },
  activeClassId: { type: String, default: null },
  modules: { type: Array, default: () => [] },
  exercises: { type: Array, default: () => [] },
});

const emit = defineEmits(['select-class']);

const loading = ref(false);
const error = ref('');
const analytics = ref(null);

const activeClass = computed(() =>
  props.classes.find((c) => c.id === props.activeClassId) || props.classes[0] || null
);

// Os módulos chegam do App depois da troca de turma. Enquanto a lista ainda for
// de outra turma, o cálculo daria nota errada (ex.: 2,00), então esperamos.
const modulesMatchClass = computed(() => {
  const classId = activeClass.value?.id;
  return props.modules.every((m) => !m.classId || m.classId === classId);
});

let requestSeq = 0;

// Planilha com e-mail, nota e pontos de cada aluno da turma selecionada.
function exportSpreadsheet() {
  if (!analytics.value || !activeClass.value) return;
  const headers = [
    'Nome',
    'E-mail',
    'Nota de participação',
    'XP',
    'Emblemas de maestria',
    'Emblemas de metas',
    'Lições concluídas',
    'Total de lições',
    'Conclusão (%)',
    'Ofensiva (dias)',
    'Situação',
  ];
  const rows = [...analytics.value.students]
    .sort((a, b) => String(a.email).localeCompare(String(b.email)))
    .map((st) => [
      st.inactive ? '' : st.name,
      st.email,
      st.participation.score,
      st.xp,
      `${st.participation.masteryEarned}/${st.participation.masteryTotal}`,
      `${st.participation.goalEarned}/${st.participation.goalTotal}`,
      st.completedCount,
      st.totalLessons,
      st.completionPct,
      st.streak,
      st.inactive ? 'Sem atividade' : 'Ativo',
    ]);
  const cls = activeClass.value;
  downloadCsv(`notas-${slugify(cls.name)}-${getLocalDateKey()}.csv`, toCsv(headers, rows));
}

async function loadPanel() {
  error.value = '';
  if (!activeClass.value) {
    analytics.value = null;
    return;
  }
  if (!modulesMatchClass.value) {
    analytics.value = null;
    return;
  }
  const seq = ++requestSeq;
  loading.value = true;
  try {
    const result = await getClassAnalytics({
      viewer: props.user,
      classDoc: activeClass.value,
      modules: props.modules,
      exercises: props.exercises,
    });
    // Descarta respostas de chamadas antigas que terminaram depois da mais recente.
    if (seq === requestSeq) analytics.value = result;
  } catch (err) {
    if (seq === requestSeq) {
      analytics.value = null;
      error.value = err.message || 'Erro ao carregar painel de acompanhamento.';
    }
  } finally {
    if (seq === requestSeq) loading.value = false;
  }
}

// Observa as listas em si (não só o tamanho): turmas diferentes podem ter o
// mesmo número de módulos, e aí a troca não recarregava o painel.
watch(
  [() => activeClass.value?.id, () => props.modules, () => props.exercises],
  loadPanel,
  { immediate: true }
);
</script>

<template>
  <div class="screen">
    <header class="top-bar">
      <div class="top-bar-inner">
        <h1 class="page-title">Painel de Acompanhamento</h1>
        <div class="top-actions">
          <button
            type="button"
            class="refresh-btn"
            :disabled="loading || !analytics || analytics.students.length === 0"
            @click="exportSpreadsheet"
          >
            <AppIcon name="bar-chart" :size="18" :color="colors.primary" />
            <span>Exportar planilha</span>
          </button>
          <button type="button" class="refresh-btn" :disabled="loading" @click="loadPanel">
            <AppIcon name="refresh" :size="18" :color="colors.primary" />
            <span>Atualizar</span>
          </button>
        </div>
      </div>
    </header>

    <div class="scroll-area">
      <div class="content">
        <div v-if="classes.length === 0" class="empty-card">
          <img :src="mascots.lendo" alt="Mascote lendo" class="empty-img" />
          <h2>Sem turmas autorizadas</h2>
          <p class="muted">
            O painel exibe apenas métricas das turmas em que você atua como professor ou monitor autorizado.
          </p>
        </div>

        <template v-else>
          <div class="class-row">
            <label class="label" for="analytics-class-select">Turma:</label>
            <select
              id="analytics-class-select"
              class="select"
              :value="activeClass?.id"
              @change="emit('select-class', $event.target.value)"
            >
              <option v-for="cls in classes" :key="cls.id" :value="cls.id">
                {{ cls.name }} ({{ cls.term }})
              </option>
            </select>
          </div>

          <p v-if="error" class="error-box">{{ error }}</p>
          <p v-else-if="loading || !analytics" class="muted">Carregando indicadores da turma...</p>

          <template v-else>
            <div class="stats-grid">
              <ProfileStatCard icon="person" :color="colors.primary" :value="`${analytics.summary.activeStudents}/${analytics.summary.enrolledCount}`" label="Alunos ativos/vinculados" />
              <ProfileStatCard icon="flash" :color="colors.goldDark" :value="analytics.summary.avgXp" label="XP médio" />
              <ProfileStatCard icon="checkmark-circle" :color="colors.green" :value="`${analytics.summary.avgCompletion}%`" label="Conclusão média" />
              <ProfileStatCard icon="chatbubbles" :color="colors.accent" :value="analytics.summary.openTickets" label="Dúvidas pendentes" />
            </div>

            <div class="cols">
              <section class="panel-card">
                <h2 class="heading">Progresso & Participação</h2>
                <p v-if="analytics.students.length === 0" class="muted">
                  Nenhum aluno vinculado a esta turma ainda.
                </p>
                <div v-else class="student-list">
                  <div v-for="st in analytics.students" :key="st.uid" class="student-row">
                    <div>
                      <div class="st-name">{{ st.name }}</div>
                      <div class="muted">{{ st.email }}</div>
                      <div v-if="st.inactive" class="st-meta">
                        Sem atividade nesta turma • 0/{{ st.totalLessons }} lições
                      </div>
                      <div v-else class="st-meta">
                        {{ st.xp }} XP • {{ st.streak }}d ofensiva • {{ st.completedCount }}/{{ st.totalLessons }} lições ({{ st.completionPct }}%)
                      </div>
                    </div>
                    <div class="grade-pill">
                      <span class="grade-label">Nota</span>
                      <strong class="grade-val">{{ st.participation.label }}</strong>
                    </div>
                  </div>
                </div>
              </section>

              <section class="panel-card">
                <h2 class="heading">Pontos de maior dificuldade</h2>
                <p v-if="analytics.difficultItems.length === 0" class="muted">
                  Nenhuma tentativa registrada ainda.
                </p>
                <div v-else class="diff-list">
                  <div v-for="item in analytics.difficultItems" :key="item.exerciseId" class="diff-row">
                    <div class="diff-text">{{ item.text }}</div>
                    <div class="diff-meta">
                      <span>{{ item.wrongCount }} erros em {{ item.attempts }} tentativas</span>
                      <strong :style="{ color: item.errorRate >= 50 ? colors.error : colors.goldDark }">
                        {{ item.errorRate }}% erro
                      </strong>
                    </div>
                  </div>
                </div>
              </section>
            </div>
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
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  justify-content: space-between;
  align-items: center;
}

.top-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.refresh-btn:disabled {
  opacity: 0.5;
}

.page-title {
  margin: 0;
  font-size: 20px;
  font-weight: 900;
  color: var(--text);
}

.refresh-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 12px;
  border-radius: 12px;
  border: 2px solid var(--border);
  font-weight: 800;
  font-size: 13px;
  color: var(--primary);
  background: var(--card);
}

.scroll-area {
  flex: 1;
  overflow-y: auto;
}

.content {
  max-width: 1120px;
  margin: 0 auto;
  padding: 16px 16px 40px;
}

.class-row {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 16px;
}

.label {
  font-weight: 800;
  font-size: 14px;
}

.select {
  flex: 1;
  max-width: 380px;
  border: 2px solid var(--border);
  border-radius: 12px;
  padding: 10px 12px;
  font-size: 14px;
  font-weight: 700;
  background: var(--card);
}

.stats-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 10px;
  margin-bottom: 18px;
}

.cols {
  display: grid;
  grid-template-columns: 1fr;
  gap: 16px;
}

.panel-card {
  background: var(--card);
  border: 2px solid var(--border);
  border-radius: 18px;
  padding: 16px;
}

.heading {
  margin: 0 0 12px;
  font-size: 17px;
  font-weight: 900;
  color: var(--text);
}

.student-list,
.diff-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.student-row,
.diff-row {
  border: 1px solid var(--border);
  border-radius: 14px;
  padding: 12px;
  background: var(--surface);
}

.student-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
}

.st-name {
  font-weight: 800;
  color: var(--text);
}

.st-meta {
  margin-top: 4px;
  font-size: 12px;
  font-weight: 700;
  color: var(--body);
}

.grade-pill {
  text-align: center;
  background: var(--primary-light);
  color: var(--primary);
  border-radius: 12px;
  padding: 8px 12px;
  flex-shrink: 0;
}

.grade-label {
  display: block;
  font-size: 10px;
  font-weight: 800;
  text-transform: uppercase;
}

.grade-val {
  font-size: 15px;
  font-weight: 900;
}

.diff-text {
  font-weight: 700;
  color: var(--text);
  font-size: 14px;
}

.diff-meta {
  margin-top: 6px;
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  color: var(--muted);
}

.empty-card {
  text-align: center;
  background: var(--surface);
  border: 2px solid var(--border);
  border-radius: 20px;
  padding: 28px 20px;
}

.empty-img {
  width: 110px;
  height: 110px;
  object-fit: contain;
}

.muted {
  color: var(--muted);
  font-size: 13px;
}

.error-box {
  background: var(--error-light);
  color: var(--error-dark);
  padding: 10px 12px;
  border-radius: 12px;
  font-weight: 700;
  font-size: 13px;
}

@media (min-width: 768px) {
  .top-bar-inner {
    padding: 14px 28px;
  }

  .content {
    padding: 24px 28px 48px;
  }

  .stats-grid {
    grid-template-columns: repeat(4, 1fr);
    gap: 14px;
  }
}

@media (min-width: 960px) {
  .cols {
    grid-template-columns: repeat(2, 1fr);
  }
}
</style>
