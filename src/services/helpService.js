import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, requireFirebase } from '../config/firebase';
import { assertOnline, isNetworkFailure } from './attemptService';
import { assertStaffForClass } from './classService';

function toMillis(ts) {
  if (!ts) return 0;
  if (typeof ts.toMillis === 'function') return ts.toMillis();
  if (typeof ts.seconds === 'number') return ts.seconds * 1000;
  return Number(ts) || 0;
}

export async function createHelpTicket({
  student,
  classId,
  moduleId,
  moduleTitle,
  lessonId,
  lessonTitle,
  exerciseId,
  exerciseText,
  questionText,
  idempotencyKey,
}) {
  requireFirebase();
  assertOnline();

  const cleanText = String(questionText || '').trim();
  if (!cleanText) throw new Error('Descreva sua dúvida antes de enviar.');

  const normalizedClassId = classId ? String(classId).trim() : null;
  const baseKey = idempotencyKey ? String(idempotencyKey).trim() : '';
  const ticketId = baseKey
    ? `${student.uid}_${baseKey}`
    : doc(collection(db, 'helpTickets')).id;

  const payload = {
    id: ticketId,
    classId: normalizedClassId,
    studentId: student.uid,
    studentName: student.name,
    studentEmail: student.email,
    moduleId: moduleId || null,
    moduleTitle: moduleTitle || '',
    lessonId: lessonId || null,
    lessonTitle: lessonTitle || '',
    exerciseId: exerciseId || null,
    exerciseText: exerciseText || '',
    questionText: cleanText,
    text: cleanText,
    status: 'Aguardando atendimento',
    guidance: null,
    answeredById: null,
    answeredByName: null,
    answeredByRole: null,
    createdAt: serverTimestamp(),
    answeredAt: null,
  };

  try {
    const ref = doc(db, 'helpTickets', ticketId);
    await setDoc(ref, payload, { merge: true });
    return { ...payload, createdAt: Date.now() };
  } catch (err) {
    if (isNetworkFailure(err)) {
      const netErr = new Error('Falha de conexão ao enviar dúvida. Seu texto foi preservado.');
      netErr.isNetworkError = true;
      throw netErr;
    }
    throw err;
  }
}

export async function listStudentTickets(studentId, classId = null) {
  requireFirebase();
  const snap = await getDocs(
    query(collection(db, 'helpTickets'), where('studentId', '==', studentId))
  );
  let items = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  if (classId) {
    items = items.filter((t) => t.classId === classId);
  }
  return items.sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
}

export async function listClassTickets({ viewer, classDoc }) {
  requireFirebase();
  assertStaffForClass(viewer, classDoc);

  const snap = await getDocs(
    query(collection(db, 'helpTickets'), where('classId', '==', classDoc.id))
  );
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) => {
      if (a.status !== b.status) {
        return a.status === 'Aguardando atendimento' ? -1 : 1;
      }
      return toMillis(b.createdAt) - toMillis(a.createdAt);
    });
}

export async function answerHelpTicket({ responder, classDoc, ticketId, guidance }) {
  requireFirebase();
  assertStaffForClass(responder, classDoc);

  const cleanGuidance = String(guidance || '').trim();
  if (!cleanGuidance) throw new Error('Escreva uma orientação para o aluno.');

  const ref = doc(db, 'helpTickets', ticketId);
  const snap = await getDoc(ref);
  if (!snap.exists()) throw new Error('Pedido de ajuda não encontrado.');
  if (snap.data().classId !== classDoc.id) {
    throw new Error('Acesso negado: pedido pertence a outra turma.');
  }

  const updates = {
    guidance: cleanGuidance,
    status: 'Respondido',
    answeredById: responder.uid,
    answeredByName: responder.name,
    answeredByRole: responder.role,
    answeredAt: serverTimestamp(),
  };

  await updateDoc(ref, updates);
  return { ...snap.data(), id: ticketId, ...updates, answeredAt: Date.now() };
}
