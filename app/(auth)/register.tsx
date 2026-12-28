import { Ionicons } from '@expo/vector-icons';
import { Link, type Href } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import {
  AuthShell,
  FormInput,
  InlineBanner,
  PrimaryButton,
  usePalette,
} from '@/components/AcademicUI';
import { useAuth } from '@/context/AuthContext';
import { getFirebaseAuthErrorMessage } from '@/lib/authErrors';

export default function RegisterScreen() {
  const palette = usePalette();
  const { signUp, signInWithGoogle } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const busy = submitting || googleLoading;

  const handleGoogleSignIn = async () => {
    setErrorMessage(null);
    setGoogleLoading(true);
    try {
      await signInWithGoogle();
    } catch (error) {
      setErrorMessage(getFirebaseAuthErrorMessage(error));
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleRegister = async () => {
    setErrorMessage(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setErrorMessage('Please enter your email address.');
      return;
    }
    if (password.length < 6) {
      setErrorMessage('Password must be at least 6 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMessage('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      await signUp(trimmedEmail, password);
    } catch (error) {
      setErrorMessage(getFirebaseAuthErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      title="Create your account"
      subtitle="Join ClassDeck to stay organized by academic year, batch, and subject."
      icon="school-outline"
      footer={
        <View style={styles.footerRow}>
          <Text style={[styles.footerText, { color: palette.textSecondary }]}>
            Already have an account?
          </Text>
          <Link href={'/(auth)/login' as Href} asChild>
            <Pressable hitSlop={8}>
              <Text style={[styles.footerLink, { color: palette.primary }]}>Sign in</Text>
            </Pressable>
          </Link>
        </View>
      }>
      {errorMessage ? <InlineBanner tone="error" message={errorMessage} /> : null}

      <FormInput
        label="Email address"
        icon="mail-outline"
        placeholder="you@university.edu"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        textContentType="emailAddress"
        returnKeyType="next"
        editable={!busy}
      />

      <FormInput
        label="Password"
        icon="lock-closed-outline"
        placeholder="At least 6 characters"
        value={password}
        onChangeText={setPassword}
        secureTextEntry={!showPassword}
        autoCapitalize="none"
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="next"
        editable={!submitting}
        rightAction={
          <Pressable
            onPress={() => setShowPassword((prev) => !prev)}
            accessibilityRole="button"
            accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
            hitSlop={8}>
            <Ionicons
              name={showPassword ? 'eye-off-outline' : 'eye-outline'}
              size={20}
              color={palette.textMuted}
            />
          </Pressable>
        }
      />

      <FormInput
        label="Confirm password"
        icon="shield-checkmark-outline"
        placeholder="Re-enter your password"
        value={confirmPassword}
        onChangeText={setConfirmPassword}
        secureTextEntry={!showConfirmPassword}
        autoCapitalize="none"
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="go"
        onSubmitEditing={handleRegister}
        editable={!submitting}
        rightAction={
          <Pressable
            onPress={() => setShowConfirmPassword((prev) => !prev)}
            accessibilityRole="button"
            accessibilityLabel={showConfirmPassword ? 'Hide password' : 'Show password'}
            hitSlop={8}>
            <Ionicons
              name={showConfirmPassword ? 'eye-off-outline' : 'eye-outline'}
              size={20}
              color={palette.textMuted}
            />
          </Pressable>
        }
      />

      <PrimaryButton
        label="Create account"
        icon="person-add-outline"
        onPress={handleRegister}
        loading={submitting}
        disabled={googleLoading}
      />

      {Platform.OS === 'web' ? (
        <>
          <View style={styles.dividerRow}>
            <View style={[styles.dividerLine, { backgroundColor: palette.border }]} />
            <Text style={[styles.dividerLabel, { color: palette.textMuted }]}>or</Text>
            <View style={[styles.dividerLine, { backgroundColor: palette.border }]} />
          </View>

          <PrimaryButton
            label="Continue with Google"
            icon="logo-google"
            variant="secondary"
            onPress={handleGoogleSignIn}
            loading={googleLoading}
            disabled={submitting}
          />
        </>
      ) : (
        <Text style={[styles.nativeOAuthHint, { color: palette.textMuted }]}>
          Google Sign-In is available on Web. On Expo Go mobile, register with Email & Password.
        </Text>
      )}
    </AuthShell>
  );
}

const styles = StyleSheet.create({
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  footerText: {
    fontSize: 14,
  },
  footerLink: {
    fontSize: 14,
    fontWeight: '700',
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  dividerLine: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
  },
  dividerLabel: {
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  nativeOAuthHint: {
    fontSize: 12,
    lineHeight: 17,
    textAlign: 'center',
    marginTop: 2,
  },
});
