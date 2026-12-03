import { getApp, getApps, initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut as fbSignOut } from 'firebase/auth';
import {
  initializeFirestore,
  getFirestore,
  doc,
  getDocFromServer,
  setLogLevel,
  enableNetwork,
  type Firestore,
  type FirestoreSettings,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

// Suppress internal SDK offline/timeout console.error noise for offline-first PWA usage
setLogLevel('silent');

// Initialize Firebase App safely (avoids duplicate app errors during reloads)
const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

// Initialize Firestore using XHR transport (useFetchStreams: false avoids
// WebChannel FetchXmlHttpFactory AbortController AbortError on channel teardown/proxy probe)
// with automatic long-polling fallback behind restrictive proxies/firewalls.
function initDb(): Firestore {
  const databaseId =
    (firebaseConfig as { firestoreDatabaseId?: string }).firestoreDatabaseId ||
    'ai-studio-raporkurikulumme-7cd44f1c-9dd1-42e8-840a-bffb4e947caa';

  const settings = {
    experimentalAutoDetectLongPolling: true,
    ignoreUndefinedProperties: true,
    useFetchStreams: false,
  } as FirestoreSettings & { useFetchStreams?: boolean };

  try {
    return initializeFirestore(app, settings, databaseId);
  } catch {
    return getFirestore(app, databaseId);
  }
}

export const db = initDb();

// Initialize Firebase Authentication
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({
  prompt: 'select_account',
});

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData?.map((provider) => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function ensureFirestoreNetwork(): Promise<void> {
  try {
    await enableNetwork(db);
  } catch {
    // Ignore if already enabled or offline
  }
}

// Validation connection helper (non-blocking for offline-first PWA operation)
export async function testFirestoreConnection(): Promise<boolean> {
  if (typeof window !== 'undefined' && window.location?.protocol === 'file:') {
    return false;
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return false;
  }

  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  try {
    const checkPromise = getDocFromServer(doc(db, 'test', 'connection'))
      .then(() => 'ok' as const)
      .catch((error) => {
        if (error instanceof Error && error.message.includes('the client is offline')) {
          console.error('Please check your Firebase configuration.');
        }
        return 'error' as const;
      });

    const timeoutPromise = new Promise<'timeout'>((resolve) => {
      timeoutId = setTimeout(() => resolve('timeout'), 15000);
    });

    const result = await Promise.race<'ok' | 'timeout' | 'error'>([
      checkPromise,
      timeoutPromise,
    ]);
    return result === 'ok';
  } catch {
    return false;
  } finally {
    if (timeoutId !== undefined) {
      clearTimeout(timeoutId);
    }
  }
}

function isPopupCancelError(err: unknown): boolean {
  const code = (err as { code?: string })?.code;
  return code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request';
}

function normalizePopupAuthError(err: unknown): Error {
  const code = (err as { code?: string })?.code;
  if (code === 'auth/popup-blocked') {
    return new Error('Jendela login Google diblokir oleh browser. Silakan izinkan popup untuk situs ini lalu coba lagi.');
  }
  if (err instanceof Error) return err;
  return new Error('Gagal masuk dengan akun Google.');
}

// Standard Google Sign-In Helper (Firebase Auth only, no Google Drive/Sheets scopes)
export async function signInWithGoogle() {
  try {
    const result = await signInWithPopup(auth, googleProvider);
    return result.user;
  } catch (err) {
    if (isPopupCancelError(err)) {
      return null;
    }
    console.warn('Google Sign-In note:', err);
    throw normalizePopupAuthError(err);
  }
}

// Sign-Out Helper
export async function signOutFirebase() {
  try {
    await fbSignOut(auth);
  } catch (err) {
    console.error('Firebase Sign-Out Error:', err);
    throw err;
  }
}

