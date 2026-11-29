import { doc, runTransaction, serverTimestamp } from 'firebase/firestore';
import { db, requireFirebase } from '../config/firebase';
import { XP_FIRST_TRY, XP_RETRY } from '../data';
import { gradeExerciseAnswer } from './curriculumService';
import {
  calculateParticipationScore,
  computeStreakUpdate,
  getBadges,
  getLocalDateKey,
  normalizeDailyStats,
} from './gamificationService';

export function isNetworkFailure(err) {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return true;
  const code = err?.code || '';
  const msg = String(err?.message || '').toLowerCase();
  return (
    code === 'unavailable' ||
    code === 'deadline-exceeded' ||
    msg.includes('network') ||
    msg.includes('offline') ||
    msg.includes('failed to fetch')
  );
}

export function assertOnline() {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    const err = new Error('Sem conexão com a internet. Sua resposta foi preservada para reenvio.');
    err.isNetworkError = true;
    throw err;
  }
}

function withWriteTimeout(promise, ms = 8000) {
  return Promise.race([
    promise,
    new Promise((_, reject) =>
      setTimeout(() => {
        const err = new Error('Tempo limite ao enviar resposta. Verifique sua conexão e tente novamente.');
        err.isNetworkError = true;
        reject(err);
      }, ms)
    ),
  ]);
}

// CT-08 + CT-12: grava tentativa idempotente por idempotencyKey e atualiza XP/ofensiva/missões no mesmo dia ou consecutivo.
export async function recordExerciseAttempt({
  user,
  classId,
  moduleId,
  lessonId,
  exercise,
  rawAnswer,
  wrongHere = 0,
  idempotencyKey,
}) {
  requireFirebase();
  assertOnline();

  const cleanKey = String(idempotencyKey || '').trim();
  if (!cleanKey) {
    throw new Error('Chave de idempotência ausente para o envio da tentativa.');
  }

  const normalizedClassId = classId ? String(classId).trim() : null;
  const correct = gradeExerciseAnswer(exercise, rawAnswer);
  const firstTry = correct && wrongHere === 0;
  const xpAwarded = correct ? (firstTry ? XP_FIRST_TRY : XP_RETRY) : 0;
  const todayKey = getLocalDateKey();

  try {
    const result = await withWriteTimeout(
      runTransaction(db, async (tx) => {
        const attemptRef = doc(db, 'attempts', cleanKey);
        const userRef = doc(db, 'users', user.uid);
        const userSnap = await tx.get(userRef);
        const userData = userSnap.exists() ? userSnap.data() : {};
        const daily = normalizeDailyStats(userData, todayKey);

        let nextStreak = Number(userData.streak || 0);
        let nextLastPracticeDate = userData.lastPracticeDate || null;
        let practicedToday = daily.practicedToday;

        if (correct) {
          const streakInfo = computeStreakUpdate(userData, todayKey);
          nextStreak = streakInfo.streak;
          nextLastPracticeDate = streakInfo.lastPracticeDate;
          practicedToday = streakInfo.practicedToday;
        }

        const nextXp = Number(userData.xp || 0) + xpAwarded;
        const nextDaily = {
          dailyDate: todayKey,
          xpToday: daily.xpToday + xpAwarded,
          lessonsToday: daily.lessonsToday,
          exercisesToday: daily.exercisesToday + (correct ? 1 : 0),
          firstTryToday: daily.firstTryToday + (firstTry ? 1 : 0),
        };

        tx.set(attemptRef, {
          idempotencyKey: cleanKey,
          uid: user.uid,
          classId: normalizedClassId,
          moduleId: moduleId || null,
          lessonId: lessonId || null,
          exerciseId: exercise.id,
          exerciseText: exercise.text,
          answer: rawAnswer,
          correct,
          firstTry,
          xpAwarded,
          createdAt: serverTimestamp(),
        });

        const userUpdates = {
          xp: nextXp,
          streak: nextStreak,
          lastPracticeDate: nextLastPracticeDate,
          ...nextDaily,
          updatedAt: serverTimestamp(),
        };

        tx.set(userRef, userUpdates, { merge: true });

        if (normalizedClassId) {
          const classProgressRef = doc(db, 'classProgress', `${normalizedClassId}_${user.uid}`);
          tx.set(
            classProgressRef,
            {
              classId: normalizedClassId,
              uid: user.uid,
              name: user.name,
              email: user.email,
              role: user.role || 'aluno',
              xp: nextXp,
              streak: nextStreak,
              completedLessons: userData.completedLessons || {},
              perfectCount: Number(userData.perfectCount || 0),
              updatedAt: serverTimestamp(),
            },
            { merge: true }
          );
        }

        return {
          duplicate: false,
          correct,
          firstTry,
          xpAwarded,
          progress: {
            completed: userData.completedLessons || {},
            xp: nextXp,
            perfectCount: Number(userData.perfectCount || 0),
            streak: nextStreak,
            lastPracticeDate: nextLastPracticeDate,
            practicedToday,
            ...nextDaily,
          },
        };
      })
    );

    return result;
  } catch (err) {
    if (isNetworkFailure(err)) {
      const netErr = new Error('Falha de conexão ao registrar tentativa. Sua resposta foi preservada.');
      netErr.isNetworkError = true;
      throw netErr;
    }
    throw err;
  }
}

export async function completeLessonProgress({
  user,
  classId,
  lessonId,
  bonusXp = 10,
  perfect = false,
  modules = [],
  tickets = [],
  participationRule = null,
}) {
  requireFirebase();
  assertOnline();

  const normalizedClassId = classId ? String(classId).trim() : null;
  const todayKey = getLocalDateKey();

  try {
    return await withWriteTimeout(
      runTransaction(db, async (tx) => {
        const userRef = doc(db, 'users', user.uid);
        const userSnap = await tx.get(userRef);
        const userData = userSnap.exists() ? userSnap.data() : {};
        const daily = normalizeDailyStats(userData, todayKey);
        const streakInfo = computeStreakUpdate(userData, todayKey);

        const prevCompleted = userData.completedLessons || {};
        const nextCompleted = { ...prevCompleted, [lessonId]: true };
        const nextXp = Number(userData.xp || 0) + bonusXp;
        const nextPerfect = Number(userData.perfectCount || 0) + (perfect ? 1 : 0);

        const nextProgress = {
          completed: nextCompleted,
          xp: nextXp,
          perfectCount: nextPerfect,
          streak: streakInfo.streak,
          lastPracticeDate: streakInfo.lastPracticeDate,
          practicedToday: streakInfo.practicedToday,
          dailyDate: todayKey,
          xpToday: daily.xpToday + bonusXp,
          lessonsToday: daily.lessonsToday + 1,
          exercisesToday: daily.exercisesToday,
          firstTryToday: daily.firstTryToday,
        };

        const badges = getBadges(nextProgress, tickets, modules);
        const earnedBadgeIds = badges.filter((b) => b.earned).map((b) => b.id);
        const participation = calculateParticipationScore({
          badges,
          modulesCount: modules.length,
          rule: participationRule,
        });

        tx.set(
          userRef,
          {
            completedLessons: nextCompleted,
            xp: nextXp,
            perfectCount: nextPerfect,
            streak: streakInfo.streak,
            lastPracticeDate: streakInfo.lastPracticeDate,
            dailyDate: todayKey,
            xpToday: nextProgress.xpToday,
            lessonsToday: nextProgress.lessonsToday,
            earnedBadges: earnedBadgeIds,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );

        if (normalizedClassId) {
          tx.set(
            doc(db, 'classProgress', `${normalizedClassId}_${user.uid}`),
            {
              classId: normalizedClassId,
              uid: user.uid,
              name: user.name,
              email: user.email,
              role: user.role || 'aluno',
              xp: nextXp,
              streak: streakInfo.streak,
              completedLessons: nextCompleted,
              perfectCount: nextPerfect,
              earnedBadges: earnedBadgeIds,
              participationScore: participation.score,
              updatedAt: serverTimestamp(),
            },
            { merge: true }
          );
        }

        return nextProgress;
      })
    );
  } catch (err) {
    if (isNetworkFailure(err)) {
      const netErr = new Error('Sem conexão ao salvar conclusão da lição. Tente novamente.');
      netErr.isNetworkError = true;
      throw netErr;
    }
    throw err;
  }
}