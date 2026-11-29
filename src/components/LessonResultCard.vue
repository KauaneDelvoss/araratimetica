<script setup>
import AppIcon from './AppIcon.vue';

defineProps({
  icon: { type: String, required: true },
  color: { type: String, required: true },
  label: { type: String, required: true },
  value: { type: String, required: true },
});
</script>

<template>
  <div class="result" :style="{ borderColor: color }">
    <div class="result-label" :style="{ backgroundColor: color }">{{ label }}</div>
    <div class="result-value">
      <AppIcon :name="icon" :size="20" :color="color" />
      <span class="result-text" :style="{ color }">{{ value }}</span>
    </div>
  </div>
</template>

<style scoped>
.result {
  flex: 1;
  border: 2px solid;
  border-radius: 14px;
  overflow: hidden;
}

.result-label {
  color: #ffffff;
  font-weight: 800;
  font-size: 11px;
  text-align: center;
  padding: 4px 0;
}

.result-value {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  padding: 12px 4px;
  background: #ffffff;
}

.result-text {
  font-weight: 900;
  font-size: 16px;
}
</style>
