<script setup>
import AppButton from './AppButton.vue';
import { mascots } from '../theme';

defineProps({
  open: { type: Boolean, required: true },
});

const emit = defineEmits(['cancel', 'confirm']);
</script>

<template>
  <div v-if="open" class="overlay" @click.self="emit('cancel')">
    <div class="sheet" role="dialog" aria-modal="true" aria-label="Confirmar saída da lição">
      <img :src="mascots.chorando" alt="Mascote triste" class="exit-img" />
      <h3 class="sheet-title">Espere, não vá embora!</h3>
      <p class="sheet-body">Se sair agora, o progresso desta lição será perdido.</p>
      <AppButton label="Continuar a lição" @click="emit('cancel')" />
      <button type="button" class="exit-link" @click="emit('confirm')">Sair mesmo assim</button>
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
  width: 100%;
  max-width: 460px;
  background: var(--bg);
  border-top-left-radius: 24px;
  border-top-right-radius: 24px;
  padding: 20px;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
}

.exit-img {
  width: 140px;
  height: 120px;
  object-fit: contain;
  margin-bottom: 8px;
}

.sheet-title {
  margin: 0;
  font-size: 20px;
  font-weight: 900;
  color: var(--text);
}

.sheet-body {
  color: var(--body);
  margin: 10px 0 14px;
  line-height: 20px;
  font-size: 14px;
}

.exit-link {
  color: var(--error);
  font-weight: 800;
  padding: 14px;
  font-size: 15px;
}

@media (min-width: 640px) {
  .overlay {
    justify-content: center;
    padding: 24px;
  }

  .sheet {
    border-radius: 24px;
    padding: 28px 24px 20px;
    box-shadow: 0 20px 48px rgba(22, 35, 58, 0.2);
  }
}
</style>
