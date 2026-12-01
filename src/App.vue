<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue';
import BottomNav from './components/BottomNav.vue';
import AnalyticsScreen from './screens/AnalyticsScreen.vue';
import ClassAdminScreen from './screens/ClassAdminScreen.vue';
import HelpDeskScreen from './screens/HelpDeskScreen.vue';
import LessonScreen from './screens/LessonScreen.vue';
import LoginScreen from './screens/LoginScreen.vue';
import PathScreen from './screens/PathScreen.vue';
import ProfileScreen from './screens/ProfileScreen.vue';
import QuestsScreen from './screens/QuestsScreen.vue';
import { flattenLessons, isUnlocked } from './data';
import { logoutInstitutional, subscribeAuthSession } from './services/authService';
import {
  getStudentClassProgress,
  joinClassByCode,
  listAuthorizedClasses,
  setActiveClass,
} from './services/classService';
import { loadCurriculumForClass } from './services/curriculumService';
import {
  buildClassProgressState,
  buildProgressState,
  getBadges,
} from './services/gamificationService';
import { createHelpTicket, listStudentTickets } from './services/helpService';

const user = ref(null);
const authReady = ref(false);
const pendingEmail = ref('');
const authError = ref('');

const tab = ref('trilha');
const lessonId = ref(null);
const progress = ref(buildProgressState({}));
const tickets = ref([]);
const classes = ref([]);
const activeClassId = ref(null);
const modules = ref([]);
const exercises = ref([]);
const loadingData = ref(false);
const dataError = ref('');

const helpSubmitting = ref(false);
const helpError = ref('');

let unsubscribeAuth = null;

const activeClass = computed(
  () => classes.value.find((c) => c.id === activeClassId.value) || null
);

const allLessons = computed(() => flattenLessons(modules.value));
const lesson = computed(() => allLessons.value.find((l) => l.id === lessonId.value));
const badges = computed(() => getBadges(progress.value, tickets.value, modules.value));
const badgesEarned = computed(() => badges.value.filter((b) => b.earned).length);

const moduleMeta = computed(() => {
  const current = lesson.value;
  if (!current || progress.value.completed[current.id]) {
    return { completesModule: null, nextModuleTitle: null };
  }
  const mod = modules.value[current.moduleIndex];
  if (!mod) return { completesModule: null, nextModuleTitle: null };
  const finishesModule = (mod.lessons || []).every(
    (l) => l.id === current.id || progress.value.completed[l.id]
  );
  if (!finishesModule) {
    return { completesModule: null, nextModuleTitle: null };
  }
  return {
    completesModule: mod.badge?.title || mod.title,
    nextModuleTitle: modules.value[current.moduleIndex + 1]?.title ?? null,
  };
});

function defaultTabForRole(role) {
  if (role === 'professor') return 'turmas';
  if (role === 'monitor') return 'duvidas';
  return 'trilha';
}

function changeTab(nextTab) {
  const role = user.value?.role || 'aluno';
  if (nextTab === 'turmas' && role !== 'professor') return;
  if ((nextTab === 'duvidas' || nextTab === 'painel') && role === 'aluno') return;
  tab.value = nextTab;
}

async function refreshCurriculumAndTickets(preferredClassId = null) {
  if (!user.value) return;
  loadingData.value = true;
  dataError.value = '';
  try {
    const classList = await listAuthorizedClasses(user.value);
    classes.value = classList;

    const chosenId =
      preferredClassId ||
      (classList.some((c) => c.id === activeClassId.value) && activeClassId.value) ||
      (classList.some((c) => c.id === user.value.activeClassId) && user.value.activeClassId) ||
      classList[0]?.id ||
      null;

    activeClassId.value = chosenId;

    const [curriculum, studentTickets, classProgress] = await Promise.all([
      loadCurriculumForClass({
        classId: chosenId,
        includeUnpublished: user.value.role === 'professor',
      }),
      listStudentTickets(user.value.uid, chosenId),
      chosenId
        ? getStudentClassProgress(user.value.uid, chosenId).catch((err) => {
            console.warn('[App] Não foi possível carregar o progresso da turma:', err);
            return null;
          })
        : Promise.resolve(null),
    ]);

    modules.value = curriculum.modules;
    exercises.value = curriculum.exercises;
    tickets.value = studentTickets;
    if (chosenId) {
      // Emblemas, XP, ofensiva e nota refletem só a turma selecionada.
      // Missões diárias continuam vindo do estado atual (globais).
      const current = progress.value;
      progress.value = buildClassProgressState(
        {
          streak: current.streak,
          lastPracticeDate: current.lastPracticeDate,
          dailyDate: current.dailyDate,
          xpToday: current.xpToday,
          lessonsToday: current.lessonsToday,
          exercisesToday: current.exercisesToday,
          firstTryToday: current.firstTryToday,
        },
        classProgress
      );
    }
  } catch (err) {
    console.error('[App] Erro ao carregar dados da turma:', err);
    dataError.value = err?.message || 'Erro de permissão ao carregar dados.';
    modules.value = [];
    exercises.value = [];
    tickets.value = [];
  } finally {
    loadingData.value = false;
  }
}

async function handleAuthenticated(profile) {
  pendingEmail.value = '';
  authError.value = '';
  user.value = profile;
  progress.value = buildProgressState(profile);
  tab.value = defaultTabForRole(profile.role);
  await refreshCurriculumAndTickets(profile.activeClassId);
}

async function selectClass(nextClassId) {
  activeClassId.value = nextClassId;
  if (!user.value) return;
  try {
    await setActiveClass(user.value.uid, nextClassId).catch(() => {});
    await refreshCurriculumAndTickets(nextClassId);
  } catch (err) {
    console.error('[App] Erro ao trocar turma:', err);
    dataError.value = err?.message || 'Erro ao carregar a turma selecionada.';
  }
}

async function joinClass(code) {
  if (!user.value) return;
  const classId = await joinClassByCode({ user: user.value, code });
  await setActiveClass(user.value.uid, classId).catch(() => {});
  await refreshCurriculumAndTickets(classId);
}

function openLesson(id) {
  if (isUnlocked(id, progress.value.completed, allLessons.value)) {
    helpError.value = '';
    lessonId.value = id;
  }
}

function handleAttemptRecorded(updatedProgress) {
  if (updatedProgress) {
    progress.value = updatedProgress;
  }
}

function finishLesson(updatedProgress) {
  if (updatedProgress) {
    progress.value = updatedProgress;
  }
  lessonId.value = null;
  tab.value = 'trilha';
}

async function addTicket(payload) {
  if (!user.value) return;
  helpError.value = '';
  helpSubmitting.value = true;
  try {
    const created = await createHelpTicket({
      student: user.value,
      classId: activeClassId.value,
      moduleId: payload.moduleId,
      moduleTitle: payload.moduleTitle,
      lessonId: payload.lessonId,
      lessonTitle: payload.lessonTitle,
      exerciseId: payload.exerciseId,
      exerciseText: payload.exerciseText,
      questionText: payload.text,
      idempotencyKey: payload.idempotencyKey,
    });
    tickets.value = [created, ...tickets.value.filter((t) => t.id !== created.id)];
    if (typeof payload.onSuccess === 'function') payload.onSuccess();
  } catch (err) {
    helpError.value = err.message || 'Não foi possível enviar o pedido de ajuda.';
  } finally {
    helpSubmitting.value = false;
  }
}

async function logout() {
  await logoutInstitutional();
  user.value = null;
  pendingEmail.value = '';
  dataError.value = '';
  progress.value = buildProgressState({});
  tickets.value = [];
  classes.value = [];
  activeClassId.value = null;
  modules.value = [];
  exercises.value = [];
  lessonId.value = null;
  tab.value = 'trilha';
}

onMounted(() => {
  unsubscribeAuth = subscribeAuthSession(async (state) => {
    authReady.value = true;
    try {
      if (state.status === 'authenticated') {
        await handleAuthenticated(state.profile);
      } else if (state.status === 'pending_verification') {
        user.value = null;
        pendingEmail.value = state.email || '';
        authError.value = '';
      } else {
        user.value = null;
        pendingEmail.value = '';
        authError.value = state.error || '';
      }
    } catch (err) {
      console.error('[App] Erro na inicialização da sessão:', err);
      authError.value = err?.message || 'Falha ao inicializar sessão.';
    }
  });
});

onUnmounted(() => {
  if (typeof unsubscribeAuth === 'function') unsubscribeAuth();
});
</script>

<template>
  <div class="safe">
    <main class="shell">
      <div v-if="!authReady" class="boot-screen">
        Carregando sessão institucional...
      </div>

      <LoginScreen
        v-else-if="!user"
        :pending-email="pendingEmail"
        :external-error="authError"
        @authenticated="handleAuthenticated"
      />

      <LessonScreen
        v-else-if="lesson"
        :key="lesson.id"
        :lesson="lesson"
        :user="user"
        :class-id="activeClassId"
        :completes-module="moduleMeta.completesModule"
        :next-module-title="moduleMeta.nextModuleTitle"
        :streak-after="progress.practicedToday ? progress.streak : progress.streak + 1"
        :tickets="tickets"
        :modules="modules"
        :participation-rule="activeClass?.participationRule"
        :class-progress="progress"
        :help-submitting="helpSubmitting"
        :help-error="helpError"
        @help="addTicket"
        @exit="lessonId = null"
        @attempt-recorded="handleAttemptRecorded"
        @finish="finishLesson"
      />

      <div v-else class="app-layout">
        <BottomNav :tab="tab" :role="user.role" @change="changeTab" />
        <div class="tab-view">
          <p v-if="dataError" class="data-error">{{ dataError }}</p>

          <ClassAdminScreen
            v-if="tab === 'turmas'"
            :user="user"
            :classes="classes"
            :active-class-id="activeClassId"
            :modules="modules"
            @select-class="selectClass"
            @classes-changed="refreshCurriculumAndTickets($event)"
            @curriculum-changed="refreshCurriculumAndTickets(activeClassId)"
          />

          <HelpDeskScreen
            v-else-if="tab === 'duvidas'"
            :user="user"
            :classes="classes"
            :active-class-id="activeClassId"
            @select-class="selectClass"
          />

          <AnalyticsScreen
            v-else-if="tab === 'painel'"
            :user="user"
            :classes="classes"
            :active-class-id="activeClassId"
            :modules="modules"
            :exercises="exercises"
            @select-class="selectClass"
          />

          <PathScreen
            v-else-if="tab === 'trilha'"
            :progress="progress"
            :badges-earned="badgesEarned"
            :modules="modules"
            :classes="classes"
            :active-class-id="activeClassId"
            :loading="loadingData"
            :can-join="(user.role || 'aluno') === 'aluno'"
            :join-class="joinClass"
            @select-class="selectClass"
            @open-lesson="openLesson"
          />

          <QuestsScreen
            v-else-if="tab === 'missoes'"
            :user="user"
            :progress="progress"
            :badges="badges"
            :modules="modules"
            @open-lesson="openLesson"
          />

          <ProfileScreen
            v-else
            :user="user"
            :progress="progress"
            :badges="badges"
            :tickets="tickets"
            :modules="modules"
            :active-class="activeClass"
            @logout="logout"
          />
        </div>
      </div>
    </main>
  </div>
</template>

<style scoped>
.safe {
  min-height: 100%;
  height: 100%;
  display: flex;
  background: var(--bg);
}

.shell {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  background: var(--bg);
}

.boot-screen {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 800;
  color: var(--muted);
}

.app-layout {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-height: 0;
}

.tab-view {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-height: 0;
  min-width: 0;
  order: 1;
}

.data-error {
  margin: 12px 16px 0;
  padding: 10px 14px;
  border-radius: 10px;
  background: #fee2e2;
  color: #991b1b;
  font-size: 13px;
  font-weight: 700;
}

@media (min-width: 768px) {
  .app-layout {
    flex-direction: row;
  }

  .tab-view {
    order: 2;
  }
}
</style>