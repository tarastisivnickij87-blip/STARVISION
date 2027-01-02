import { initializeApp } from 'firebase/app';
import {
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  signOut,
} from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
function createDb() {
  try {
    return initializeFirestore(
      app,
      {
        experimentalAutoDetectLongPolling: true,
      },
      firebaseConfig.firestoreDatabaseId
    );
  } catch {
    return getFirestore(app, firebaseConfig.firestoreDatabaseId);
  }
}
export const db = createDb();
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const BOOTSTRAPPED_ADMIN_EMAIL = 'tarastisivnickij87@gmail.com';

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

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'config', 'main'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

export function isInAppBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  if (/Telegram|Instagram|FBAN|FBAV|TikTok|BytedanceWebview|Musical\.ly|Viber|Line\/|\bwv\)/i.test(ua)) {
    return true;
  }
  const isIOS = /iPhone|iPad|iPod/i.test(ua);
  if (isIOS && /AppleWebKit/i.test(ua) && !/Safari/i.test(ua)) {
    return true;
  }
  return false;
}

function isTopLevelWindow(): boolean {
  try {
    return typeof window !== 'undefined' && window.self === window.top;
  } catch {
    return false;
  }
}

export async function consumeRedirectSignIn() {
  if (!isTopLevelWindow()) return null;
  try {
    return await getRedirectResult(auth);
  } catch (err) {
    console.error('Redirect sign-in result error:', err);
    return null;
  }
}

export async function signInWithGoogle(): Promise<'popup' | 'redirect'> {
  try {
    await signInWithPopup(auth, googleProvider);
    return 'popup';
  } catch (err) {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code || '')
        : '';
    if (
      code === 'auth/popup-blocked' ||
      code === 'auth/operation-not-supported-in-this-environment'
    ) {
      if (isTopLevelWindow() && !isInAppBrowser()) {
        await signInWithRedirect(auth, googleProvider);
        return 'redirect';
      }
      throw new Error(
        'Вбудований браузер заблокував вхід через Google. Натисніть меню ⋯ → «Відкрити в Safari / Chrome» і повторіть вхід там.'
      );
    }
    if (code === 'auth/web-storage-unsupported') {
      throw new Error(
        'Браузер блокує пам’ять для входу. Відкрийте сайт у звичайному Safari або Chrome (не в режимі інкогніто).'
      );
    }
    if (
      code === 'auth/popup-closed-by-user' ||
      code === 'auth/cancelled-popup-request'
    ) {
      throw new Error(
        'Вікно входу закрилось до завершення. Якщо ви відкрили сайт у Telegram або TikTok, натисніть ⋯ → «Відкрити в Safari / Chrome».'
      );
    }
    if (
      code === 'auth/invalid-action-code' ||
      code === 'auth/missing-or-invalid-nonce' ||
      code === 'auth/internal-error'
    ) {
      throw new Error(
        'Помилка підтвердження входу в браузері. Відкрийте сайт напряму у звичайному Safari або Chrome і натисніть «Увійти» ще раз (не оновлюйте вікно Google).'
      );
    }
    if (code === 'auth/unauthorized-domain') {
      throw new Error('Цей домен ще не доданий до дозволених у налаштуваннях Firebase Auth.');
    }
    if (code === 'auth/user-disabled') {
      throw new Error('Цей акаунт вимкнено. Зверніться до адміністратора.');
    }
    if (code === 'auth/network-request-failed') {
      throw new Error('Помилка мережі. Перевірте інтернет-з’єднання і спробуйте ще раз.');
    }
    throw err;
  }
}

export async function signOutAccount() {
  return signOut(auth);
}
