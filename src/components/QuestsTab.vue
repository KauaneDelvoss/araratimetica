<script setup>
import { computed } from 'vue';
import AppIcon from './AppIcon.vue';
import ProgressBar from './ProgressBar.vue';
import { colors, mascots } from '../theme';
import { flattenLessons, isUnlocked } from '../data';
import { getDailyQuests } from '../services/gamificationService';

const props = defineProps({
  user: { type: Object, required: true },
  progress: { type: Object, required: true },
  modules: { type: Array, default: () => [] },
});

const emit = defineEmits(['open-lesson']);

const allLessons = computed(() => flattenLessons(props.modules));
const daily = computed(() => getDailyQuests(props.progress));
const upcoming = computed(() =>
  allLessons.value.filter((l) => !props.progress.completed[l.id]).slice(0, 3)
);
const firstName = computed(() => (props.user.name || 'Aluno').split(' ')[0]);
</script>

<template>
  <div>
    <div class="welcome-row">
      <div class="welcome">
        <h2 class="welcome-title">Olá, {{ firstName }}!</h2>
        <p class="welcome-body">
          {{ progress.lessonsToday > 0 ? 'Você já praticou hoje. Que tal mais uma missão?' : 'Cinco minutinhos hoje já fazem diferença.' }}
        </p>
      </div>
      <img
        :src="progress.lessonsToday > 0 ? mascots.coracao : mascots.joinha"
        alt="Mascote"
        class="mascot"
      />
    </div>

    <div class="quests-columns">
      <section class="col">
        <h3 class="heading">Missões diárias</h3>
        <div class="card">
          <div
            v-for="(q, i) in daily"
            :key="q.id"
            class="quest"
            :class="{ 'quest-divider': i > 0 }"
          >
            <div class="quest-icon" :class="{ 'is-done': q.value >= q.goal }">
              <AppIcon
                :name="q.value >= q.goal ? 'checkmark' : q.icon"
                :size="22"
                :color="q.value >= q.goal ? '#fff' : colors.goldDark"
              />
            </div>
            <div class="quest-body">
              <div class="quest-title">{{ q.title }}</div>
              <div class="quest-bar">
                <ProgressBar :value="q.value / q.goal" :color="colors.gold" />
                <span class="quest-count">{{ Math.min(q.value, q.goal) }}/{{ q.goal }}</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section class="col">
        <h3 class="heading">Próximas missões</h3>
        <div v-if="upcoming.length === 0" class="empty">
          <img :src="mascots.formatura" alt="Mascote de formatura" class="empty-img" />
          <p class="muted">Você concluiu toda a trilha disponível. Parabéns!</p>
        </div>

        <button
          v-for="l in upcoming"
          :key="l.id"
          type="button"
          class="card upcoming"
          :class="{ 'is-locked': !isUnlocked(l.id, progress.completed, allLessons) }"
          :disabled="!isUnlocked(l.id, progress.completed, allLessons)"
          @click="emit('open-lesson', l.id)"
        >
          <div
            class="up-icon"
            :style="{ backgroundColor: isUnlocked(l.id, progress.completed, allLessons) ? l.color : colors.locked }"
          >
            <AppIcon :name="isUnlocked(l.id, progress.completed, allLessons) ? 'play' : 'lock-closed'" :size="20" color="#fff" />
          </div>
          <div class="up-info">
            <div class="quest-title">{{ l.title }}</div>
            <div class="muted">{{ l.moduleTitle }} • {{ (l.questions || []).length }} questões • ~5 min</div>
          </div>
          <AppIcon name="chevron-forward" :size="20" :color="colors.muted" />
        </button>
      </section>
    </div>
  </div>
</template>

<style scoped>
.welcome-row {
  display: flex;
  gap: 12px;
  align-items: center;
}

.welcome {
  flex: 1;
  background: var(--primary);
  border-radius: 18px;
  padding: 16px 20px;
  border-bottom: 4px solid var(--primary-dark);
}

.welcome-title {
  margin: 0;
  font-size: 20px;
  font-weight: 900;
  color: #ffffff;
}

.welcome-body {
  margin: 6px 0 0;
  color: rgba(255, 255, 255, 0.92);
  font-size: 14px;
  line-height: 20px;
}

.mascot {
  width: 112px;
  height: 112px;
  object-fit: contain;
  flex-shrink: 0;
}

.quests-columns {
  display: grid;
  grid-template-columns: 1fr;
  gap: 8px;
}

.col {
  min-width: 0;
}

.heading {
  font-size: 19px;
  font-weight: 900;
  color: var(--text);
  margin: 22px 0 10px;
}

.card {
  background: var(--card);
  border: 2px solid var(--border);
  border-radius: 18px;
  padding: 14px;
  margin-bottom: 10px;
}

.quest {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px 0;
}

.quest-divider {
  border-top: 1px solid var(--border);
}

.quest-icon {
  width: 44px;
  height: 44px;
  border-radius: 12px;
  background: var(--gold-light);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.quest-icon.is-done {
  background: var(--gold);
}

.quest-body {
  flex: 1;
}

.quest-title {
  font-weight: 800;
  color: var(--text);
  font-size: 15px;
}

.quest-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 6px;
}

.quest-count {
  color: var(--muted);
  font-weight: 700;
  font-size: 12px;
  width: 40px;
  text-align: right;
}

.upcoming {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 12px;
  text-align: left;
  transition: border-color 0.15s ease;
}

.upcoming:not(:disabled):hover {
  border-color: var(--primary);
}

.upcoming.is-locked {
  opacity: 0.55;
}

.up-icon {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.up-info {
  flex: 1;
}

.muted {
  color: var(--muted);
  font-size: 13px;
  line-height: 19px;
}

.empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  text-align: center;
}

.empty-img {
  width: 140px;
  height: 140px;
  object-fit: contain;
}

@media (min-width: 900px) {
  .quests-columns {
    grid-template-columns: repeat(2, 1fr);
    gap: 24px;
    align-items: start;
  }
}
</style>
