<script setup>
import { computed } from 'vue';
import BadgeTile from './BadgeTile.vue';
import { mascots } from '../theme';

const props = defineProps({
  badges: { type: Array, required: true },
});

const earned = computed(() => props.badges.filter((b) => b.earned).length);
</script>

<template>
  <div>
    <div class="badge-header">
      <img :src="mascots.formatura" alt="Mascote com chapéu de formatura" class="badge-img" />
      <div class="header-text">
        <h3 class="heading">Sua coleção</h3>
        <p class="muted">
          {{ earned }} de {{ badges.length }} emblemas conquistados. Emblemas de maestria contam para a nota de participação.
        </p>
      </div>
    </div>

    <div class="grid">
      <BadgeTile v-for="b in badges" :key="b.id" :badge="b" />
    </div>
  </div>
</template>

<style scoped>
.badge-header {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 18px;
}

.badge-img {
  width: 90px;
  height: 90px;
  object-fit: contain;
  flex-shrink: 0;
}

.header-text {
  flex: 1;
}

.heading {
  font-size: 19px;
  font-weight: 900;
  color: var(--text);
  margin: 0 0 6px;
}

.muted {
  margin: 0;
  color: var(--muted);
  font-size: 13px;
  line-height: 19px;
}

.grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 12px;
}

@media (min-width: 640px) {
  .grid {
    grid-template-columns: repeat(3, 1fr);
    gap: 14px;
  }
}

@media (min-width: 1024px) {
  .grid {
    grid-template-columns: repeat(4, 1fr);
    gap: 16px;
  }
}
</style>
