<script setup>
import { computed } from 'vue';
import { colors } from '../theme';

const props = defineProps({
  label: { type: String, required: true },
  disabled: { type: Boolean, default: false },
  variant: {
    type: String,
    default: 'primary',
    validator: (v) => ['primary', 'success', 'danger', 'ghost'].includes(v),
  },
  type: { type: String, default: 'button' },
  fullWidth: { type: Boolean, default: true },
});

const emit = defineEmits(['click']);

const variants = {
  primary: { bg: colors.primary, shadow: colors.primaryDark, fg: '#fff' },
  success: { bg: colors.green, shadow: colors.greenDark, fg: '#fff' },
  danger: { bg: colors.error, shadow: colors.errorDark, fg: '#fff' },
  ghost: { bg: colors.card, shadow: colors.border, fg: colors.primary, border: colors.border },
};

const palette = computed(() => variants[props.variant]);
</script>

<template>
  <button
    :type="type"
    :disabled="disabled"
    class="app-button"
    :class="{ 'is-ghost': variant === 'ghost', 'is-full': fullWidth }"
    :style="{
      backgroundColor: palette.bg,
      borderBottomColor: palette.shadow,
      borderColor: palette.border || undefined,
      color: palette.fg,
    }"
    @click="emit('click', $event)"
  >
    {{ label }}
  </button>
</template>

<style scoped>
.app-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 16px;
  padding: 15px 20px;
  border-bottom: 4px solid transparent;
  margin: 6px 0;
  font-size: 16px;
  font-weight: 800;
  letter-spacing: 0.5px;
  text-transform: uppercase;
  transition: transform 0.08s ease, opacity 0.15s ease;
}

.app-button.is-full {
  width: 100%;
}

.app-button.is-ghost {
  border-width: 2px;
  border-style: solid;
  border-bottom-width: 4px;
}

.app-button:active:not(:disabled) {
  transform: translateY(2px);
  border-bottom-width: 2px;
}

.app-button:disabled {
  opacity: 0.4;
}
</style>
