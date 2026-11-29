<script setup>
import { computed } from 'vue';
import AppIcon from './AppIcon.vue';
import { colors } from '../theme';

const props = defineProps({
  offset: { type: Number, required: true },
  state: {
    type: String,
    required: true,
    validator: (v) => ['done', 'current', 'locked', 'trophy', 'trophy-locked'].includes(v),
  },
  color: { type: String, required: true },
  label: { type: String, required: true },
});

const emit = defineEmits(['select']);

const locked = computed(() => props.state === 'locked' || props.state === 'trophy-locked');
const bg = computed(() => (locked.value ? colors.locked : props.state === 'trophy' ? colors.gold : props.color));
const iconName = computed(
  () =>
    ({
      done: 'checkmark',
      current: 'star',
      locked: 'lock-closed',
      trophy: 'trophy',
      'trophy-locked': 'trophy',
    }[props.state])
);
const ariaLabel = computed(
  () => `${props.label} – ${locked.value ? 'bloqueado' : props.state === 'done' ? 'concluído' : 'disponível'}`
);
</script>

<template>
  <div class="node-wrap" :style="{ transform: `translateX(${offset}px)` }">
    <div v-if="state === 'current'" class="bubble">
      <span class="bubble-text" :style="{ color }">COMEÇAR</span>
    </div>
    <button
      type="button"
      class="node"
      :class="{ 'is-current': state === 'current' }"
      :aria-label="ariaLabel"
      :style="{
        backgroundColor: bg,
        borderBottomColor: locked ? colors.lockedDark : 'rgba(0,0,0,0.22)',
      }"
      @click="emit('select')"
    >
      <AppIcon :name="iconName" :size="32" :color="locked ? colors.lockedIcon : '#fff'" />
    </button>
    <span class="node-label" :class="{ 'is-muted': locked }">{{ label }}</span>
  </div>
</template>

<style scoped>
.node-wrap {
  display: flex;
  flex-direction: column;
  align-items: center;
  margin: 8px 0;
  width: 130px;
}

.node {
  width: 72px;
  height: 68px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  border-bottom: 6px solid transparent;
  transition: transform 0.08s ease;
}

.node.is-current {
  width: 82px;
  height: 76px;
}

.node:active {
  transform: translateY(3px);
  border-bottom-width: 3px;
}

.node-label {
  margin-top: 6px;
  font-size: 12px;
  font-weight: 700;
  color: var(--text);
  text-align: center;
  max-width: 100%;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.node-label.is-muted {
  color: var(--muted);
}

.bubble {
  background: #ffffff;
  border: 2px solid var(--border);
  border-radius: 10px;
  padding: 4px 10px;
  margin-bottom: 6px;
}

.bubble-text {
  font-weight: 900;
  font-size: 12px;
  letter-spacing: 1px;
}
</style>
