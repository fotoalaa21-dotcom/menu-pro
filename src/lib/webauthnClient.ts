import {
  browserSupportsWebAuthn,
  startAuthentication,
  startRegistration,
} from '@simplewebauthn/browser';
import { signInWithCustomToken } from 'firebase/auth';
import { auth } from './firebase';

const PASSKEY_ACCOUNT_HINT_KEY = 'menupro_passkey_account_hint_v1';

export interface PasskeyAccountHint {
  email: string;
  displayName?: string;
  updatedAt: string;
}

export interface PasskeyCredentialSummary {
  credentialId: string;
  deviceName: string;
  rpID: string;
  createdAt: string;
  lastUsedAt: string | null;
}

export function getSavedPasskeyAccountHint(): PasskeyAccountHint | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(PASSKEY_ACCOUNT_HINT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.email === 'string' && parsed.email.includes('@')) {
      return {
        email: parsed.email.trim().toLowerCase(),
        displayName: typeof parsed.displayName === 'string' ? parsed.displayName : undefined,
        updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function savePasskeyAccountHint(email: string, displayName?: string): void {
  if (typeof window === 'undefined' || !email) return;
  try {
    const payload: PasskeyAccountHint = {
      email: email.trim().toLowerCase(),
      displayName: displayName?.trim() || undefined,
      updatedAt: new Date().toISOString(),
    };
    window.localStorage.setItem(PASSKEY_ACCOUNT_HINT_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearPasskeyAccountHint(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(PASSKEY_ACCOUNT_HINT_KEY);
  } catch {
    // Ignore storage errors
  }
}

export async function detectPasskeySupport(): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  try {
    return browserSupportsWebAuthn();
  } catch {
    return false;
  }
}

async function getCurrentIdToken(): Promise<string> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('يرجى تسجيل الدخول بحسابك أولاً لإدارة مفتاح البصمة.');
  }
  return user.getIdToken();
}

export async function listMyPasskeys(): Promise<PasskeyCredentialSummary[]> {
  const idToken = await getCurrentIdToken();
  const res = await fetch('/api/auth/webauthn/credentials', {
    method: 'GET',
    headers: {
      Accept: 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data?.success === false) {
    throw new Error(data?.error || 'تعذر تحميل مفاتيح البصمة المسجلة.');
  }
  return Array.isArray(data.credentials) ? data.credentials : [];
}

export async function registerNewPasskey(deviceName?: string): Promise<PasskeyCredentialSummary> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('يرجى تسجيل الدخول أولاً لتفعيل الدخول بالبصمة.');
  }
  const idToken = await user.getIdToken();

  // 1. Request registration challenge from server
  const optionsRes = await fetch('/api/auth/webauthn/register/options', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({
      deviceName: deviceName?.trim() || undefined,
      displayName: user.displayName || user.email || undefined,
    }),
  });
  const optionsData = await optionsRes.json().catch(() => ({}));
  if (!optionsRes.ok || !optionsData?.success || !optionsData?.options || !optionsData?.challengeId) {
    throw new Error(optionsData?.error || 'تعذر بدء تسجيل البصمة على الخادم.');
  }

  // 2. Prompt device biometric / Passkey authenticator
  const attestationResponse = await startRegistration({
    optionsJSON: optionsData.options,
  });

  // 3. Send attestation to server for cryptographic verification & Firestore persistence
  const verifyRes = await fetch('/api/auth/webauthn/register/verify', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({
      challengeId: optionsData.challengeId,
      response: attestationResponse,
      deviceName: deviceName?.trim() || undefined,
      displayName: user.displayName || user.email || undefined,
    }),
  });
  const verifyData = await verifyRes.json().catch(() => ({}));
  if (!verifyRes.ok || !verifyData?.success || !verifyData?.credential) {
    throw new Error(verifyData?.error || 'فشل التحقق من مفتاح البصمة على الخادم.');
  }

  // Save UX-only account hint so the login modal reveals the Passkey button on this device
  if (user.email) {
    savePasskeyAccountHint(user.email, user.displayName || undefined);
  }

  return verifyData.credential;
}

export async function removeMyPasskey(credentialId: string): Promise<void> {
  const idToken = await getCurrentIdToken();
  const res = await fetch(`/api/auth/webauthn/credentials/${encodeURIComponent(credentialId)}`, {
    method: 'DELETE',
    headers: {
      Accept: 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data?.success === false) {
    throw new Error(data?.error || 'تعذر حذف مفتاح البصمة.');
  }
}

export async function signInWithPasskey(email?: string): Promise<{
  uid: string;
  email: string;
  displayName?: string;
  isMaster?: boolean;
}> {
  const cleanEmail = email?.trim().toLowerCase() || undefined;

  // 1. Fetch cryptographic challenge from server
  const optionsRes = await fetch('/api/auth/webauthn/authenticate/options', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(cleanEmail ? { email: cleanEmail } : {}),
  });
  const optionsData = await optionsRes.json().catch(() => ({}));
  if (!optionsRes.ok || !optionsData?.success || !optionsData?.options || !optionsData?.challengeId) {
    const err = new Error(optionsData?.error || 'تعذر بدء تسجيل الدخول بالبصمة.');
    (err as any).code = optionsData?.code;
    throw err;
  }

  // 2. Ask device authenticator to sign the challenge
  const assertionResponse = await startAuthentication({
    optionsJSON: optionsData.options,
  });

  // 3. Server verifies assertion signature, updates counter, and returns Firebase Custom Token
  const verifyRes = await fetch('/api/auth/webauthn/authenticate/verify', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      challengeId: optionsData.challengeId,
      response: assertionResponse,
    }),
  });
  const verifyData = await verifyRes.json().catch(() => ({}));
  if (!verifyRes.ok || !verifyData?.success || !verifyData?.customToken) {
    const err = new Error(verifyData?.error || 'فشل التحقق من البصمة على الخادم.');
    (err as any).code = verifyData?.code;
    throw err;
  }

  // 4. Exchange custom token for genuine Firebase Auth session
  const userCredential = await signInWithCustomToken(auth, verifyData.customToken);
  const resolvedEmail = (verifyData.user?.email || userCredential.user.email || cleanEmail || '').toLowerCase();
  const resolvedDisplayName = verifyData.user?.displayName || userCredential.user.displayName || undefined;

  if (resolvedEmail) {
    savePasskeyAccountHint(resolvedEmail, resolvedDisplayName);
  }

  return {
    uid: userCredential.user.uid,
    email: resolvedEmail,
    displayName: resolvedDisplayName,
    isMaster: verifyData.user?.isMaster === true,
  };
}
