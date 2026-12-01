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
import { isStudentEmail } from './authService';
import {
  calculateParticipationScore,
  DEFAULT_PARTICIPATION_RULE,
  effectiveStreak,
  getBadges,
} from './gamificationService';

// Progresso do aluno numa turma (lições, XP e lições perfeitas contam só nela).
// Usa query em vez de getDoc porque as regras negam leitura de documento inexistente.
export async function getStudentClassProgress(uid, classId) {
  requireFirebase();
  if (!uid || !classId) return null;
  const snap = await getDocs(
    query(
      collection(db, 'classProgress'),
      where('uid', '==', uid),
      where('classId', '==', classId)
    )
  );
  return snap.empty ? null : snap.docs[0].data();
}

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
    // Monitores são alunos (@edu.udesc.br); contas @udesc.br já entram como professor.
    if (!isStudentEmail(email)) {
      throw new Error(`E-mail inválido (${email}). Monitores usam contas @edu.udesc.br.`);
    }
    unique.add(email);
  }
  return Array.from(unique);
}

// Código de turma (estilo Classroom). Sem 0/O, 1/I/L para evitar confusão ao digitar.
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const CODE_LENGTH = 6;

export function normalizeClassCode(raw) {
  return String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
}

function randomCode() {
  const bytes = new Uint8Array(CODE_LENGTH);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join('');
}

async function generateUniqueClassCode() {
  for (let i = 0; i < 8; i += 1) {
    const code = randomCode();
    const snap = await getDoc(doc(db, 'classCodes', code));
    if (!snap.exists()) return code;
  }
  throw new Error('Não foi possível gerar um código de turma. Tente novamente.');
}

export async function createClass({ professor, name, term, participationRule }) {
  requireFirebase();
  assertProfessor(professor);

  const cleanName = String(name || '').trim();
  const cleanTerm = String(term || '').trim() || '2026/2';
  if (!cleanName) throw new Error('Informe o nome da turma.');

  const classRef = doc(collection(db, 'classes'));
  const joinCode = await generateUniqueClassCode();
  const payload = {
    id: classRef.id,
    name: cleanName,
    term: cleanTerm,
    joinCode,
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

  const batch = writeBatch(db);
  batch.set(classRef, payload);
  batch.set(doc(db, 'classCodes', joinCode), {
    code: joinCode,
    classId: classRef.id,
    professorId: professor.uid,
    createdAt: serverTimestamp(),
  });
  await batch.commit();
  return payload;
}

// Gera um código novo (ou o primeiro, para turmas antigas). O código anterior deixa de valer.
export async function regenerateClassCode({ professor, classId }) {
  requireFirebase();
  assertProfessor(professor);

  const classRef = doc(db, 'classes', classId);
  const snap = await getDoc(classRef);
  if (!snap.exists()) throw new Error('Turma não encontrada.');
  if (snap.data().professorId !== professor.uid) {
    throw new Error('Apenas o professor responsável pode alterar o código da turma.');
  }

  const oldCode = snap.data().joinCode;
  const joinCode = await generateUniqueClassCode();
  const batch = writeBatch(db);
  batch.set(doc(db, 'classCodes', joinCode), {
    code: joinCode,
    classId,
    professorId: professor.uid,
    createdAt: serverTimestamp(),
  });
  if (oldCode) batch.delete(doc(db, 'classCodes', oldCode));
  batch.update(classRef, { joinCode, updatedAt: serverTimestamp() });
  await batch.commit();
  return joinCode;
}

export async function updateClassInfo({ professor, classId, name, term }) {
  requireFirebase();
  assertProfessor(professor);
  const cleanName = String(name || '').trim();
  if (!cleanName) throw new Error('Informe o nome da turma.');
  const classRef = doc(db, 'classes', classId);
  const snap = await getDoc(classRef);
  if (!snap.exists()) throw new Error('Turma não encontrada.');
  if (snap.data().professorId !== professor.uid) {
    throw new Error('Apenas o professor responsável pode editar a turma.');
  }
  await updateDoc(classRef, {
    name: cleanName,
    term: String(term || '').trim() || snap.data().term || '',
    updatedAt: serverTimestamp(),
  });
}

// Exclui a turma com conteúdo, progresso dos alunos, pedidos de ajuda, entradas e código.
// As tentativas (attempts) ficam guardadas como histórico; ninguém além do próprio aluno as lê.
export async function deleteClass({ professor, classId }) {
  requireFirebase();
  assertProfessor(professor);
  const classRef = doc(db, 'classes', classId);
  const snap = await getDoc(classRef);
  if (!snap.exists()) throw new Error('Turma não encontrada.');
  if (snap.data().professorId !== professor.uid) {
    throw new Error('Apenas o professor responsável pode excluir a turma.');
  }

  const byClass = (col) => getDocs(query(collection(db, col), where('classId', '==', classId)));
  const snaps = await Promise.all(
    ['exercises', 'lessons', 'modules', 'classProgress', 'helpTickets', 'classJoins'].map(byClass)
  );
  const refs = snaps.flatMap((s) => s.docs.map((d) => d.ref));

  // Filhos primeiro: as regras conferem se a turma existe para liberar a exclusão deles.
  for (let i = 0; i < refs.length; i += 450) {
    const batch = writeBatch(db);
    refs.slice(i, i + 450).forEach((r) => batch.delete(r));
    await batch.commit();
  }

  const last = writeBatch(db);
  const code = snap.data().joinCode;
  if (code) last.delete(doc(db, 'classCodes', code));
  last.delete(classRef);
  await last.commit();
}

// Aluno entra na turma digitando o código. O registro em classJoins prova para as
// regras do Firestore que o aluno conhece o código atual da turma.
export async function joinClassByCode({ user, code }) {
  requireFirebase();
  if (!user) throw new Error('Faça login para entrar em uma turma.');
  if ((user.role || 'aluno') !== 'aluno') {
    throw new Error('Apenas alunos entram em turmas pelo código.');
  }

  const cleanCode = normalizeClassCode(code);
  if (cleanCode.length !== CODE_LENGTH) {
    throw new Error(`O código da turma tem ${CODE_LENGTH} caracteres.`);
  }

  const codeSnap = await getDoc(doc(db, 'classCodes', cleanCode));
  if (!codeSnap.exists()) throw new Error('Código de turma inválido ou expirado.');
  const { classId } = codeSnap.data();
  const emailLower = String(user.email || '').trim().toLowerCase();

  const batch = writeBatch(db);
  batch.set(doc(db, 'classJoins', `${classId}_${user.uid}`), {
    uid: user.uid,
    classId,
    code: cleanCode,
    email: emailLower,
    createdAt: serverTimestamp(),
  });
  batch.update(doc(db, 'classes', classId), {
    studentIds: arrayUnion(user.uid),
    studentEmails: arrayUnion(emailLower),
    updatedAt: serverTimestamp(),
  });
  await batch.commit();
  return classId;
}

// Vincula só monitores. Alunos entram pelo código da turma (joinClassByCode),
// então a lista de alunos não é mais alterada aqui.
export async function bindParticipants({ professor, classId, monitorEmails = [] }) {
  requireFirebase();
  assertProfessor(professor);

  const classRef = doc(db, 'classes', classId);
  const snap = await getDoc(classRef);
  if (!snap.exists()) throw new Error('Turma não encontrada.');
  if (snap.data().professorId !== professor.uid) {
    throw new Error('Apenas o professor responsável pela turma pode vincular participantes.');
  }

  const cleanMonitors = normalizeEmailList(monitorEmails);

  const batch = writeBatch(db);
  batch.update(classRef, {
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
  return { ...snap.data(), monitorEmails: cleanMonitors };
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
  const classLessonIds = new Set(modules.flatMap((m) => (m.lessons || []).map((l) => l.id)));
  const exerciseMap = new Map(exercises.map((ex) => [ex.id, ex]));

  // Alunos vinculados que ainda não têm atividade na turma entram com progresso zerado.
  const activeDocs = progressDocs.filter((p) => p.role !== 'professor');
  const seenEmails = new Set(activeDocs.map((p) => String(p.email || '').toLowerCase()));
  const monitorEmails = new Set((classDoc.monitorEmails || []).map((e) => String(e).toLowerCase()));
  const inactiveDocs = (classDoc.studentEmails || [])
    .map((e) => String(e).toLowerCase())
    .filter((email) => !seenEmails.has(email) && !monitorEmails.has(email))
    .map((email) => ({ uid: `email:${email}`, email, name: email, inactive: true }));

  const students = [...activeDocs, ...inactiveDocs]
    .map((p) => {
      const completedCount = Object.keys(p.completedLessons || {}).filter(
        (id) => p.completedLessons[id] && classLessonIds.has(id)
      ).length;
      const studentTickets = p.inactive ? [] : tickets.filter((t) => t.studentId === p.uid);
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
        inactive: Boolean(p.inactive),
        name: p.name || p.email,
        email: p.email,
        xp: Number(p.xp || 0),
        streak: effectiveStreak(p.streak, p.lastPracticeDate),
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

  // Médias consideram só alunos com atividade, como antes.
  const active = students.filter((st) => !st.inactive);
  const avgXp = active.length ? Math.round(active.reduce((s, st) => s + st.xp, 0) / active.length) : 0;
  const avgCompletion = active.length
    ? Math.round(active.reduce((s, st) => s + st.completionPct, 0) / active.length)
    : 0;
  const openTickets = tickets.filter((t) => t.status === 'Aguardando atendimento').length;

  return {
    students,
    difficultItems,
    summary: {
      enrolledCount: (classDoc.studentEmails || []).length,
      activeStudents: active.length,
      totalAttempts: attempts.length,
      avgXp,
      avgCompletion,
      openTickets,
    },
  };
}
