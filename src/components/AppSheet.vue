<script setup>
import { onUnmounted, watch } from 'vue';
import AppIcon from './AppIcon.vue';
import { colors } from '../theme';

// Janela de formulário: tela cheia no celular, caixa centralizada no computador.
const props = defineProps({
  open: { type: Boolean, required: true },
  title: { type: String, required: true },
});

const emit = defineEmits(['close']);

function onKey(e) {
  if (e.key === 'Escape') emit('close');
}

watch(
  () => props.open,
  (isOpen) => {
    if (typeof document === 'undefined') return;
    document.body.style.overflow = isOpen ? 'hidden' : '';
    if (isOpen) window.addEventListener('keydown', onKey);
    else window.removeEventListener('keydown', onKey);
  }
);

onUnmounted(() => {
  if (typeof document === 'undefined') return;
  document.body.style.overflow = '';
  window.removeEventListener('keydown', onKey);
});
</script>

<template>
  <Teleport to="body">
    <div v-if="open" class="overlay" @click.self="emit('close')">
      <div class="sheet" role="dialog" aria-modal="true" :aria-label="title">
        <header class="sheet-head">
          <h2 class="sheet-title">{{ title }}</h2>
          <button type="button" class="close-btn" aria-label="Fechar" @click="emit('close')">
            <AppIcon name="close" :size="22" :color="colors.muted" />
          </button>
        </header>
        <div class="sheet-body">
          <slot />
        </div>
        <footer v-if="$slots.footer" class="sheet-foot">
          <slot name="footer" />
        </footer>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.overlay {
  position: fixed;
  inset: 0;
  z-index: 50;
  background: rgba(22, 35, 58, 0.45);
  display: flex;
  align-items: stretch;
  justify-content: center;
}

.sheet {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  background: var(--card);
}

.sheet-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 12px 12px 12px 16px;
  border-bottom: 2px solid var(--border);
  flex-shrink: 0;
}

.sheet-title {
  margin: 0;
  font-size: 18px;
  font-weight: 900;
  color: var(--text);
}

.close-btn {
  width: 44px;
  height: 44px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: none;
  background: none;
  border-radius: 12px;
  cursor: pointer;
}

.sheet-body {
  flex: 1;
  overflow-y: auto;
  padding: 4px 16px 16px;
}

.sheet-foot {
  flex-shrink: 0;
  padding: 12px 16px calc(12px + env(safe-area-inset-bottom));
  border-top: 2px solid var(--border);
  background: var(--card);
}

@media (min-width: 768px) {
  .overlay {
    align-items: center;
    padding: 24px;
  }

  .sheet {
    max-width: 560px;
    height: auto;
    max-height: 90vh;
    border-radius: 20px;
    overflow: hidden;
  }
}
</style>
