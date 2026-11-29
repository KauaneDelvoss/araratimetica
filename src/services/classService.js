import {
  arrayUnion,
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, requireFirebase } from '../config/firebase';
import { isInstitutionalEmail } from './authService';
import {
  calculateParticipationScore,
  DEFAULT_PARTICIPATION_RULE,
  getBadges,
} from './gamificationService';

export function assertProfessor(user) {
  if (!user || user.role !== 'professor') {
    throw new Error('Acesso negado: apenas usuários com perfil Professor podem executar esta ação.');
  }
}

export function assertStaffForClass(user, classDoc) {
  if (!user || !classDoc) {
    throw new Error('Turma ou usuário inválido.');
  }
  const emailLower = String(user.email || '').toLowerCase();
  const isProf = user.role === 'professor' && classDoc.professorId === user.uid;
  const isMon =
    user.role === 'monitor' &&
    ((classDoc.monitorIds || []).includes(user.uid) || (classDoc.monitorEmails || []).includes(emailLower));

  if (!isProf && !isMon) {
    throw new Error('Acesso negado: você não tem vínculo autorizado com esta turma.');
  }
}

function normalizeEmailList(list = []) {
  const unique = new Set();
  for (const raw of list) {
    const email = String(raw || '').trim().toLowerCase();
    if (!email) continue;
    if (!isInstitutionalEmail(email)) {
      throw new Error(`E-mail inválido (${email}). Use apenas contas @edu.udesc.br.`);
    }
    unique.add(email);
  }
  return Array.from(unique);
}

export async function createClass({ professor, name, term, participationRule }) {
  requireFirebase();
  assertProfessor(professor);

  const cleanName = String(name || '').trim();
  const cleanTerm = String(term || '').trim() || '2026/2';
  if (!cleanName) throw new Error('Informe o nome da turma.');

  const classRef = doc(collection(db, 'classes'));
  const payload = {
    id: classRef.id,
    name: cleanName,
    term: cleanTerm,
    professorId: professor.uid,
    professorEmail: String(professor.email).toLowerCase(),
    studentEmails: [],
    studentIds: [],
    monitorEmails: [],
    monitorIds: [],
    releasedModuleIds: [],
    releasedLessonIds: [],
    participationRule: {
      ...DEFAULT_PARTICIPATION_RULE,
      ...(participationRule || {}),
    },
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  await setDoc(classRef, payload);
  return payload;
}

export async function bindParticipants({ professor, classId, studentEmails = [], monitorEmails = [] }) {
  requireFirebase();
  assertProfessor(professor);

  const classRef = doc(db, 'classes', classId);
  const snap = await getDoc(classRef);
  if (!snap.exists()) throw new Error('Turma não encontrada.');
  if (snap.data().professorId !== professor.uid) {
    throw new Error('Apenas o professor responsável pela turma pode vincular participantes.');
  }

  const cleanStudents = normalizeEmailList(studentEmails);
  const cleanMonitors = normalizeEmailList(monitorEmails);

  const batch = writeBatch(db);
  batch.update(classRef, {
    studentEmails: cleanStudents,
    monitorEmails: cleanMonitors,
    updatedAt: serverTimestamp(),
  });

  // Registra concessão explícita de Monitor para os e-mails vinculados (RN03).
  for (const email of cleanMonitors) {
    batch.set(
      doc(db, 'roleGrants', email),
      {
        email,
        role: 'monitor',
        grantedBy: professor.uid,
        classId,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  }

  await batch.commit();
  return { ...snap.data(), studentEmails: cleanStudents, monitorEmails: cleanMonitors };
}

export async function updateClassParticipationRule({ professor, classId, rule }) {
  requireFirebase();
  assertProfessor(professor);

  const classRef = doc(db, 'classes', classId);
  const snap = await getDoc(classRef);
  if (!snap.exists()) throw new Error('Turma não encontrada.');
  if (snap.data().professorId !== professor.uid) {
    throw new Error('Apenas o professor responsável pode alterar a regra de participação.');
  }

  const nextRule = {
    ...DEFAULT_PARTICIPATION_RULE,
    ...(rule || {}),
    maxScore: Number(rule?.maxScore ?? 10),
    masteryWeight: Number(rule?.masteryWeight ?? 0.8),
    bonusWeight: Number(rule?.bonusWeight ?? 0.2),
  };

  await updateDoc(classRef, {
    participationRule: nextRule,
    updatedAt: serverTimestamp(),
  });

  return nextRule;
}

export async function listAuthorizedClasses(user) {
  requireFirebase();
  if (!user) return [];

  const emailLower = String(user.email || '').trim().toLowerCase();
  const queries = [];

  if (user.role === 'professor') {
    queries.push(query(collection(db, 'classes'), where('professorId', '==', user.uid)));
  }
  queries.push(query(collection(db, 'classes'), where('studentIds', 'array-contains', user.uid)));
  queries.push(query(collection(db, 'classes'), where('monitorIds', 'array-contains', user.uid)));
  if (emailLower) {
    queries.push(query(collection(db, 'classes'), where('studentEmails', 'array-contains', emailLower)));
    queries.push(query(collection(db, 'classes'), where('monitorEmails', 'array-contains', emailLower)));
  }

  const byId = new Map();
  for (const q of queries) {
    try {
      const snap = await getDocs(q);
      for (const d of snap.docs) {
        byId.set(d.id, { id: d.id, ...d.data() });
      }
    } catch {
      // Query ignorada se o usuário não tiver vínculo correspondente.
    }
  }

  // Vincula uid automaticamente se o e-mail já foi pré-autorizado pelo professor.
  const classes = Array.from(byId.values());
  for (const cls of classes) {
    const needsStudentLink = (cls.studentEmails || []).includes(emailLower) && !(cls.studentIds || []).includes(user.uid);
    const needsMonitorLink = (cls.monitorEmails || []).includes(emailLower) && !(cls.monitorIds || []).includes(user.uid);
    if (needsStudentLink || needsMonitorLink) {
      const patch = { updatedAt: serverTimestamp() };
      if (needsStudentLink) patch.studentIds = arrayUnion(user.uid);
      if (needsMonitorLink) patch.monitorIds = arrayUnion(user.uid);
      try {
        await updateDoc(doc(db, 'classes', cls.id), patch);
        if (needsStudentLink) cls.studentIds = [...(cls.studentIds || []), user.uid];
        if (needsMonitorLink) cls.monitorIds = [...(cls.monitorIds || []), user.uid];
      } catch {
        // Segue mesmo se atualização otimista falhar offline.
      }
    }
  }

  return classes.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
}

export async function setActiveClass(uid, classId) {
  requireFirebase();
  await updateDoc(doc(db, 'users', uid), {
    activeClassId: classId || null,
    updatedAt: serverTimestamp(),
  });
}

export async function getClassAnalytics({ viewer, classDoc, modules = [], exercises = [] }) {
  requireFirebase();
  assertStaffForClass(viewer, classDoc);

  const [progressSnap, attemptsSnap, ticketsSnap] = await Promise.all([
    getDocs(query(collection(db, 'classProgress'), where('classId', '==', classDoc.id))),
    getDocs(query(collection(db, 'attempts'), where('classId', '==', classDoc.id))),
    getDocs(query(collection(db, 'helpTickets'), where('classId', '==', classDoc.id))),
  ]);

  const progressDocs = progressSnap.docs.map((d) => d.data());
  const attempts = attemptsSnap.docs.map((d) => d.data());
  const tickets = ticketsSnap.docs.map((d) => d.data());

  const totalLessons = modules.reduce((acc, m) => acc + (m.lessons?.length || 0), 0);
  const exerciseMap = new Map(exercises.map((ex) => [ex.id, ex]));

  const students = progressDocs
    .filter((p) => p.role !== 'professor')
    .map((p) => {
      const completedCount = Object.keys(p.completedLessons || {}).length;
      const studentTickets = tickets.filter((t) => t.studentId === p.uid);
      const badges = getBadges(
        {
          completed: p.completedLessons || {},
          xp: p.xp || 0,
          perfectCount: p.perfectCount || 0,
        },
        studentTickets,
        modules
      );
      const participation = calculateParticipationScore({
        badges,
        modulesCount: modules.length,
        rule: classDoc.participationRule,
      });

      return {
        uid: p.uid,
        name: p.name || p.email,
        email: p.email,
        xp: Number(p.xp || 0),
        streak: Number(p.streak || 0),
        completedCount,
        totalLessons,
        completionPct: totalLessons > 0 ? Math.round((completedCount / totalLessons) * 100) : 0,
        participation,
      };
    })
    .sort((a, b) => b.xp - a.xp);

  // Calcula itens de maior dificuldade a partir das tentativas registradas.
  const itemStats = new Map();
  for (const a of attempts) {
    const key = a.exerciseId;
    if (!key) continue;
    const prev = itemStats.get(key) || {
      exerciseId: key,
      text: exerciseMap.get(key)?.text || a.exerciseText || key,
      attempts: 0,
      wrongCount: 0,
    };
    prev.attempts += 1;
    if (!a.correct) prev.wrongCount += 1;
    itemStats.set(key, prev);
  }

  const difficultItems = Array.from(itemStats.values())
    .map((it) => ({
      ...it,
      errorRate: it.attempts > 0 ? Math.round((it.wrongCount / it.attempts) * 100) : 0,
    }))
    .sort((a, b) => b.errorRate - a.errorRate || b.wrongCount - a.wrongCount)
    .slice(0, 6);

  const avgXp = students.length ? Math.round(students.reduce((s, st) => s + st.xp, 0) / students.length) : 0;
  const avgCompletion = students.length
    ? Math.round(students.reduce((s, st) => s + st.completionPct, 0) / students.length)
    : 0;
  const openTickets = tickets.filter((t) => t.status === 'Aguardando atendimento').length;

  return {
    students,
    difficultItems,
    summary: {
      enrolledCount: (classDoc.studentEmails || []).length,
      activeStudents: students.length,
      totalAttempts: attempts.length,
      avgXp,
      avgCompletion,
      openTickets,
    },
  };
}
