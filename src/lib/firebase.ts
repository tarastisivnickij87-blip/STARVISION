import { initializeApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  getAuth,
  GoogleAuthProvider,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  memoryLocalCache,
  persistentLocalCache,
  persistentMultipleTabManager,
  persistentSingleTabManager,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

function isIOSDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return (
    /iPhone|iPad|iPod/i.test(ua) ||
    (navigator.platform === 'MacIntel' && (navigator.maxTouchPoints || 0) > 1)
  );
}

function createDb() {
  const canUseIndexedDb = typeof window !== 'undefined' && typeof indexedDB !== 'undefined';
  const restrictMultiTab = isIOSDevice() || isInAppBrowser();
  try {
    return initializeFirestore(
      app,
      {
        localCache: canUseIndexedDb
          ? persistentLocalCache({
              tabManager: restrictMultiTab
                ? persistentSingleTabManager({ forceOwnership: true })
                : persistentMultipleTabManager(),
            })
          : memoryLocalCache(),
        experimentalAutoDetectLongPolling: true,
      },
      firebaseConfig.firestoreDatabaseId
    );
  } catch {
    try {
      return initializeFirestore(
        app,
        {
          localCache: memoryLocalCache(),
          experimentalAutoDetectLongPolling: true,
        },
        firebaseConfig.firestoreDatabaseId
      );
    } catch {
      return getFirestore(app, firebaseConfig.firestoreDatabaseId);
    }
  }
}
const app = initializeApp(firebaseConfig);
export const db = createDb();
export const auth = getAuth(app);
auth.languageCode = 'uk';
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
  const nav = navigator as Navigator & { standalone?: boolean };
  if (nav.standalone === true) return false;
  const ua = navigator.userAgent || '';
  if (
    /Telegram|Instagram|FBAN|FBAV|TikTok|BytedanceWebview|Musical\.ly|Viber|Line\/|WhatsApp|Snapchat|LinkedInApp|\bwv\)/i.test(
      ua
    )
  ) {
    return true;
  }
  const isIOS = isIOSDevice();
  const isRealIOSBrowser = /Safari|CriOS|FxiOS|EdgiOS|OPiOS|DuckDuckGo/i.test(ua);
  if (isIOS && /AppleWebKit/i.test(ua) && !isRealIOSBrowser) {
    return true;
  }
  return false;
}

function getAuthErrorCode(err: unknown): string {
  return typeof err === 'object' && err !== null && 'code' in err
    ? String((err as { code?: unknown }).code || '')
    : '';
}

function mapEmailAuthError(err: unknown): Error {
  const code = getAuthErrorCode(err);
  if (code === 'auth/operation-not-allowed') {
    return new Error(
      'Вхід через Email і пароль ще не увімкнено адміністратором у Firebase Console (Authentication → Sign-in method → Email/Password).'
    );
  }
  if (code === 'auth/email-already-in-use') {
    return new Error('Ця пошта вже зареєстрована. Перейдіть на вкладку «Вхід».');
  }
  if (code === 'auth/invalid-email') {
    return new Error('Введіть коректну адресу електронної пошти.');
  }
  if (code === 'auth/weak-password') {
    return new Error('Пароль має містити щонайменше 6 символів.');
  }
  if (
    code === 'auth/invalid-credential' ||
    code === 'auth/wrong-password' ||
    code === 'auth/user-not-found'
  ) {
    return new Error('Невірна пошта або пароль.');
  }
  if (code === 'auth/too-many-requests') {
    return new Error('Забагато спроб. Зачекайте кілька хвилин і спробуйте знову.');
  }
  if (code === 'auth/user-disabled') {
    return new Error('Цей акаунт вимкнено. Зверніться до адміністратора.');
  }
  if (code === 'auth/network-request-failed') {
    return new Error('Помилка мережі. Перевірте інтернет-з’єднання і спробуйте ще раз.');
  }
  return err instanceof Error ? err : new Error('Не вдалося виконати дію. Спробуйте ще раз.');
}

export async function signInWithGoogle() {
  try {
    return await signInWithPopup(auth, googleProvider);
  } catch (err) {
    const code = getAuthErrorCode(err);
    if (
      code === 'auth/popup-blocked' ||
      code === 'auth/operation-not-supported-in-this-environment' ||
      code === 'auth/web-storage-unsupported'
    ) {
      throw new Error(
        'Браузер заблокував вікно Google. Увійдіть нижче через Email і пароль або відкрийте сайт у звичайному Safari / Chrome.'
      );
    }
    if (
      code === 'auth/popup-closed-by-user' ||
      code === 'auth/cancelled-popup-request'
    ) {
      throw new Error(
        'Вікно входу Google закрито до завершення. Можна увійти через Email і пароль без спливаючих вікон.'
      );
    }
    if (
      code === 'auth/invalid-action-code' ||
      code === 'auth/missing-or-invalid-nonce' ||
      code === 'auth/internal-error'
    ) {
      throw new Error(
        'Помилка вікна Google у цьому браузері. Спробуйте вхід через Email і пароль нижче.'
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

export async function signUpWithEmail(
  email: string,
  password: string,
  displayName: string
) {
  try {
    const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
    const cleanName = displayName.trim().slice(0, 60);
    if (cleanName) {
      await updateProfile(cred.user, { displayName: cleanName }).catch(() => undefined);
    }
    await sendEmailVerification(cred.user).catch(() => undefined);
    return cred.user;
  } catch (err) {
    throw mapEmailAuthError(err);
  }
}

export async function signInWithEmail(email: string, password: string) {
  try {
    const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
    return cred.user;
  } catch (err) {
    throw mapEmailAuthError(err);
  }
}

export async function resetPasswordByEmail(email: string) {
  try {
    await sendPasswordResetEmail(auth, email.trim());
  } catch (err) {
    throw mapEmailAuthError(err);
  }
}

export async function resendVerificationEmail() {
  if (!auth.currentUser) {
    throw new Error('Спочатку увійдіть у свій акаунт.');
  }
  try {
    await sendEmailVerification(auth.currentUser);
  } catch (err) {
    throw mapEmailAuthError(err);
  }
}

export async function refreshEmailVerification(): Promise<boolean> {
  if (!auth.currentUser) return false;
  await reload(auth.currentUser);
  await auth.currentUser.getIdToken(true);
  return Boolean(auth.currentUser.emailVerified);
}

export async function signOutAccount() {
  return signOut(auth);
}
