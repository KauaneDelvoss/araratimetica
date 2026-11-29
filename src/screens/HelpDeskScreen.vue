<script setup>
import { computed, ref, watch } from 'vue';
import AppButton from '../components/AppButton.vue';
import AppIcon from '../components/AppIcon.vue';
import { colors, mascots } from '../theme';
import { answerHelpTicket, listClassTickets } from '../services/helpService';

const props = defineProps({
  user: { type: Object, required: true },
  classes: { type: Array, default: () => [] },
  activeClassId: { type: String, default: null },
});

const emit = defineEmits(['select-class']);

const statusFilter = ref('all'); // 'all' | 'Aguardando atendimento' | 'Respondido'
const tickets = ref([]);
const drafts = ref({});
const loading = ref(false);
const savingId = ref('');
const error = ref('');
const notice = ref('');

const activeClass = computed(() =>
  props.classes.find((c) => c.id === props.activeClassId) || props.classes[0] || null
);

const filteredTickets = computed(() => {
  if (statusFilter.value === 'all') return tickets.value;
  return tickets.value.filter((t) => t.status === statusFilter.value);
});

async function refresh() {
  error.value = '';
  if (!activeClass.value) {
    tickets.value = [];
    return;
  }
  loading.value = true;
  try {
    tickets.value = await listClassTickets({
      viewer: props.user,
      classDoc: activeClass.value,
    });
  } catch (err) {
    error.value = err.message || 'Erro ao carregar pedidos de ajuda.';
  } finally {
    loading.value = false;
  }
}

watch(() => activeClass.value?.id, refresh, { immediate: true });

async function submitGuidance(ticket) {
  const guidance = String(drafts.value[ticket.id] || '').trim();
  if (!guidance || !activeClass.value) return;
  error.value = '';
  notice.value = '';
  savingId.value = ticket.id;
  try {
    const updated = await answerHelpTicket({
      responder: props.user,
      classDoc: activeClass.value,
      ticketId: ticket.id,
      guidance,
    });
    tickets.value = tickets.value.map((t) => (t.id === ticket.id ? updated : t));
    drafts.value = { ...drafts.value, [ticket.id]: '' };
    notice.value = `Orientação enviada para ${ticket.studentName || ticket.studentEmail}.`;
  } catch (err) {
    error.value = err.message || 'Falha ao enviar orientação.';
  } finally {
    savingId.value = '';
  }
}
</script>

<template>
  <div class="screen">
    <header class="top-bar">
      <div class="top-bar-inner">
        <h1 class="page-title">Atendimento de Dúvidas</h1>
        <button type="button" class="refresh-btn" :disabled="loading" @click="refresh">
          <AppIcon name="refresh" :size="18" :color="colors.primary" />
          <span>Atualizar</span>
        </button>
      </div>
    </header>

    <div class="scroll-area">
      <div class="content">
        <div v-if="classes.length === 0" class="empty-card">
          <img :src="mascots.lendo" alt="Mascote lendo" class="empty-img" />
          <h2>Nenhuma turma autorizada</h2>
          <p class="muted">
            Você só visualiza dúvidas de turmas às quais está vinculado como professor ou monitor.
          </p>
        </div>

        <template v-else>
          <div class="toolbar">
            <select
              class="select"
              :value="activeClass?.id"
              @change="emit('select-class', $event.target.value)"
            >
              <option v-for="cls in classes" :key="cls.id" :value="cls.id">
                {{ cls.name }} ({{ cls.term }})
              </option>
            </select>

            <div class="filters">
              <button
                v-for="[id, label] in [['all', 'Todos'], ['Aguardando atendimento', 'Pendentes'], ['Respondido', 'Respondidos']]"
                :key="id"
                type="button"
                class="filter-chip"
                :class="{ 'is-active': statusFilter === id }"
                @click="statusFilter = id"
              >
                {{ label }}
              </button>
            </div>
          </div>

          <p v-if="notice" class="notice-ok">{{ notice }}</p>
          <p v-if="error" class="error-box">{{ error }}</p>
          <p v-if="loading" class="muted">Carregando chamados da turma...</p>

          <div v-else-if="filteredTickets.length === 0" class="empty-card">
            <img :src="mascots.joinha" alt="Mascote feliz" class="empty-img" />
            <h2>Nenhum chamado nesta fila</h2>
            <p class="muted">Quando os alunos enviarem dúvidas nos exercícios, elas aparecerão aqui.</p>
          </div>

          <div v-else class="ticket-grid">
            <article v-for="t in filteredTickets" :key="t.id" class="ticket-card">
              <div class="ticket-head">
                <div>
                  <div class="student-name">{{ t.studentName || 'Aluno' }}</div>
                  <div class="muted">{{ t.studentEmail }}</div>
                </div>
                <span class="status-pill" :class="{ 'is-answered': t.status === 'Respondido' }">
                  {{ t.status }}
                </span>
              </div>

              <div class="context-line">
                {{ t.moduleTitle }} • {{ t.lessonTitle }} — <strong>{{ t.exerciseText }}</strong>
              </div>

              <blockquote class="doubt">“{{ t.questionText || t.text }}”</blockquote>

              <div v-if="t.guidance" class="answered-box">
                <div class="answered-by">
                  Orientação por {{ t.answeredByName || 'Equipe' }} ({{ t.answeredByRole || 'monitor' }}):
                </div>
                <p class="answered-text">{{ t.guidance }}</p>
              </div>

              <div class="reply-box">
                <textarea
                  v-model="drafts[t.id]"
                  rows="3"
                  class="textarea"
                  :placeholder="t.guidance ? 'Atualizar orientação assíncrona...' : 'Escreva sua orientação passo a passo...'"
                />
                <AppButton
                  :label="savingId === t.id ? 'Enviando...' : t.guidance ? 'Atualizar orientação' : 'Registrar orientação'"
                  :disabled="savingId === t.id || !(drafts[t.id] || '').trim()"
                  @click="submitGuidance(t)"
                />
              </div>
            </article>
          </div>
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
  justify-content: space-between;
  align-items: center;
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

.toolbar {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-bottom: 16px;
}

.select {
  border: 2px solid var(--border);
  border-radius: 12px;
  padding: 10px 12px;
  font-size: 14px;
  font-weight: 700;
  background: var(--card);
  color: var(--text);
}

.filters {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.filter-chip {
  padding: 8px 14px;
  border-radius: 999px;
  border: 2px solid var(--border);
  background: var(--card);
  font-size: 13px;
  font-weight: 800;
  color: var(--body);
}

.filter-chip.is-active {
  border-color: var(--primary);
  background: var(--primary-light);
  color: var(--primary);
}

.ticket-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 14px;
}

.ticket-card {
  background: var(--card);
  border: 2px solid var(--border);
  border-radius: 18px;
  padding: 16px;
}

.ticket-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
}

.student-name {
  font-weight: 900;
  color: var(--text);
  font-size: 16px;
}

.status-pill {
  padding: 4px 10px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 800;
  background: var(--accent-light);
  color: var(--accent);
}

.status-pill.is-answered {
  background: var(--green-light);
  color: var(--green-dark);
}

.context-line {
  margin-top: 10px;
  font-size: 13px;
  color: var(--body);
}

.doubt {
  margin: 10px 0;
  padding: 12px;
  border-radius: 12px;
  background: var(--surface);
  color: var(--text);
  font-weight: 700;
}

.answered-box {
  background: var(--green-light);
  border-radius: 12px;
  padding: 10px 12px;
  margin-bottom: 10px;
}

.answered-by {
  font-size: 12px;
  font-weight: 800;
  color: var(--green-dark);
}

.answered-text {
  margin: 4px 0 0;
  font-size: 14px;
  color: var(--text);
}

.textarea {
  width: 100%;
  border: 2px solid var(--border);
  border-radius: 12px;
  padding: 10px 12px;
  font-size: 14px;
  resize: vertical;
  margin-bottom: 6px;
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

.notice-ok {
  background: var(--green-light);
  color: var(--green-dark);
  padding: 10px 12px;
  border-radius: 12px;
  font-weight: 700;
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

  .toolbar {
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
  }
}
</style>
