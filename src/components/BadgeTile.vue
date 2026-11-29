<script setup>
import { computed } from 'vue';
import AppIcon from './AppIcon.vue';
import { colors } from '../theme';

const props = defineProps({
  badge: { type: Object, required: true },
});

const earned = computed(() => props.badge.earned);
</script>

<template>
  <article class="badge-tile" :class="{ 'is-locked': !earned }">
    <div
      class="badge-circle"
      :style="{
        backgroundColor: earned ? badge.color : colors.locked,
        borderBottomColor: earned ? 'rgba(0,0,0,0.2)' : colors.lockedDark,
      }"
    >
      <AppIcon :name="earned ? badge.icon : 'lock-closed'" :size="34" color="#fff" />
    </div>
    <h3 class="badge-title">{{ badge.title }}</h3>
    <p class="badge-desc">{{ earned ? 'Conquistado!' : badge.description }}</p>
  </article>
</template>

<style scoped>
.badge-tile {
  background: var(--card);
  border: 2px solid var(--border);
  border-radius: 20px;
  padding: 16px;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
}

.badge-tile.is-locked {
  opacity: 0.55;
}

.badge-circle {
  width: 76px;
  height: 76px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  border-bottom: 5px solid;
  margin-bottom: 10px;
}

.badge-title {
  margin: 0;
  font-weight: 800;
  color: var(--text);
  font-size: 14px;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.badge-desc {
  margin: 4px 0 0;
  color: var(--muted);
  font-size: 12px;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
</style>
