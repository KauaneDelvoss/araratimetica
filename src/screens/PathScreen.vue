<script setup>
import { computed, ref } from 'vue';
import AppIcon from '../components/AppIcon.vue';
import PathNode from '../components/PathNode.vue';
import StatPill from '../components/StatPill.vue';
import { colors, mascots } from '../theme';
import { flattenLessons, isModuleDone, previousLesson } from '../data';

const OFFSETS = [-10, -70, -95, -60];

const props = defineProps({
  progress: { type: Object, required: true },
  badgesEarned: { type: Number, required: true },
  modules: { type: Array, default: () => [] },
  classes: { type: Array, default: () => [] },
  activeClassId: { type: String, default: null },
  loading: { type: Boolean, default: false },
  canJoin: { type: Boolean, default: false },
  // Recebe o código e retorna uma Promise; rejeita com a mensagem de erro.
  joinClass: { type: Function, default: null },
});

const emit = defineEmits(['open-lesson', 'select-class']);

const notice = ref('');

const joinOpen = ref(false);
const joinCode = ref('');
const joinBusy = ref(false);
const joinError = ref('');

async function submitJoin() {
  if (!props.joinClass || joinBusy.value) return;
  joinError.value = '';
  joinBusy.value = true;
  try {
    await props.joinClass(joinCode.value);
    joinCode.value = '';
    joinOpen.value = false;
    notice.value = 'Você entrou na turma!';
  } catch (err) {
    joinError.value = err?.message || 'Não foi possível entrar na turma.';
  } finally {
    joinBusy.value = false;
  }
}

const allLessons = computed(() => flattenLessons(props.modules));
const currentId = computed(() => allLessons.value.find((l) => !props.progress.completed[l.id])?.id);

function getLessonState(lessonId) {
  if (props.progress.completed[lessonId]) return 'done';
  if (lessonId === currentId.value) return 'current';
  return 'locked';
}

function handleLessonPress(lessonId) {
  const state = getLessonState(lessonId);
  if (state === 'locked') {
    notice.value = `Conclua "${previousLesson(lessonId, allLessons.value)?.title}" para desbloquear esta lição.`;
  } else {
    notice.value = '';
    emit('open-lesson', lessonId);
  }
}

function handleTrophyPress(m, done) {
  notice.value = done
    ? `Emblema "${m.badge?.title}" conquistado!`
    : `Conclua o módulo ${m.title} para ganhar o emblema "${m.badge?.title}".`;
}
</script>

<template>
  <div class="screen">
    <header class="top-bar">
      <div class="top-bar-inner">
        <div class="brand">∑ <span class="brand-accent">missões</span></div>
        <div class="stats">
          <StatPill icon="flame" :color="colors.accent" :value="progress.streak" />
          <StatPill icon="flash" :color="colors.goldDark" :value="progress.xp" />
          <StatPill icon="ribbon" :color="colors.green" :value="badgesEarned" />
        </div>
      </div>
    </header>

    <div class="scroll-area">
      <div class="container">
        <div v-if="classes.length > 0" class="class-bar">
          <label class="class-label" for="path-class-select">Turma ativa:</label>
          <select
            id="path-class-select"
            class="class-select"
            :value="activeClassId"
            @change="emit('select-class', $event.target.value)"
          >
            <option v-for="cls in classes" :key="cls.id" :value="cls.id">
              {{ cls.name }} ({{ cls.term }})
            </option>
          </select>
          <button
            v-if="canJoin && !joinOpen"
            type="button"
            class="join-toggle"
            @click="joinOpen = true"
          >
            + Entrar com código
          </button>
        </div>

        <form
          v-if="canJoin && (joinOpen || (!loading && classes.length === 0))"
          class="join-card"
          @submit.prevent="submitJoin"
        >
          <label class="class-label" for="join-code-input">Código da turma</label>
          <div class="join-row">
            <input
              id="join-code-input"
              v-model="joinCode"
              class="join-input"
              maxlength="8"
              autocomplete="off"
              placeholder="Ex.: K7MQ2P"
              @input="joinCode = joinCode.toUpperCase()"
            />
            <button type="submit" class="join-btn" :disabled="joinBusy || !joinCode.trim()">
              {{ joinBusy ? 'Entrando...' : 'Entrar' }}
            </button>
            <button
              v-if="classes.length > 0"
              type="button"
              class="join-cancel"
              @click="joinOpen = false; joinError = ''"
            >
              Cancelar
            </button>
          </div>
          <p v-if="joinError" class="join-error">{{ joinError }}</p>
        </form>

        <button v-if="notice" type="button" class="notice" @click="notice = ''">
          <AppIcon name="lock-closed" :size="16" :color="colors.body" />
          <span class="notice-text">{{ notice }}</span>
          <AppIcon name="close" :size="16" :color="colors.body" />
        </button>

        <div v-if="loading" class="empty-state">
          <p class="empty-copy">Carregando módulos autorizados...</p>
        </div>

        <div v-else-if="classes.length === 0" class="empty-state">
          <img :src="mascots.lendo" alt="Mascote lendo" class="empty-mascot" />
          <h2 class="empty-title">Nenhuma turma vinculada</h2>
          <p class="empty-copy">
            Sua conta ainda não está em nenhuma turma. Peça o <strong>código da turma</strong> ao professor e digite acima.
          </p>
        </div>

        <div v-else-if="modules.length === 0" class="empty-state">
          <img :src="mascots.pensando" alt="Mascote pensando" class="empty-mascot" />
          <h2 class="empty-title">Nenhum módulo publicado ainda</h2>
          <p class="empty-copy">
            O professor desta turma ainda não publicou módulos ou exercícios na trilha.
          </p>
        </div>

        <div v-else class="modules-grid">
          <section v-for="(m, mi) in modules" :key="m.id" class="module-section">
            <div
              class="unit"
              :style="{
                backgroundColor: !(mi === 0 || isModuleDone(modules[mi - 1], progress.completed))
                  ? colors.lockedDark
                  : m.color || colors.primary,
              }"
            >
              <div class="unit-eyebrow">MÓDULO {{ mi + 1 }}</div>
              <h2 class="unit-title">{{ m.title }}</h2>
              <p class="unit-desc">{{ m.description }}</p>
            </div>

            <div class="path">
              <img
                :src="mascots[m.mascot] || mascots.abaco"
                :alt="`Mascote do módulo ${m.title}`"
                class="mascot"
                :class="[
                  mi % 2 === 0 ? 'mascot-right' : 'mascot-left',
                  { 'is-locked': !(mi === 0 || isModuleDone(modules[mi - 1], progress.completed)) },
                ]"
              />

              <PathNode
                v-for="(l, li) in m.lessons"
                :key="l.id"
                :offset="OFFSETS[li % OFFSETS.length] * (mi % 2 === 0 ? 1 : -1)"
                :state="getLessonState(l.id)"
                :color="m.color || colors.primary"
                :label="l.title"
                @select="handleLessonPress(l.id)"
              />

              <PathNode
                :offset="OFFSETS[(m.lessons || []).length % OFFSETS.length] * (mi % 2 === 0 ? 1 : -1)"
                :state="isModuleDone(m, progress.completed) ? 'trophy' : 'trophy-locked'"
                :color="colors.gold"
                :label="m.badge?.title || 'Conquista'"
                @select="handleTrophyPress(m, isModuleDone(m, progress.completed))"
              />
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

.top-bar {
  border-bottom: 2px solid var(--border);
  background: var(--card);
  flex-shrink: 0;
}

.top-bar-inner {
  max-width: 1120px;
  margin: 0 auto;
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 10px 16px;
}

.brand {
  font-size: 18px;
  font-weight: 900;
  color: var(--text);
}

.brand-accent {
  color: var(--accent);
}

.stats {
  display: flex;
  align-items: center;
}

.scroll-area {
  flex: 1;
  overflow-y: auto;
}

.container {
  max-width: 1120px;
  margin: 0 auto;
  padding: 16px 16px 40px;
}

.class-bar {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 14px;
  background: var(--surface);
  border: 2px solid var(--border);
  border-radius: 14px;
  padding: 10px 12px;
}

.class-label {
  font-size: 13px;
  font-weight: 800;
  color: var(--text);
}

.class-select {
  flex: 1;
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 8px 10px;
  font-size: 14px;
  font-weight: 700;
  color: var(--text);
  background: var(--card);
}

.join-toggle,
.join-cancel {
  border: none;
  background: none;
  color: var(--primary);
  font-weight: 800;
  font-size: 13px;
  cursor: pointer;
  white-space: nowrap;
}

.join-card {
  margin-bottom: 14px;
  background: var(--surface);
  border: 2px solid var(--border);
  border-radius: 14px;
  padding: 12px;
}

.join-row {
  display: flex;
  gap: 8px;
  margin-top: 6px;
  align-items: center;
}

.join-input {
  flex: 1;
  min-width: 0;
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 10px 12px;
  font-size: 18px;
  font-weight: 800;
  letter-spacing: 3px;
  text-transform: uppercase;
  color: var(--text);
  background: var(--card);
}

.join-btn {
  border: none;
  border-radius: 10px;
  padding: 10px 16px;
  font-weight: 800;
  color: #fff;
  background: var(--primary);
  cursor: pointer;
}

.join-btn:disabled {
  opacity: 0.5;
  cursor: default;
}

.join-error {
  margin: 8px 0 0;
  color: #991b1b;
  font-size: 13px;
  font-weight: 700;
}

.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  background: var(--surface);
  border: 2px solid var(--border);
  border-radius: 20px;
  padding: 28px 20px;
  margin-top: 16px;
}

.empty-mascot {
  width: 120px;
  height: 120px;
  object-fit: contain;
}

.empty-title {
  margin: 10px 0 6px;
  font-size: 20px;
  font-weight: 900;
  color: var(--text);
}

.empty-copy {
  margin: 0;
  max-width: 460px;
  font-size: 14px;
  line-height: 21px;
  color: var(--body);
}

.notice {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 8px;
  background: var(--surface);
  padding: 12px 14px;
  margin-bottom: 14px;
  border-radius: 12px;
  text-align: left;
  border: 1px solid var(--border);
}

.notice-text {
  flex: 1;
  color: var(--text);
  font-weight: 600;
  font-size: 14px;
}

.modules-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 16px;
}

.module-section {
  min-width: 0;
}

.unit {
  border-radius: 18px;
  padding: 18px;
  border-bottom: 4px solid rgba(0, 0, 0, 0.18);
}

.unit-eyebrow {
  color: rgba(255, 255, 255, 0.85);
  font-weight: 800;
  font-size: 12px;
  letter-spacing: 1.5px;
}

.unit-title {
  margin: 2px 0 0;
  color: #ffffff;
  font-weight: 900;
  font-size: 22px;
}

.unit-desc {
  margin: 4px 0 0;
  color: rgba(255, 255, 255, 0.92);
  font-size: 14px;
}

.path {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 18px 0;
  min-height: 200px;
}

.mascot {
  position: absolute;
  top: 30px;
  width: 130px;
  height: 130px;
  object-fit: contain;
  pointer-events: none;
}

.mascot-right {
  right: 0;
}

.mascot-left {
  left: 0;
}

.mascot.is-locked {
  opacity: 0.45;
}

@media (min-width: 768px) {
  .top-bar-inner {
    justify-content: flex-end;
    padding: 12px 28px;
  }

  .brand {
    display: none;
  }

  .container {
    padding: 24px 28px 48px;
  }
}

@media (min-width: 1024px) {
  .modules-grid {
    grid-template-columns: repeat(2, 1fr);
    gap: 24px 32px;
    align-items: start;
  }

  .module-section {
    background: var(--surface);
    border: 2px solid var(--border);
    border-radius: 22px;
    padding: 16px;
  }
}
</style>
