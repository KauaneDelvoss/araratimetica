import {
  collection,
  deleteDoc,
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
import { seedModules } from '../data';
import { assertProfessor } from './classService';
import { serializeGraph } from '../utils/mathGraph';

function normalizeNumericAnswer(value) {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '')
    .replace(/,/g, '.')
    .replace(/−/g, '-')
    .replace(/±/g, '+-');
}

export function gradeExerciseAnswer(exercise, rawAnswer) {
  if (!exercise) return false;
  if (exercise.type === 'numeric') {
    const submitted = normalizeNumericAnswer(rawAnswer);
    if (!submitted) return false;
    const accepted = (exercise.acceptedAnswers || []).map(normalizeNumericAnswer);
    return accepted.includes(submitted);
  }
  const expectedIndex = exercise.answerIndex ?? exercise.answer;
  return Number(rawAnswer) === Number(expectedIndex);
}

export async function loadCurriculumForClass({ classId, includeUnpublished = false }) {
  requireFirebase();
  if (!classId) {
    return { modules: [], lessons: [], exercises: [] };
  }

  const buildCollectionQuery = (colName) => {
    const base = collection(db, colName);
    if (includeUnpublished) {
      return query(base, where('classId', '==', classId));
    }
    return query(
      base,
      where('classId', '==', classId),
      where('published', '==', true)
    );
  };

  const [modSnap, lesSnap, exSnap] = await Promise.all([
    getDocs(buildCollectionQuery('modules')),
    getDocs(buildCollectionQuery('lessons')),
    getDocs(buildCollectionQuery('exercises')),
  ]);

  let modulesList = modSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
  let lessonsList = lesSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
  let exercisesList = exSnap.docs.map((d) => ({ id: d.id, ...d.data() }));

  if (!includeUnpublished) {
    modulesList = modulesList.filter((m) => m.published === true);
    lessonsList = lessonsList.filter((l) => l.published === true);
    exercisesList = exercisesList.filter((e) => e.published === true);
  }

  modulesList.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  lessonsList.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  exercisesList.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

  const structuredModules = modulesList.map((mod) => {
    const modLessons = lessonsList
      .filter((l) => l.moduleId === mod.id)
      .map((l) => ({
        ...l,
        questions: exercisesList.filter((ex) => ex.lessonId === l.id),
      }));
    return {
      ...mod,
      lessons: modLessons,
    };
  });

  return {
    modules: structuredModules,
    lessons: lessonsList,
    exercises: exercisesList,
  };
}

export async function seedBaseCurriculumForClass({ professor, classId }) {
  requireFirebase();
  assertProfessor(professor);

  const classSnap = await getDoc(doc(db, 'classes', classId));
  if (!classSnap.exists() || classSnap.data().professorId !== professor.uid) {
    throw new Error('Turma não encontrada ou sem permissão.');
  }

  const batch = writeBatch(db);
  for (const mod of seedModules) {
    const modId = `${classId}_${mod.id}`;
    batch.set(doc(db, 'modules', modId), {
      id: modId,
      classId,
      order: mod.order,
      title: mod.title,
      description: mod.description,
      color: mod.color,
      mascot: mod.mascot,
      badge: mod.badge,
      published: true,
      createdBy: professor.uid,
      createdAt: serverTimestamp(),
    });

    for (const lesson of mod.lessons) {
      const lessonId = `${classId}_${lesson.id}`;
      batch.set(doc(db, 'lessons', lessonId), {
        id: lessonId,
        classId,
        moduleId: modId,
        order: lesson.order,
        title: lesson.title,
        published: true,
        createdBy: professor.uid,
        createdAt: serverTimestamp(),
      });

      for (const q of lesson.questions) {
        const exId = `${classId}_${q.id}`;
        batch.set(doc(db, 'exercises', exId), {
          id: exId,
          classId,
          moduleId: modId,
          lessonId,
          order: q.order,
          type: q.type || 'mcq',
          text: q.text,
          options: q.options || [],
          answerIndex: q.answer ?? null,
          acceptedAnswers: q.acceptedAnswers || [],
          hint: q.hint || '',
          graph: q.graph ? serializeGraph(q.graph) : null,
          published: true,
          createdBy: professor.uid,
          createdAt: serverTimestamp(),
        });
      }
    }
  }

  await batch.commit();
}

export async function createModule({ professor, classId, title, description, color = '#22A447', mascot = 'abaco', badgeTitle, badgeIcon = 'trophy', published = true, order = 99 }) {
  requireFirebase();
  assertProfessor(professor);
  if (!String(title || '').trim()) throw new Error('Informe o título do módulo.');

  const ref = doc(collection(db, 'modules'));
  const payload = {
    id: ref.id,
    classId,
    order: Number(order),
    title: String(title).trim(),
    description: String(description || '').trim() || 'Módulo da trilha de Introdução ao Cálculo.',
    color,
    mascot,
    badge: {
      title: String(badgeTitle || '').trim() || `Mestre de ${String(title).trim()}`,
      icon: badgeIcon,
    },
    published: Boolean(published),
    createdBy: professor.uid,
    createdAt: serverTimestamp(),
  };
  await setDoc(ref, payload);
  return payload;
}

export async function createLesson({ professor, classId, moduleId, title, published = true, order = 99 }) {
  requireFirebase();
  assertProfessor(professor);
  if (!moduleId) throw new Error('Selecione um módulo.');
  if (!String(title || '').trim()) throw new Error('Informe o título da lição.');

  const ref = doc(collection(db, 'lessons'));
  const payload = {
    id: ref.id,
    classId,
    moduleId,
    order: Number(order),
    title: String(title).trim(),
    published: Boolean(published),
    createdBy: professor.uid,
    createdAt: serverTimestamp(),
  };
  await setDoc(ref, payload);
  return payload;
}

export async function createExercise({
  professor,
  classId,
  moduleId,
  lessonId,
  type = 'mcq',
  text,
  options = [],
  answerIndex = 0,
  acceptedAnswers = [],
  hint = '',
  graph = null,
  published = true,
  order = 99,
}) {
  requireFirebase();
  assertProfessor(professor);
  const fields = buildExerciseFields({ moduleId, lessonId, type, text, options, answerIndex, acceptedAnswers, hint, graph, published });

  const ref = doc(collection(db, 'exercises'));
  const payload = {
    id: ref.id,
    classId,
    order: Number(order),
    ...fields,
    createdBy: professor.uid,
    createdAt: serverTimestamp(),
  };
  await setDoc(ref, payload);
  return payload;
}

// Valida e normaliza os campos editáveis de um exercício (usado ao criar e ao editar).
function buildExerciseFields({ moduleId, lessonId, type, text, options = [], answerIndex = 0, acceptedAnswers = [], hint, graph, published }) {
  if (!moduleId || !lessonId) throw new Error('Selecione módulo e lição.');
  if (!String(text || '').trim()) throw new Error('Informe o enunciado do exercício.');

  const cleanType = type === 'numeric' ? 'numeric' : 'mcq';
  let cleanOptions = [];
  let cleanAccepted = [];
  let cleanAnswerIndex = null;

  if (cleanType === 'mcq') {
    // Remove alternativas vazias sem perder qual era a correta.
    const raw = options.map((o) => String(o || '').trim());
    if (!raw[answerIndex]) throw new Error('A alternativa marcada como correta está vazia.');
    cleanOptions = raw.filter(Boolean);
    if (cleanOptions.length < 2) throw new Error('Informe ao menos 2 alternativas.');
    cleanAnswerIndex = raw.slice(0, answerIndex).filter(Boolean).length;
  } else {
    cleanAccepted = acceptedAnswers.map((a) => String(a || '').trim()).filter(Boolean);
    if (cleanAccepted.length === 0) throw new Error('Informe ao menos uma resposta numérica/textual aceita.');
  }

  return {
    moduleId,
    lessonId,
    type: cleanType,
    text: String(text).trim(),
    options: cleanOptions,
    answerIndex: cleanAnswerIndex,
    acceptedAnswers: cleanAccepted,
    hint: String(hint || '').trim() || 'Revise os passos e tente novamente.',
    graph: graph ? serializeGraph(graph) : null,
    published: Boolean(published),
  };
}

// ---- Edição e exclusão (só o professor da turma; as regras do Firestore conferem) ----

async function deleteRefsInChunks(refs) {
  for (let i = 0; i < refs.length; i += 450) {
    const batch = writeBatch(db);
    refs.slice(i, i + 450).forEach((r) => batch.delete(r));
    await batch.commit();
  }
}

// As consultas incluem classId porque as regras de leitura dependem da turma.
async function findRefs(colName, classId, field, value) {
  const snap = await getDocs(
    query(collection(db, colName), where('classId', '==', classId), where(field, '==', value))
  );
  return snap.docs.map((d) => d.ref);
}

export async function updateModule({ professor, moduleId, title, description, badgeTitle }) {
  requireFirebase();
  assertProfessor(professor);
  const cleanTitle = String(title || '').trim();
  if (!cleanTitle) throw new Error('Informe o título do módulo.');
  const ref = doc(db, 'modules', moduleId);
  const snap = await getDoc(ref);
  if (!snap.exists()) throw new Error('Módulo não encontrado.');
  await updateDoc(ref, {
    title: cleanTitle,
    description: String(description || '').trim() || 'Módulo da trilha de Introdução ao Cálculo.',
    badge: {
      ...(snap.data().badge || {}),
      title: String(badgeTitle || '').trim() || `Mestre de ${cleanTitle}`,
    },
    updatedAt: serverTimestamp(),
  });
}

// Apaga o módulo com todas as lições e exercícios dele.
export async function deleteModule({ professor, classId, moduleId }) {
  requireFirebase();
  assertProfessor(professor);
  const [lessonRefs, exerciseRefs] = await Promise.all([
    findRefs('lessons', classId, 'moduleId', moduleId),
    findRefs('exercises', classId, 'moduleId', moduleId),
  ]);
  await deleteRefsInChunks([...exerciseRefs, ...lessonRefs]);
  await deleteDoc(doc(db, 'modules', moduleId));
}

export async function updateLesson({ professor, lessonId, title }) {
  requireFirebase();
  assertProfessor(professor);
  const cleanTitle = String(title || '').trim();
  if (!cleanTitle) throw new Error('Informe o título da lição.');
  await updateDoc(doc(db, 'lessons', lessonId), { title: cleanTitle, updatedAt: serverTimestamp() });
}

// Apaga a lição com todos os exercícios dela.
export async function deleteLesson({ professor, classId, lessonId }) {
  requireFirebase();
  assertProfessor(professor);
  const exerciseRefs = await findRefs('exercises', classId, 'lessonId', lessonId);
  await deleteRefsInChunks(exerciseRefs);
  await deleteDoc(doc(db, 'lessons', lessonId));
}

export async function updateExercise({ professor, exerciseId, ...input }) {
  requireFirebase();
  assertProfessor(professor);
  const fields = buildExerciseFields(input);
  await updateDoc(doc(db, 'exercises', exerciseId), { ...fields, updatedAt: serverTimestamp() });
}

export async function deleteExercise({ professor, exerciseId }) {
  requireFirebase();
  assertProfessor(professor);
  await deleteDoc(doc(db, 'exercises', exerciseId));
}

export async function setModulePublished({ professor, moduleId, published }) {
  requireFirebase();
  assertProfessor(professor);
  await updateDoc(doc(db, 'modules', moduleId), { published: Boolean(published) });
}

export async function setExercisePublished({ professor, exerciseId, published }) {
  requireFirebase();
  assertProfessor(professor);
  await updateDoc(doc(db, 'exercises', exerciseId), { published: Boolean(published) });
}
