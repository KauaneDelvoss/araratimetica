<script setup>
import AppIcon from './AppIcon.vue';

defineProps({
  icon: { type: String, required: true },
  color: { type: String, required: true },
  value: { type: [String, Number], required: true },
  label: { type: String, required: true },
});
</script>

<template>
  <div class="stat">
    <AppIcon :name="icon" :size="24" :color="color" />
    <div>
      <div class="stat-value">{{ value }}</div>
      <div class="stat-label">{{ label }}</div>
    </div>
  </div>
</template>

<style scoped>
.stat {
  display: flex;
  align-items: center;
  gap: 10px;
  border: 2px solid var(--border);
  border-radius: 16px;
  padding: 12px;
  background: var(--card);
}

.stat-value {
  font-size: 18px;
  font-weight: 900;
  color: var(--text);
}

.stat-label {
  font-size: 12px;
  color: var(--muted);
}
</style>
