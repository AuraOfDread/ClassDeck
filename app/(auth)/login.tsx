import { Ionicons } from '@expo/vector-icons';
import { Link, type Href } from 'expo-router';
import { sendPasswordResetEmail } from 'firebase/auth';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import {
  AuthShell,
  FormInput,
  InlineBanner,
  PrimaryButton,
  usePalette,
} from '@/components/AcademicUI';
import { useAuth } from '@/context/AuthContext';
import { getFirebaseAuthErrorMessage } from '@/lib/authErrors';
import { auth } from '@/lib/firebase';

export default function LoginScreen() {
  const palette = usePalette();
  const { signIn } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const handleSignIn = async () => {
    setErrorMessage(null);
    setSuccessMessage(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setErrorMessage('Please enter your email address.');
      return;
    }
    if (!password) {
      setErrorMessage('Please enter your password.');
      return;
    }

    setSubmitting(true);
    try {
      await signIn(trimmedEmail, password);
    } catch (error) {
      setErrorMessage(getFirebaseAuthErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  const handlePasswordReset = async () => {
    setErrorMessage(null);
    setSuccessMessage(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setErrorMessage('Enter your email address above to receive a password reset link.');
      return;
    }

    setResetting(true);
    try {
      await sendPasswordResetEmail(auth, trimmedEmail);
      setSuccessMessage(`Password reset email sent to ${trimmedEmail}. Check your inbox.`);
    } catch (error) {
      setErrorMessage(getFirebaseAuthErrorMessage(error));
    } finally {
      setResetting(false);
    }
  };

  return (
    <AuthShell
      title="Welcome back"
      subtitle="Sign in to access your study materials, lecture notes, and batch resources."
      icon="library-outline"
      footer={
        <View style={styles.footerRow}>
          <Text style={[styles.footerText, { color: palette.textSecondary }]}>
            New to ClassDeck?
          </Text>
          <Link href={'/(auth)/register' as Href} asChild>
            <Pressable hitSlop={8}>
              <Text style={[styles.footerLink, { color: palette.primary }]}>Create an account</Text>
            </Pressable>
          </Link>
        </View>
      }>
      {errorMessage ? <InlineBanner tone="error" message={errorMessage} /> : null}
      {successMessage ? <InlineBanner tone="success" message={successMessage} /> : null}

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
        editable={!submitting && !resetting}
      />

      <FormInput
        label="Password"
        icon="lock-closed-outline"
        placeholder="Enter your password"
        value={password}
        onChangeText={setPassword}
        secureTextEntry={!showPassword}
        autoCapitalize="none"
        autoComplete="password"
        textContentType="password"
        returnKeyType="go"
        onSubmitEditing={handleSignIn}
        editable={!submitting && !resetting}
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

      <View style={styles.forgotRow}>
        <Pressable
          onPress={handlePasswordReset}
          disabled={resetting || submitting}
          hitSlop={8}
          accessibilityRole="button">
          <Text
            style={[
              styles.forgotText,
              {
                color: palette.primary,
                opacity: resetting || submitting ? 0.6 : 1,
              },
            ]}>
            {resetting ? 'Sending reset link...' : 'Forgot password?'}
          </Text>
        </Pressable>
      </View>

      <PrimaryButton
        label="Sign in"
        icon="log-in-outline"
        onPress={handleSignIn}
        loading={submitting}
        disabled={resetting}
      />
    </AuthShell>
  );
}

const styles = StyleSheet.create({
  forgotRow: {
    alignItems: 'flex-end',
    marginTop: -6,
  },
  forgotText: {
    fontSize: 13,
    fontWeight: '600',
  },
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
});
