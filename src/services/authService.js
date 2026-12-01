import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  reload,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from 'firebase/auth';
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
import { auth, db, hasFirebaseConfig, requireFirebase } from '../config/firebase';
import { getLocalDateKey } from './gamificationService';

// Alunos usam @edu.udesc.br; professores usam @udesc.br.
export const STUDENT_EMAIL_RE = /^[^\s@]+@edu\.udesc\.br$/i;
export const PROFESSOR_EMAIL_RE = /^[^\s@]+@udesc\.br$/i;
export const INSTITUTIONAL_EMAIL_HINT = '@edu.udesc.br (alunos) ou @udesc.br (professores)';

export function isStudentEmail(email) {
  return STUDENT_EMAIL_RE.test(String(email || '').trim());
}

export function isProfessorEmail(email) {
  return PROFESSOR_EMAIL_RE.test(String(email || '').trim());
}

export function isInstitutionalEmail(email) {
  return isStudentEmail(email) || isProfessorEmail(email);
}

// Só pula a confirmação de e-mail com custom claim definida no servidor (Admin SDK).
function hasVerificationBypass(firebaseUser, tokenResult) {
  const claimBypass =
    tokenResult?.claims?.skipEmailVerification === true ||
    tokenResult?.claims?.tempBypass === true;

  return Boolean(firebaseUser?.emailVerified || claimBypass);
}

export function mapAuthError(err) {
  const code = err?.code || '';
  switch (code) {
    case 'auth/email-already-in-use':
      return 'Este e-mail institucional já está cadastrado. Faça login ou reenvie a confirmação.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'E-mail ou senha inválidos.';
    case 'auth/weak-password':
      return 'A senha precisa ter pelo menos 6 caracteres.';
    case 'auth/too-many-requests':
      return 'Muitas tentativas seguidas. Aguarde alguns instantes antes de tentar novamente.';
    case 'auth/network-request-failed':
      return 'Sem conexão com a internet. Verifique sua rede e tente novamente.';
    default:
      return err?.message || 'Não foi possível concluir a autenticação.';
  }
}

async function resolveGrantedRole(firebaseUser) {
  const emailLower = String(firebaseUser.email || '').trim().toLowerCase();
  const tokenResult = await firebaseUser.getIdTokenResult();
  const claimRole = tokenResult?.claims?.role;
  if (claimRole === 'professor' || claimRole === 'monitor') {
    return claimRole;
  }

  // E-mail @udesc.br (servidor da UDESC) é professor automaticamente.
  if (isProfessorEmail(emailLower)) {
    return 'professor';
  }

  try {
    const grantSnap = await getDoc(doc(db, 'roleGrants', emailLower));
    if (grantSnap.exists()) {
      const granted = grantSnap.data()?.role;
      if (granted === 'professor' || granted === 'monitor') {
        return granted;
      }
    }
  } catch {
    // Sem permissão ou grant inexistente: segue para verificação por turma.
  }

  // Monitor também pode ser derivado de vínculo explícito feito por Professor em uma turma.
  try {
    const monitorQuery = query(
      collection(db, 'classes'),
      where('monitorEmails', 'array-contains', emailLower)
    );
    const monitorSnap = await getDocs(monitorQuery);
    if (!monitorSnap.empty) {
      return 'monitor';
    }
  } catch {
    // Ignora se nenhuma turma existir ainda.
  }

  return 'aluno';
}

export async function syncVerifiedUserProfile(firebaseUser, isVerifiedEffective = true) {
  requireFirebase();
  const emailLower = String(firebaseUser.email || '').trim().toLowerCase();
  if (!isInstitutionalEmail(emailLower)) {
    throw new Error(`Acesso restrito ao e-mail institucional (${INSTITUTIONAL_EMAIL_HINT}).`);
  }

  const userRef = doc(db, 'users', firebaseUser.uid);
  const snap = await getDoc(userRef);
  const resolvedRole = await resolveGrantedRole(firebaseUser);
  const today = getLocalDateKey();
  const effectiveVerified = Boolean(firebaseUser.emailVerified || isVerifiedEffective);

  if (!snap.exists()) {
    const profile = {
      uid: firebaseUser.uid,
      name: firebaseUser.displayName || emailLower.split('@')[0],
      email: emailLower,
      role: resolvedRole,
      emailVerified: effectiveVerified,
      classIds: [],
      activeClassId: null,
      xp: 0,
      streak: 0,
      lastPracticeDate: null,
      dailyDate: today,
      xpToday: 0,
      lessonsToday: 0,
      exercisesToday: 0,
      firstTryToday: 0,
      perfectCount: 0,
      completedLessons: {},
      earnedBadges: [],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(userRef, profile);
    return profile;
  }

  const existing = snap.data();
  const updates = {
    emailVerified: effectiveVerified,
    updatedAt: serverTimestamp(),
  };

  // Nunca rebaixa um professor já confirmado; apenas aplica concessão explícita se aplicável.
  let effectiveRole = existing.role || 'aluno';
  if (resolvedRole === 'professor' && effectiveRole !== 'professor') {
    effectiveRole = 'professor';
    updates.role = 'professor';
  } else if (resolvedRole === 'monitor' && effectiveRole === 'aluno') {
    effectiveRole = 'monitor';
    updates.role = 'monitor';
  }

  if (firebaseUser.displayName && !existing.name) {
    updates.name = firebaseUser.displayName;
  }

  await updateDoc(userRef, updates);
  return {
    ...existing,
    ...updates,
    role: effectiveRole,
  };
}

export async function registerInstitutional({ name, email, password }) {
  requireFirebase();
  const cleanName = String(name || '').trim();
  const cleanEmail = String(email || '').trim().toLowerCase();

  if (!cleanName) throw new Error('Informe seu nome.');
  if (!isInstitutionalEmail(cleanEmail)) {
    throw new Error(`Use seu e-mail institucional (${INSTITUTIONAL_EMAIL_HINT}).`);
  }
  if (!password || password.length < 6) {
    throw new Error('A senha precisa ter pelo menos 6 caracteres.');
  }

  try {
    const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
    await updateProfile(cred.user, { displayName: cleanName });
    await sendEmailVerification(cred.user);

    const today = getLocalDateKey();
    await setDoc(doc(db, 'users', cred.user.uid), {
      uid: cred.user.uid,
      name: cleanName,
      email: cleanEmail,
      role: isProfessorEmail(cleanEmail) ? 'professor' : 'aluno',
      emailVerified: false,
      classIds: [],
      activeClassId: null,
      xp: 0,
      streak: 0,
      lastPracticeDate: null,
      dailyDate: today,
      xpToday: 0,
      lessonsToday: 0,
      exercisesToday: 0,
      firstTryToday: 0,
      perfectCount: 0,
      completedLessons: {},
      earnedBadges: [],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    return { status: 'pending_verification', email: cleanEmail, firebaseUser: cred.user };
  } catch (err) {
    throw new Error(mapAuthError(err));
  }
}

export async function loginInstitutional({ email, password }) {
  requireFirebase();
  const cleanEmail = String(email || '').trim().toLowerCase();

  if (!isInstitutionalEmail(cleanEmail)) {
    throw new Error(`Use seu e-mail institucional (${INSTITUTIONAL_EMAIL_HINT}).`);
  }
  if (!password) {
    throw new Error('Informe sua senha.');
  }

  try {
    const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
    await reload(cred.user);

    // Refresh token to obtain latest custom claims
    const tokenResult = await cred.user.getIdTokenResult(true);
    const allowed = hasVerificationBypass(cred.user, tokenResult);

    if (!allowed) {
      return { status: 'pending_verification', email: cleanEmail, firebaseUser: cred.user };
    }

    const profile = await syncVerifiedUserProfile(cred.user, true);
    return { status: 'authenticated', profile, firebaseUser: cred.user };
  } catch (err) {
    throw new Error(mapAuthError(err));
  }
}

export async function resendVerificationEmail() {
  requireFirebase();
  if (!auth.currentUser) {
    throw new Error('Faça login novamente para reenviar o link de confirmação.');
  }
  try {
    await sendEmailVerification(auth.currentUser);
  } catch (err) {
    throw new Error(mapAuthError(err));
  }
}

export async function checkVerificationAndSync() {
  requireFirebase();
  if (!auth.currentUser) {
    throw new Error('Sessão expirada. Entre com seu e-mail e senha.');
  }
  await reload(auth.currentUser);

  // Refresh token to get latest custom claims
  const tokenResult = await auth.currentUser.getIdTokenResult(true);
  const allowed = hasVerificationBypass(auth.currentUser, tokenResult);

  if (!allowed) {
    return { status: 'pending_verification', email: auth.currentUser.email };
  }
  const profile = await syncVerifiedUserProfile(auth.currentUser, true);
  return { status: 'authenticated', profile, firebaseUser: auth.currentUser };
}

export async function logoutInstitutional() {
  if (!hasFirebaseConfig || !auth) return;
  await signOut(auth);
}

export function subscribeAuthSession(callback) {
  if (!hasFirebaseConfig || !auth) {
    callback({ status: 'unconfigured' });
    return () => { };
  }

  return onAuthStateChanged(auth, async (firebaseUser) => {
    if (!firebaseUser) {
      callback({ status: 'signed_out' });
      return;
    }

    try {
      await reload(firebaseUser);
      if (!isInstitutionalEmail(firebaseUser.email)) {
        await signOut(auth);
        callback({ status: 'signed_out', error: 'Acesso permitido apenas para e-mails @edu.udesc.br ou @udesc.br.' });
        return;
      }
      // Refresh token to get latest custom claims (e.g. skipEmailVerification / tempBypass)
      const tokenResult = await firebaseUser.getIdTokenResult(true);
      const allowed = hasVerificationBypass(firebaseUser, tokenResult);
      if (!allowed) {
        callback({ status: 'pending_verification', email: firebaseUser.email, firebaseUser });
        return;
      }
      const profile = await syncVerifiedUserProfile(firebaseUser, true);
      callback({ status: 'authenticated', profile, firebaseUser });
    } catch (err) {
      callback({ status: 'error', error: mapAuthError(err) });
    }
  });
}