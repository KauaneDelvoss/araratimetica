<script setup>
import { computed, ref, watch } from 'vue';
import AppButton from '../components/AppButton.vue';
import AppIcon from '../components/AppIcon.vue';
import FunctionGraph from '../components/FunctionGraph.vue';
import LessonExitModal from '../components/LessonExitModal.vue';
import LessonHelpModal from '../components/LessonHelpModal.vue';
import LessonResultCard from '../components/LessonResultCard.vue';
import ProgressBar from '../components/ProgressBar.vue';
import { colors, mascots } from '../theme';
import { XP_FIRST_TRY, XP_LESSON_BONUS, XP_RETRY } from '../data';
import { completeLessonProgress, recordExerciseAttempt } from '../services/attemptService';
import {
  clearDraft,
  generateIdempotencyKey,
  loadDraft,
  saveDraft,
} from '../services/draftStorage';

const props = defineProps({
  lesson: { type: Object, required: true },
  user: { type: Object, required: true },
  classId: { type: String, default: null },
  completesModule: { type: String, default: null },
  nextModuleTitle: { type: String, default: null },
  streakAfter: { type: Number, required: true },
  tickets: { type: Array, required: true },
  modules: { type: Array, default: () => [] },
  participationRule: { type: Object, default: null },
  classProgress: { type: Object, default: null },
  helpSubmitting: { type: Boolean, default: false },
  helpError: { type: String, default: '' },
});

const emit = defineEmits(['help', 'exit', 'finish', 'attempt-recorded']);

const qi = ref(0);
const selected = ref(null);
const numericAnswer = ref('');
const status = ref('answering'); // answering | correct | wrong
const wrongHere = ref(0);
const stats = ref({ xp: 0, firstTry: 0, mistakes: 0 });
const finished = ref(false);
const helpOpen = ref(false);
const draft = ref(''); // RNF04: preservado enquanto tela aberta + localStorage
const toast = ref('');
const submitError = ref('');
const submitting = ref(false);
const finishing = ref(false);
const finishError = ref('');
const confirmExit = ref(false);
const pendingIdempotencyKey = ref(null);
const lastAwardedXp = ref(0);

const total = computed(() => props.lesson.questions.length);
const q = computed(() => props.lesson.questions[qi.value]);
const isNumeric = computed(() => q.value?.type === 'numeric');
const hasAnswer = computed(() =>
  isNumeric.value ? numericAnswer.value.trim().length > 0 : selected.value !== null
);
const progress = computed(() => (qi.value + (status.value === 'correct' ? 1 : 0)) / Math.max(1, total.value));
const myTickets = computed(() =>
  props.tickets.filter((t) => (t.exerciseId || t.questionId) === q.value?.id)
);

const perfect = computed(() => stats.value.mistakes === 0);
const totalXp = computed(() => stats.value.xp + XP_LESSON_BONUS);

function draftScopeKey() {
  return `${props.lesson.id}_${q.value?.id || qi.value}`;
}

function hydrateDraft() {
  if (!q.value) return;
  const saved = loadDraft('answer', props.user.uid, draftScopeKey());
  if (saved) {
    selected.value = saved.selected ?? null;
    numericAnswer.value = saved.numericAnswer ?? '';
    pendingIdempotencyKey.value = saved.idempotencyKey || null;
  } else {
    selected.value = null;
    numericAnswer.value = '';
    pendingIdempotencyKey.value = null;
  }
  const savedHelp = loadDraft('help', props.user.uid, draftScopeKey());
  draft.value = savedHelp?.text || '';
}

watch([qi, () => props.lesson.id], hydrateDraft, { immediate: true });

watch([selected, numericAnswer, pendingIdempotencyKey], () => {
  if (!q.value || status.value !== 'answering') return;
  saveDraft('answer', props.user.uid, draftScopeKey(), {
    selected: selected.value,
    numericAnswer: numericAnswer.value,
    idempotencyKey: pendingIdempotencyKey.value,
  });
});

watch(draft, (val) => {
  if (!q.value) return;
  if (val) {
    saveDraft('help', props.user.uid, draftScopeKey(), { text: val });
  } else {
    clearDraft('help', props.user.uid, draftScopeKey());
  }
});

async function check() {
  if (!hasAnswer.value || submitting.value) return;
  submitError.value = '';
  toast.value = '';

  // CT-08: reutiliza mesma chave de idempotência ao reenviar após queda de conexão.
  if (!pendingIdempotencyKey.value) {
    pendingIdempotencyKey.value = generateIdempotencyKey(props.user.uid, q.value.id);
    saveDraft('answer', props.user.uid, draftScopeKey(), {
      selected: selected.value,
      numericAnswer: numericAnswer.value,
      idempotencyKey: pendingIdempotencyKey.value,
    });
  }

  submitting.value = true;
  try {
    const rawAnswer = isNumeric.value ? numericAnswer.value.trim() : selected.value;
    const res = await recordExerciseAttempt({
      user: props.user,
      classId: props.classId,
      moduleId: props.lesson.moduleId,
      lessonId: props.lesson.id,
      exercise: q.value,
      rawAnswer,
      wrongHere: wrongHere.value,
      idempotencyKey: pendingIdempotencyKey.value,
      classProgress: props.classProgress,
    });

    clearDraft('answer', props.user.uid, draftScopeKey());
    pendingIdempotencyKey.value = null;
    emit('attempt-recorded', res.progress);

    if (res.correct) {
      lastAwardedXp.value = res.xpAwarded;
      stats.value = {
        ...stats.value,
        xp: stats.value.xp + res.xpAwarded,
        firstTry: stats.value.firstTry + (res.firstTry ? 1 : 0),
      };
      status.value = 'correct';
      if (res.duplicate) {
        toast.value = 'Envio anterior já confirmado e contabilizado uma única vez.';
      }
    } else {
      wrongHere.value += 1;
      stats.value = { ...stats.value, mistakes: stats.value.mistakes + 1 };
      status.value = 'wrong';
    }
  } catch (err) {
    // RNF04 / CT-08: preserva resposta e idempotencyKey na tela e no storage ao falhar rede.
    submitError.value =
      err.message || 'Falha ao enviar resposta. Sua resposta foi preservada para reenvio.';
  } finally {
    submitting.value = false;
  }
}

function retry() {
  submitError.value = '';
  selected.value = null;
  numericAnswer.value = '';
  pendingIdempotencyKey.value = null;
  status.value = 'answering';
}

function next() {
  toast.value = '';
  submitError.value = '';
  if (qi.value + 1 < total.value) {
    qi.value += 1;
    status.value = 'answering';
    wrongHere.value = 0;
  } else {
    finished.value = true;
  }
}

function sendHelp() {
  const helpIdempotencyKey = generateIdempotencyKey(props.user.uid, `help_${q.value.id}`);
  emit('help', {
    exerciseId: q.value.id,
    questionId: q.value.id,
    exerciseText: q.value.text,
    questionText: q.value.text,
    lessonId: props.lesson.id,
    lessonTitle: props.lesson.title,
    moduleId: props.lesson.moduleId,
    moduleTitle: props.lesson.moduleTitle,
    text: draft.value.trim(),
    idempotencyKey: helpIdempotencyKey,
    onSuccess: () => {
      draft.value = '';
      clearDraft('help', props.user.uid, draftScopeKey());
      helpOpen.value = false;
      toast.value = 'Pedido registrado • Aguardando atendimento';
    },
  });
}

async function finishAndSave() {
  if (finishing.value) return;
  finishError.value = '';
  finishing.value = true;
  try {
    const updatedProgress = await completeLessonProgress({
      user: props.user,
      classId: props.classId,
      lessonId: props.lesson.id,
      bonusXp: XP_LESSON_BONUS,
      perfect: perfect.value,
      modules: props.modules,
      tickets: props.tickets,
      participationRule: props.participationRule,
      classProgress: props.classProgress,
    });
    emit('finish', updatedProgress);
  } catch (err) {
    finishError.value = err.message || 'Não foi possível salvar a conclusão. Tente novamente.';
  } finally {
    finishing.value = false;
  }
}
</script>

<template>
  <div v-if="finished" class="finish-wrap">
    <div class="finish">
      <img
        :src="completesModule ? mascots.formatura : perfect ? mascots.nota : mascots.coracao"
        alt="Mascote celebrando"
        class="finish-mascot"
      />
      <h1 class="finish-title">{{ completesModule ? 'Módulo concluído!' : 'Lição concluída!' }}</h1>
      <p class="finish-body">
        <template v-if="completesModule">
          Você ganhou o emblema de maestria "{{ completesModule }}".{{
            nextModuleTitle ? ` O módulo ${nextModuleTitle} foi desbloqueado.` : ''
          }}
        </template>
        <template v-else>
          {{ perfect ? 'Sem nenhum erro. Mandou muito bem!' : 'Cada erro é uma pista. Continue assim!' }}
        </template>
      </p>
      <div class="result-row">
        <LessonResultCard icon="flash" :color="colors.goldDark" label="XP ganho" :value="`+${totalXp}`" />
        <LessonResultCard
          icon="checkmark-circle"
          :color="colors.green"
          label="De primeira"
          :value="`${stats.firstTry}/${total}`"
        />
        <LessonResultCard
          icon="flame"
          :color="colors.accent"
          label="Ofensiva"
          :value="`${streakAfter} ${streakAfter === 1 ? 'dia' : 'dias'}`"
        />
      </div>
      <p v-if="finishError" class="submit-error">{{ finishError }}</p>
      <AppButton
        :label="finishing ? 'Salvando...' : 'Continuar'"
        variant="success"
        :disabled="finishing"
        @click="finishAndSave"
      />
    </div>
  </div>

  <div v-else-if="q" class="screen">
    <header class="top-bar">
      <div class="top">
        <button type="button" aria-label="Sair da lição" class="icon-btn" @click="confirmExit = true">
          <AppIcon name="close" :size="30" :color="colors.muted" />
        </button>
        <ProgressBar :value="progress" :height="16" />
        <button type="button" aria-label="Pedir ajuda" class="icon-btn" @click="helpOpen = true">
          <AppIcon name="help-buoy" :size="28" :color="colors.primary" />
        </button>
      </div>
    </header>

    <div class="scroll-area">
      <div class="content">
        <div class="eyebrow">{{ (lesson.moduleTitle || '').toUpperCase() }} • {{ lesson.title }}</div>
        <h2 class="question">{{ q.text }}</h2>

        <div class="question-body" :class="{ 'has-graph': !!q.graph }">
          <FunctionGraph v-if="q.graph" v-bind="q.graph" class="graph-col" />

          <div v-if="isNumeric" class="numeric-box">
            <label class="numeric-label" for="numeric-answer-input">Sua resposta</label>
            <input
              id="numeric-answer-input"
              v-model="numericAnswer"
              type="text"
              :disabled="status !== 'answering'"
              placeholder="Digite o valor (ex.: 4 ou 1/2)"
              class="numeric-input"
              @keyup.enter="check"
            />
          </div>

          <div v-else class="options" :class="{ 'no-graph': !q.graph }" role="radiogroup">
            <button
              v-for="(opt, i) in q.options"
              :key="i"
              type="button"
              role="radio"
              :aria-checked="selected === i"
              :disabled="status !== 'answering'"
              class="option"
              :class="{
                'is-selected': selected === i,
                'is-correct': status === 'correct' && i === (q.answerIndex ?? q.answer),
                'is-wrong': status === 'wrong' && selected === i,
              }"
              @click="selected = i"
            >
              <span class="letter" :class="{ 'is-selected': selected === i }">
                <span class="letter-text">{{ String.fromCharCode(65 + i) }}</span>
              </span>
              <span class="option-text">{{ opt }}</span>
            </button>
          </div>
        </div>

        <div v-if="submitError" class="error-banner" role="alert">
          <AppIcon name="alert-circle" :size="18" :color="colors.error" />
          <span>{{ submitError }}</span>
        </div>

        <div v-if="toast" class="toast">
          <AppIcon name="time-outline" :size="18" :color="colors.primary" />
          <span class="toast-text">{{ toast }}</span>
        </div>
      </div>
    </div>

    <footer
      class="footer"
      :class="{
        'is-correct': status === 'correct',
        'is-wrong': status === 'wrong',
      }"
    >
      <div class="footer-inner">
        <div v-if="status === 'correct'" class="feedback">
          <img :src="mascots.joinha" alt="Mascote feliz" class="feedback-img" />
          <div class="feedback-copy">
            <div class="feedback-title" :style="{ color: colors.greenDark }">Muito bem!</div>
            <div class="feedback-body">+{{ lastAwardedXp || (wrongHere === 0 ? XP_FIRST_TRY : XP_RETRY) }} XP</div>
          </div>
        </div>

        <div v-if="status === 'wrong'" class="feedback">
          <img :src="mascots.confuso" alt="Mascote confuso" class="feedback-img" />
          <div class="feedback-copy">
            <div class="feedback-title" :style="{ color: colors.errorDark }">Quase lá! Uma dica:</div>
            <div class="feedback-body">{{ q.hint }}</div>
          </div>
        </div>

        <div class="footer-action">
          <AppButton
            v-if="status === 'answering'"
            :label="submitting ? 'Enviando...' : submitError ? 'Reenviar resposta' : 'Verificar'"
            :disabled="!hasAnswer || submitting"
            @click="check"
          />
          <AppButton v-if="status === 'correct'" label="Continuar" variant="success" @click="next" />
          <AppButton v-if="status === 'wrong'" label="Tentar de novo" variant="danger" @click="retry" />
        </div>
      </div>
    </footer>

    <LessonHelpModal
      :open="helpOpen"
      :tickets="myTickets"
      :draft="draft"
      :submitting="helpSubmitting"
      :error="helpError"
      @update:draft="draft = $event"
      @close="helpOpen = false"
      @send="sendHelp"
    />

    <LessonExitModal :open="confirmExit" @cancel="confirmExit = false" @confirm="emit('exit')" />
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
  flex-shrink: 0;
}

.top {
  max-width: 840px;
  margin: 0 auto;
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 14px 16px;
}

.icon-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 4px;
}

.scroll-area {
  flex: 1;
  overflow-y: auto;
}

.content {
  max-width: 840px;
  margin: 0 auto;
  padding: 8px 20px 30px;
}

.eyebrow {
  font-size: 12px;
  font-weight: 800;
  letter-spacing: 1px;
  color: var(--muted);
}

.question {
  font-size: 22px;
  font-weight: 900;
  color: var(--text);
  margin: 8px 0 0;
  line-height: 30px;
}

.question-body {
  display: flex;
  flex-direction: column;
}

.numeric-box {
  margin-top: 20px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.numeric-label {
  font-size: 14px;
  font-weight: 800;
  color: var(--text);
}

.numeric-input {
  border: 2px solid var(--border);
  background: var(--card);
  border-radius: 16px;
  padding: 16px;
  font-size: 18px;
  font-weight: 700;
  color: var(--text);
  outline: none;
}

.numeric-input:focus {
  border-color: var(--primary);
}

.options {
  display: grid;
  grid-template-columns: 1fr;
  gap: 10px;
}

.options.no-graph {
  margin-top: 20px;
}

.option {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 14px;
  border-radius: 16px;
  border: 2px solid var(--border);
  border-bottom-width: 4px;
  background: var(--card);
  text-align: left;
  transition: border-color 0.12s ease, background-color 0.12s ease;
}

.option:not(:disabled):hover {
  border-color: var(--primary);
}

.option.is-selected {
  border-color: var(--primary);
  background: var(--primary-light);
}

.option.is-correct {
  border-color: var(--green);
  background: var(--green-light);
}

.option.is-wrong {
  border-color: var(--error);
  background: var(--error-light);
}

.letter {
  width: 32px;
  height: 32px;
  border-radius: 8px;
  border: 2px solid var(--border);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.letter.is-selected {
  border-color: var(--primary);
}

.letter-text {
  font-weight: 800;
  color: var(--muted);
}

.option-text {
  font-size: 17px;
  font-weight: 700;
  color: var(--text);
  flex: 1;
}

.error-banner {
  display: flex;
  align-items: center;
  gap: 8px;
  background: var(--error-light);
  border: 1px solid var(--error);
  color: var(--error-dark);
  padding: 12px;
  border-radius: 12px;
  margin-top: 14px;
  font-size: 14px;
  font-weight: 700;
}

.submit-error {
  color: var(--error);
  font-size: 14px;
  font-weight: 700;
  margin: 0 0 8px;
}

.toast {
  display: flex;
  align-items: center;
  gap: 8px;
  background: var(--green-light);
  padding: 12px;
  border-radius: 12px;
  margin-top: 14px;
}

.toast-text {
  color: var(--primary);
  font-weight: 700;
  flex: 1;
  font-size: 14px;
}

.footer {
  border-top: 2px solid var(--border);
  flex-shrink: 0;
  background: var(--bg);
}

.footer.is-correct {
  background: var(--green-light);
}

.footer.is-wrong {
  background: var(--error-light);
}

.footer-inner {
  max-width: 840px;
  margin: 0 auto;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.feedback {
  display: flex;
  align-items: center;
  gap: 12px;
}

.feedback-img {
  width: 64px;
  height: 64px;
  object-fit: contain;
  flex-shrink: 0;
}

.feedback-copy {
  flex: 1;
}

.feedback-title {
  font-size: 18px;
  font-weight: 900;
}

.feedback-body {
  color: var(--text);
  margin-top: 2px;
  line-height: 20px;
  font-size: 14px;
}

.footer-action {
  width: 100%;
}

.finish-wrap {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  overflow-y: auto;
}

.finish {
  width: 100%;
  max-width: 520px;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
}

.finish-mascot {
  width: 200px;
  height: 200px;
  object-fit: contain;
}

.finish-title {
  font-size: 28px;
  font-weight: 900;
  color: var(--gold-dark);
  margin: 16px 0 0;
}

.finish-body {
  color: var(--body);
  font-size: 16px;
  line-height: 23px;
  margin: 12px 0;
}

.result-row {
  display: flex;
  gap: 10px;
  margin: 20px 0;
  width: 100%;
}

@media (min-width: 640px) {
  .top {
    padding: 20px 28px 12px;
  }

  .content {
    padding: 16px 28px 36px;
  }

  .question {
    font-size: 26px;
    line-height: 34px;
  }

  .options.no-graph {
    grid-template-columns: repeat(2, 1fr);
    gap: 14px;
    margin-top: 28px;
  }

  .question-body.has-graph {
    flex-direction: row;
    align-items: center;
    gap: 28px;
    margin-top: 20px;
  }

  .question-body.has-graph .options,
  .question-body.has-graph .numeric-box {
    flex: 1;
  }

  .footer-inner {
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
    padding: 18px 28px;
    gap: 20px;
  }

  .feedback {
    flex: 1;
  }

  .footer-action {
    width: 240px;
    margin-left: auto;
  }
}
</style>
