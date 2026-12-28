import AsyncStorage from '@react-native-async-storage/async-storage';
import { getApp, getApps, initializeApp, type FirebaseOptions } from 'firebase/app';
import * as FirebaseAuth from 'firebase/auth';
import type { Auth, AuthProvider, Persistence, UserCredential } from 'firebase/auth';
import { Platform } from 'react-native';

type AsyncStorageAdapter = {
  setItem(key: string, value: string): Promise<void>;
  getItem(key: string): Promise<string | null>;
  removeItem(key: string): Promise<void>;
};

type ReactNativePersistenceFactory = (storage: AsyncStorageAdapter) => Persistence;

type PopupResolver = unknown;

type PlatformFirebaseAuth = Omit<
  typeof FirebaseAuth,
  | 'browserLocalPersistence'
  | 'browserPopupRedirectResolver'
  | 'getReactNativePersistence'
  | 'signInWithPopup'
> & {
  browserLocalPersistence?: Persistence;
  browserPopupRedirectResolver?: PopupResolver;
  getReactNativePersistence?: ReactNativePersistenceFactory;
  signInWithPopup?: (
    auth: Auth,
    provider: AuthProvider,
    resolver?: PopupResolver
  ) => Promise<UserCredential>;
};

const authModule = FirebaseAuth as PlatformFirebaseAuth;

const firebaseConfig: FirebaseOptions = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
};

export const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

function initFirebaseAuth(): Auth {
  if (Platform.OS === 'web') {
    try {
      if (authModule.browserLocalPersistence) {
        const deps: Record<string, unknown> = {
          persistence: authModule.browserLocalPersistence,
        };
        if (authModule.browserPopupRedirectResolver) {
          deps.popupRedirectResolver = authModule.browserPopupRedirectResolver;
        }
        return authModule.initializeAuth(app, deps as FirebaseAuth.Dependencies);
      }
      return authModule.getAuth(app);
    } catch {
      return authModule.getAuth(app);
    }
  }

  try {
    if (typeof authModule.getReactNativePersistence === 'function') {
      return authModule.initializeAuth(app, {
        persistence: authModule.getReactNativePersistence(AsyncStorage),
      });
    }
    return authModule.getAuth(app);
  } catch {
    return authModule.getAuth(app);
  }
}

export const auth = initFirebaseAuth();

export async function signInWithGoogleWeb(): Promise<UserCredential> {
  if (Platform.OS !== 'web') {
    throw new Error(
      'Direct Google Sign-In popup is only available on Web. On Expo Go, please use Email & Password.'
    );
  }

  if (typeof authModule.signInWithPopup !== 'function') {
    throw new Error('Google Sign-In is unavailable in this Firebase Auth build.');
  }

  const provider = new authModule.GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });

  return authModule.signInWithPopup(
    auth,
    provider,
    authModule.browserPopupRedirectResolver
  );
}
