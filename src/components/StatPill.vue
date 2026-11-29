<script setup>
import AppIcon from './AppIcon.vue';

defineProps({
  icon: { type: String, required: true },
  value: { type: [Number, String], required: true },
  color: { type: String, required: true },
});
</script>

<template>
  <div class="pill">
    <AppIcon :name="icon" :size="18" :color="color" />
    <span class="pill-text" :style="{ color }">{{ value }}</span>
  </div>
</template>

<style scoped>
.pill {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 8px;
}

.pill-text {
  font-weight: 800;
  font-size: 15px;
}
</style>
