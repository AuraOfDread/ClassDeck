import AsyncStorage from '@react-native-async-storage/async-storage';
import { getApp, getApps, initializeApp, type FirebaseOptions } from 'firebase/app';
import * as FirebaseAuth from 'firebase/auth';
import type { Auth, Persistence } from 'firebase/auth';
import { Platform } from 'react-native';

type AsyncStorageAdapter = {
  setItem(key: string, value: string): Promise<void>;
  getItem(key: string): Promise<string | null>;
  removeItem(key: string): Promise<void>;
};

type ReactNativePersistenceFactory = (storage: AsyncStorageAdapter) => Persistence;

type PlatformFirebaseAuth = Omit<
  typeof FirebaseAuth,
  'browserLocalPersistence' | 'getReactNativePersistence'
> & {
  browserLocalPersistence?: Persistence;
  getReactNativePersistence?: ReactNativePersistenceFactory;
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
      return authModule.browserLocalPersistence
        ? authModule.initializeAuth(app, { persistence: authModule.browserLocalPersistence })
        : authModule.getAuth(app);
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
