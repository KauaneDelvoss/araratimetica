<script setup>
import AppButton from './AppButton.vue';
import AppIcon from './AppIcon.vue';
import { colors, mascots } from '../theme';

defineProps({
  open: { type: Boolean, required: true },
  tickets: { type: Array, required: true },
  draft: { type: String, required: true },
  submitting: { type: Boolean, default: false },
  error: { type: String, default: '' },
});

const emit = defineEmits(['close', 'update:draft', 'send']);
</script>

<template>
  <div v-if="open" class="overlay" @click.self="emit('close')">
    <div class="sheet" role="dialog" aria-modal="true" aria-label="Pedir ajuda à monitoria">
      <img :src="mascots.pensando" alt="Mascote pensando" class="sheet-img" />
      <div class="sheet-header">
        <h3 class="sheet-title">Pedir ajuda à monitoria</h3>
        <button type="button" aria-label="Fechar ajuda" @click="emit('close')">
          <AppIcon name="close" :size="26" :color="colors.muted" />
        </button>
      </div>
      <p class="sheet-body">
        Seu pedido fica vinculado a você, à turma e a este exercício. Um monitor ou professor responde de forma assíncrona.
      </p>

      <div class="ticket-list">
        <div v-for="t in tickets" :key="t.id" class="ticket">
          <div class="ticket-text">“{{ t.questionText || t.text }}”</div>
          <div class="ticket-status" :class="{ 'is-answered': t.status === 'Respondido' }">
            {{ t.status }}
          </div>
          <div v-if="t.guidance" class="guidance">
            <div class="guidance-author">
              Orientação ({{ t.answeredByName || 'Monitoria' }} • {{ t.answeredByRole || 'monitor' }}):
            </div>
            <div class="guidance-body">{{ t.guidance }}</div>
          </div>
        </div>
      </div>

      <textarea
        :value="draft"
        rows="4"
        placeholder="O que você não entendeu?"
        class="input"
        @input="emit('update:draft', $event.target.value)"
      />
      <p v-if="error" class="error" aria-live="polite">{{ error }}</p>
      <AppButton
        :label="submitting ? 'Enviando...' : 'Enviar pedido'"
        :disabled="submitting || !draft.trim()"
        @click="emit('send')"
      />
    </div>
  </div>
</template>

<style scoped>
.overlay {
  position: fixed;
  inset: 0;
  background: rgba(22, 35, 58, 0.45);
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  align-items: center;
  z-index: 50;
}

.sheet {
  position: relative;
  width: 100%;
  max-width: 520px;
  background: var(--bg);
  border-top-left-radius: 24px;
  border-top-right-radius: 24px;
  padding: 20px;
}

.sheet-img {
  position: absolute;
  top: -70px;
  right: 20px;
  width: 90px;
  height: 90px;
  object-fit: contain;
}

.sheet-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.sheet-title {
  margin: 0;
  font-size: 20px;
  font-weight: 900;
  color: var(--text);
}

.sheet-body {
  color: var(--body);
  margin: 10px 0;
  line-height: 20px;
  font-size: 14px;
}

.ticket-list {
  max-height: 200px;
  overflow-y: auto;
  margin-bottom: 6px;
}

.ticket {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 12px;
  padding: 12px;
  margin-bottom: 8px;
}

.ticket-text {
  color: var(--text);
  font-size: 14px;
}

.ticket-status {
  color: var(--accent);
  font-weight: 800;
  font-size: 12px;
  margin-top: 4px;
}

.ticket-status.is-answered {
  color: var(--green-dark);
}

.guidance {
  margin-top: 8px;
  padding: 10px;
  border-radius: 10px;
  background: var(--green-light);
}

.guidance-author {
  font-size: 12px;
  font-weight: 800;
  color: var(--green-dark);
}

.guidance-body {
  font-size: 13px;
  color: var(--text);
  margin-top: 2px;
  line-height: 18px;
}

.error {
  color: var(--error);
  font-size: 13px;
  font-weight: 700;
  margin: 4px 0 8px;
}

.input {
  width: 100%;
  border: 2px solid var(--border);
  background: var(--card);
  border-radius: 14px;
  padding: 14px;
  min-height: 90px;
  font-size: 15px;
  margin-bottom: 8px;
  resize: vertical;
  outline: none;
}

.input:focus {
  border-color: var(--primary);
}

@media (min-width: 640px) {
  .overlay {
    justify-content: center;
    padding: 24px;
  }

  .sheet {
    border-radius: 24px;
    padding: 24px;
    box-shadow: 0 20px 48px rgba(22, 35, 58, 0.2);
  }
}
</style>
