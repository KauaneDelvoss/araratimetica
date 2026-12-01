import { isModuleDone } from '../data';

export const DEFAULT_PARTICIPATION_RULE = {
  mode: 'mastery_weighted', // 'mastery_weighted' | 'mastery_only'
  maxScore: 10,
  masteryWeight: 0.8,
  bonusWeight: 0.2,
};

export function getLocalDateKey(date = new Date()) {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Sao_Paulo',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(date);
    const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
    return `${map.year}-${map.month}-${map.day}`;
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

export function addDaysToDateKey(dateKey, deltaDays) {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
}

// CT-12: 0 -> 1 no primeiro dia válido, mantém 1 no mesmo dia, +1 no dia consecutivo.
export function computeStreakUpdate(profile = {}, todayKey = getLocalDateKey()) {
  const currentStreak = Number(profile.streak || 0);
  const lastDate = profile.lastPracticeDate || null;

  if (!lastDate) {
    return { streak: 1, lastPracticeDate: todayKey, practicedToday: true };
  }
  if (lastDate === todayKey) {
    return { streak: Math.max(1, currentStreak), lastPracticeDate: todayKey, practicedToday: true };
  }
  const yesterdayKey = addDaysToDateKey(todayKey, -1);
  if (lastDate === yesterdayKey) {
    return { streak: currentStreak + 1, lastPracticeDate: todayKey, practicedToday: true };
  }
  return { streak: 1, lastPracticeDate: todayKey, practicedToday: true };
}

export function normalizeDailyStats(profile = {}, todayKey = getLocalDateKey()) {
  const sameDay = profile.dailyDate === todayKey;
  return {
    dailyDate: todayKey,
    xpToday: sameDay ? Number(profile.xpToday || 0) : 0,
    lessonsToday: sameDay ? Number(profile.lessonsToday || 0) : 0,
    exercisesToday: sameDay ? Number(profile.exercisesToday || 0) : 0,
    firstTryToday: sameDay ? Number(profile.firstTryToday || 0) : 0,
    practicedToday: profile.lastPracticeDate === todayKey,
  };
}

// Progresso exibido para a turma ativa: lições, XP, lições perfeitas, ofensiva e
// missões diárias vêm do classProgress da turma.
export function buildClassProgressState(profile = {}, classProgress = null, todayKey = getLocalDateKey()) {
  const lastPracticeDate = classProgress?.lastPracticeDate || null;
  return buildProgressState(
    {
      ...profile,
      completedLessons: classProgress?.completedLessons || {},
      xp: Number(classProgress?.xp || 0),
      perfectCount: Number(classProgress?.perfectCount || 0),
      streak: effectiveStreak(classProgress?.streak, lastPracticeDate, todayKey),
      lastPracticeDate,
      // Missões diárias da turma (zeram sozinhas quando dailyDate não é hoje).
      dailyDate: classProgress?.dailyDate || null,
      xpToday: classProgress?.xpToday || 0,
      lessonsToday: classProgress?.lessonsToday || 0,
      exercisesToday: classProgress?.exercisesToday || 0,
      firstTryToday: classProgress?.firstTryToday || 0,
    },
    todayKey
  );
}

// Ofensiva vale enquanto a última prática foi hoje ou ontem; depois disso é 0.
// Registros sem lastPracticeDate (gravados antes da ofensiva por turma) contam como 0.
export function effectiveStreak(streak, lastPracticeDate, todayKey = getLocalDateKey()) {
  if (!lastPracticeDate) return 0;
  if (lastPracticeDate === todayKey || lastPracticeDate === addDaysToDateKey(todayKey, -1)) {
    return Number(streak || 0);
  }
  return 0;
}

export function buildProgressState(profile = {}, todayKey = getLocalDateKey()) {
  const daily = normalizeDailyStats(profile, todayKey);
  return {
    completed: profile.completedLessons || {},
    xp: Number(profile.xp || 0),
    perfectCount: Number(profile.perfectCount || 0),
    streak: Number(profile.streak || 0),
    lastPracticeDate: profile.lastPracticeDate || null,
    ...daily,
  };
}

// RF08 – Emblemas de maestria (por módulo) e metas de engajamento.
export function getBadges(progress, tickets = [], moduleList = []) {
  const completed = progress.completed || {};
  // Só contam lições da turma em questão (moduleList), mesmo que o mapa traga outras.
  const classLessonIds = new Set(moduleList.flatMap((m) => (m.lessons || []).map((l) => l.id)));
  const completedInClass = Object.keys(completed).filter((id) => completed[id] && classLessonIds.has(id));
  return [
    ...moduleList.map((m) => ({
      id: `b_${m.id}`,
      title: m.badge?.title || `Mestre de ${m.title}`,
      description: `Conclua o módulo ${m.title}`,
      icon: m.badge?.icon || 'trophy',
      color: m.color || '#22A447',
      mastery: true,
      earned: isModuleDone(m, completed),
    })),
    {
      id: 'first',
      title: 'Primeiro passo',
      description: 'Conclua sua primeira lição',
      icon: 'footsteps',
      color: '#E53935',
      mastery: false,
      earned: completedInClass.length > 0,
    },
    {
      id: 'perfect',
      title: 'Sem tropeços',
      description: 'Conclua uma lição sem errar',
      icon: 'checkmark-done',
      color: '#1E6FD9',
      mastery: false,
      earned: Number(progress.perfectCount || 0) > 0,
    },
    {
      id: 'xp100',
      title: '100 XP',
      description: 'Acumule 100 XP',
      icon: 'flash',
      color: '#FFB800',
      mastery: false,
      earned: Number(progress.xp || 0) >= 100,
    },
    {
      id: 'help',
      title: 'Coragem de perguntar',
      description: 'Envie seu primeiro pedido de ajuda',
      icon: 'chatbubbles',
      color: '#7C4DFF',
      mastery: false,
      earned: tickets.length > 0,
    },
  ];
}

// RF09 / CT-12 – Missões diárias.
export function getDailyQuests(progress) {
  return [
    { id: 'd0', title: 'Conclua 1 exercício válido', icon: 'checkmark-circle', value: progress.exercisesToday || 0, goal: 1 },
    { id: 'd1', title: 'Conclua 1 lição', icon: 'book', value: progress.lessonsToday || 0, goal: 1 },
    { id: 'd2', title: 'Ganhe 50 XP', icon: 'flash', value: progress.xpToday || 0, goal: 50 },
    { id: 'd3', title: 'Acerte 5 questões de primeira', icon: 'checkmark-done', value: progress.firstTryToday || 0, goal: 5 },
  ];
}

// RF10 / CT-11 – Cálculo determinístico da nota de participação a partir dos emblemas.
export function calculateParticipationScore({ badges = [], modulesCount = 0, rule = DEFAULT_PARTICIPATION_RULE }) {
  const cfg = { ...DEFAULT_PARTICIPATION_RULE, ...(rule || {}) };
  const maxScore = Number(cfg.maxScore || 10);

  const masteryBadges = badges.filter((b) => b.mastery);
  const goalBadges = badges.filter((b) => !b.mastery);

  const masteryTotal = Math.max(1, modulesCount || masteryBadges.length || 1);
  const masteryEarned = masteryBadges.filter((b) => b.earned).length;
  const goalTotal = Math.max(1, goalBadges.length || 1);
  const goalEarned = goalBadges.filter((b) => b.earned).length;

  let ratio = 0;
  if (cfg.mode === 'mastery_only') {
    ratio = masteryEarned / masteryTotal;
  } else {
    const mw = Number(cfg.masteryWeight ?? 0.8);
    const bw = Number(cfg.bonusWeight ?? 0.2);
    const weightSum = mw + bw || 1;
    ratio = ((masteryEarned / masteryTotal) * mw + (goalEarned / goalTotal) * bw) / weightSum;
  }

  const score = Math.round(Math.min(1, Math.max(0, ratio)) * maxScore * 10) / 10;
  return {
    score,
    maxScore,
    masteryEarned,
    masteryTotal: modulesCount || masteryBadges.length,
    goalEarned,
    goalTotal: goalBadges.length,
    label: `${score.toFixed(1).replace('.', ',')}/${maxScore}`,
  };
}
