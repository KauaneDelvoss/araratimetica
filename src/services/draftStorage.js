// RNF04 / CT-08: preservação local de rascunhos e tentativas pendentes para reenvio idempotente.

const PREFIX = 'araratimetica:draft:v1';

function makeKey(scope, uid, id) {
  return `${PREFIX}:${scope}:${uid || 'anon'}:${id}`;
}

export function saveDraft(scope, uid, id, payload) {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(makeKey(scope, uid, id), JSON.stringify(payload));
  } catch {
    // Falha silenciosa em ambientes sem localStorage disponível.
  }
}

export function loadDraft(scope, uid, id) {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(makeKey(scope, uid, id));
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function clearDraft(scope, uid, id) {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.removeItem(makeKey(scope, uid, id));
  } catch {
    // Ignore storage cleanup errors.
  }
}

export function generateIdempotencyKey(uid, exerciseId) {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${uid}_${exerciseId}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '_');
}
