<script setup>
import { computed } from 'vue';
import AppIcon from '../components/AppIcon.vue';
import BadgeTile from '../components/BadgeTile.vue';
import ProfileStatCard from '../components/ProfileStatCard.vue';
import { colors, mascots } from '../theme';
import { calculateParticipationScore } from '../services/gamificationService';

const props = defineProps({
  user: { type: Object, required: true },
  progress: { type: Object, required: true },
  badges: { type: Array, required: true },
  tickets: { type: Array, required: true },
  modules: { type: Array, default: () => [] },
  activeClass: { type: Object, default: null },
});

const emit = defineEmits(['logout']);

const badgesEarned = computed(() => props.badges.filter((b) => b.earned).length);
const showcase = computed(() =>
  [...props.badges].sort((a, b) => Number(b.earned) - Number(a.earned)).slice(0, 4)
);

const participation = computed(() =>
  calculateParticipationScore({
    badges: props.badges,
    modulesCount: props.modules.length,
    rule: props.activeClass?.participationRule,
  })
);

const roleLabel = computed(() => ({
  professor: 'Professor',
  monitor: 'Monitor',
  aluno: 'Aluno',
}[props.user.role] || 'Aluno'));
</script>

<template>
  <div class="screen">
    <header class="top">
      <div class="top-inner">
        <h1 class="username">{{ user.name }}</h1>
        <button type="button" aria-label="Sair da conta" class="logout-btn" @click="emit('logout')">
          <AppIcon name="log-out-outline" :size="24" :color="colors.muted" />
          <span class="logout-label">Sair</span>
        </button>
      </div>
    </header>

    <div class="scroll-area">
      <div class="content">
        <div class="profile-hero">
          <div class="avatar-wrap">
            <img :src="mascots.icone" alt="Avatar do usuário" class="avatar" />
          </div>
          <div class="hero-meta">
            <div class="hero-name">{{ user.name }}</div>
            <p class="email">{{ user.email }} • {{ roleLabel }} • TADS / UDESC</p>
            <p v-if="activeClass" class="class-tag">
              Turma: {{ activeClass.name }} ({{ activeClass.term }})
            </p>
          </div>
        </div>

        <h2 class="heading">Estatísticas</h2>
        <div class="stats-grid">
          <ProfileStatCard icon="flame" :color="colors.accent" :value="progress.streak" label="Dias de ofensiva" />
          <ProfileStatCard icon="flash" :color="colors.goldDark" :value="progress.xp" label="XP na turma" />
          <ProfileStatCard icon="ribbon" :color="colors.green" :value="badgesEarned" label="Emblemas" />
          <ProfileStatCard
            icon="school"
            :color="colors.primary"
            :value="participation.label"
            :label="`Participação (${participation.masteryEarned}/${participation.masteryTotal} maestria)`"
          />
        </div>

        <div class="profile-columns">
          <section class="col">
            <h2 class="heading">Meus emblemas</h2>
            <div class="grid">
              <BadgeTile v-for="b in showcase" :key="b.id" :badge="b" />
            </div>
          </section>

          <section class="col">
            <h2 class="heading">Meus pedidos de ajuda</h2>
            <div v-if="tickets.length === 0" class="empty">
              <img :src="mascots.pensando" alt="Mascote pensando" class="empty-img" />
              <p class="muted empty-copy">
                Quando surgir uma dúvida, toque na boia dentro do exercício para pedir ajuda.
              </p>
            </div>

            <div v-for="t in tickets" :key="t.id" class="ticket">
              <div class="ticket-text">“{{ t.questionText || t.text }}”</div>
              <div class="muted">{{ t.moduleTitle }} • {{ t.lessonTitle }}: {{ t.exerciseText || t.questionText }}</div>
              <div class="ticket-status" :class="{ 'is-answered': t.status === 'Respondido' }">
                {{ t.status }}
              </div>
              <div v-if="t.guidance" class="guidance">
                <div class="guidance-author">
                  Orientação de {{ t.answeredByName || 'Monitoria' }} ({{ t.answeredByRole || 'monitor' }}):
                </div>
                <div class="guidance-body">{{ t.guidance }}</div>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.screen {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-height: 0;
}

.top {
  border-bottom: 2px solid var(--border);
  background: var(--card);
  flex-shrink: 0;
}

.top-inner {
  max-width: 1120px;
  margin: 0 auto;
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 14px 16px;
}

.username {
  margin: 0;
  font-size: 20px;
  font-weight: 900;
  color: var(--text);
}

.logout-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 10px;
  border-radius: 10px;
}

.logout-btn:hover {
  background: var(--surface);
}

.logout-label {
  display: none;
  font-size: 14px;
  font-weight: 800;
  color: var(--muted);
}

.scroll-area {
  flex: 1;
  overflow-y: auto;
}

.content {
  max-width: 1120px;
  margin: 0 auto;
  padding: 16px 16px 40px;
}

.profile-hero {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
}

.avatar-wrap {
  width: 140px;
  height: 140px;
  border-radius: 50%;
  overflow: hidden;
  border: 4px solid var(--accent);
  flex-shrink: 0;
}

.avatar {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.hero-name {
  display: none;
}

.email {
  color: var(--muted);
  margin: 10px 0 0;
  font-size: 14px;
}

.class-tag {
  display: inline-block;
  margin: 8px 0 0;
  padding: 4px 10px;
  border-radius: 999px;
  background: var(--primary-light);
  color: var(--primary);
  font-size: 12px;
  font-weight: 800;
}

.heading {
  font-size: 19px;
  font-weight: 900;
  color: var(--text);
  margin: 22px 0 10px;
}

.stats-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 10px;
}

.profile-columns {
  display: grid;
  grid-template-columns: 1fr;
  gap: 8px;
}

.col {
  min-width: 0;
}

.grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 12px;
}

.empty {
  display: flex;
  align-items: center;
  gap: 12px;
  background: var(--surface);
  border: 2px solid var(--border);
  border-radius: 16px;
  padding: 14px;
}

.empty-img {
  width: 72px;
  height: 72px;
  object-fit: contain;
  flex-shrink: 0;
}

.empty-copy {
  flex: 1;
  margin: 0;
}

.ticket {
  background: var(--card);
  border: 2px solid var(--border);
  border-radius: 14px;
  padding: 14px;
  margin-bottom: 10px;
}

.ticket-text {
  font-weight: 700;
  color: var(--text);
  margin-bottom: 4px;
}

.ticket-status {
  color: var(--accent);
  font-weight: 800;
  font-size: 12px;
  margin-top: 6px;
}

.ticket-status.is-answered {
  color: var(--green-dark);
}

.guidance {
  margin-top: 8px;
  padding: 10px;
  border-radius: 10px;
  background: var(--green-light);
}

.guidance-author {
  font-size: 12px;
  font-weight: 800;
  color: var(--green-dark);
}

.guidance-body {
  font-size: 13px;
  color: var(--text);
  margin-top: 2px;
  line-height: 19px;
}

.muted {
  color: var(--muted);
  font-size: 13px;
  line-height: 19px;
}

@media (min-width: 768px) {
  .top-inner {
    padding: 14px 28px;
  }

  .logout-label {
    display: inline;
  }

  .content {
    padding: 24px 28px 48px;
  }

  .profile-hero {
    flex-direction: row;
    text-align: left;
    gap: 20px;
    background: var(--surface);
    border: 2px solid var(--border);
    border-radius: 22px;
    padding: 20px 24px;
  }

  .avatar-wrap {
    width: 96px;
    height: 96px;
  }

  .hero-name {
    display: block;
    font-size: 24px;
    font-weight: 900;
    color: var(--text);
  }

  .email {
    margin-top: 4px;
    font-size: 15px;
  }

  .stats-grid {
    grid-template-columns: repeat(4, 1fr);
    gap: 14px;
  }
}

@media (min-width: 960px) {
  .profile-columns {
    grid-template-columns: repeat(2, 1fr);
    gap: 28px;
    align-items: start;
  }
}
</style>
