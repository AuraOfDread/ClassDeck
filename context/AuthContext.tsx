import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import { auth, signInWithGoogleWeb } from '@/lib/firebase';
import { supabase } from '@/lib/supabase';
import type { Profile } from '@/types/database';

interface AuthContextValue {
  user: User | null;
  profile: Profile | null;
  loading: boolean;
  profileError: string | null;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<Profile | null>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

async function fetchProfileFromSupabase(firebaseUid: string): Promise<{
  profile: Profile | null;
  error: string | null;
}> {
  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('firebase_uid, email, full_name, role, course_id, year_id, batch_id, created_at')
      .eq('firebase_uid', firebaseUid)
      .maybeSingle();

    if (error) {
      return { profile: null, error: error.message };
    }

    return { profile: (data as Profile | null) ?? null, error: null };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to fetch profile.';
    return { profile: null, error: message };
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [profileError, setProfileError] = useState<string | null>(null);
  const requestIdRef = useRef(0);
  const userRef = useRef<User | null>(null);

  useEffect(() => {
    userRef.current = user;
  }, [user]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      const requestId = ++requestIdRef.current;
      setUser(nextUser);
      userRef.current = nextUser;
      setProfileError(null);

      if (!nextUser) {
        setProfile(null);
        setLoading(false);
        return;
      }

      const { profile: fetchedProfile, error } = await fetchProfileFromSupabase(nextUser.uid);

      if (requestId !== requestIdRef.current) {
        return;
      }

      setProfile(fetchedProfile);
      setProfileError(error);
      setLoading(false);
    });

    return unsubscribe;
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    await signInWithEmailAndPassword(auth, email.trim(), password);
  }, []);

  const signUp = useCallback(async (email: string, password: string) => {
    await createUserWithEmailAndPassword(auth, email.trim(), password);
  }, []);

  const signInWithGoogle = useCallback(async () => {
    await signInWithGoogleWeb();
  }, []);

  const signOut = useCallback(async () => {
    requestIdRef.current += 1;
    await firebaseSignOut(auth);
    setUser(null);
    userRef.current = null;
    setProfile(null);
    setProfileError(null);
  }, []);

  const refreshProfile = useCallback(async (): Promise<Profile | null> => {
    const activeUser = userRef.current ?? auth.currentUser;
    if (!activeUser) {
      setProfile(null);
      setProfileError(null);
      return null;
    }

    const requestId = ++requestIdRef.current;
    const { profile: fetchedProfile, error } = await fetchProfileFromSupabase(activeUser.uid);

    if (requestId !== requestIdRef.current) {
      return null;
    }

    setProfile(fetchedProfile);
    setProfileError(error);
    return fetchedProfile;
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      profile,
      loading,
      profileError,
      signIn,
      signUp,
      signInWithGoogle,
      signOut,
      refreshProfile,
    }),
    [user, profile, loading, profileError, signIn, signUp, signInWithGoogle, signOut, refreshProfile]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider.');
  }
  return ctx;
}
