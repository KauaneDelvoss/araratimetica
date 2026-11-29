<script setup>
import { computed } from 'vue';
import { colors } from '../theme';

const props = defineProps({
  value: { type: Number, required: true },
  color: { type: String, default: colors.green },
  height: { type: Number, default: 14 },
  track: { type: String, default: colors.locked },
});

const pct = computed(() => Math.max(0, Math.min(1, props.value)) * 100);
</script>

<template>
  <div class="track" :style="{ height: `${height}px`, backgroundColor: track }">
    <div class="fill" :style="{ width: `${pct}%`, backgroundColor: color }" />
  </div>
</template>

<style scoped>
.track {
  border-radius: 10px;
  overflow: hidden;
  flex: 1;
}

.fill {
  height: 100%;
  border-radius: 10px;
  transition: width 0.25s ease;
}
</style>
