import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState, type ComponentProps, type ReactNode } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useColorScheme } from '@/components/useColorScheme';
import Colors, { type AppPalette } from '@/constants/Colors';
import { getRoleMeta } from '@/lib/profile';
import type { UserRole } from '@/types/database';

type IconName = ComponentProps<typeof Ionicons>['name'];

export function usePalette(): AppPalette {
  const scheme = useColorScheme();
  return Colors[scheme];
}

function WebAutofillStyles() {
  const scheme = useColorScheme();
  const palette = Colors[scheme];

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') {
      return;
    }

    const styleId = 'classdeck-web-autofill-style';
    let styleEl = document.getElementById(styleId) as HTMLStyleElement | null;
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = styleId;
      document.head.appendChild(styleEl);
    }

    styleEl.textContent = `
      :root {
        color-scheme: ${scheme};
      }
      html, body {
        background-color: ${palette.background};
        color: ${palette.text};
      }
      input, textarea, select {
        color-scheme: ${scheme};
      }
      input:-webkit-autofill,
      input:-webkit-autofill:hover,
      input:-webkit-autofill:focus,
      input:-webkit-autofill:active,
      textarea:-webkit-autofill,
      textarea:-webkit-autofill:hover,
      textarea:-webkit-autofill:focus,
      select:-webkit-autofill {
        -webkit-box-shadow: 0 0 0 1000px ${palette.background} inset !important;
        box-shadow: 0 0 0 1000px ${palette.background} inset !important;
        background-color: ${palette.background} !important;
        -webkit-text-fill-color: ${palette.text} !important;
        color: ${palette.text} !important;
        caret-color: ${palette.text} !important;
        transition: background-color 5000s ease-in-out 0s;
      }
      input::placeholder,
      textarea::placeholder {
        color: ${palette.textMuted};
      }
    `;
  }, [palette.background, palette.text, palette.textMuted, scheme]);

  return null;
}

interface AuthShellProps {
  title: string;
  subtitle: string;
  icon?: IconName;
  headerAction?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}

export function AuthShell({
  title,
  subtitle,
  icon = 'library-outline',
  headerAction,
  children,
  footer,
}: AuthShellProps) {
  const palette = usePalette();
  const isWeb = Platform.OS === 'web';

  return (
    <SafeAreaView
      style={[styles.flex, { backgroundColor: palette.background }]}
      edges={['top', 'bottom', 'left', 'right']}>
      <WebAutofillStyles />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={[
            styles.authScroll,
            {
              paddingTop: isWeb ? 40 : 20,
              paddingBottom: isWeb ? 40 : 24,
            },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          <View
            style={[
              styles.authCard,
              {
                backgroundColor: palette.surface,
                borderColor: palette.border,
                shadowColor: palette.shadow,
              },
            ]}>
            <View style={styles.brandRow}>
              <View style={styles.brandIdentity}>
                <View style={[styles.brandBadge, { backgroundColor: palette.primarySoft }]}>
                  <Ionicons name={icon} size={22} color={palette.primary} />
                </View>
                <View>
                  <Text style={[styles.brandName, { color: palette.text }]}>ClassDeck</Text>
                  <Text style={[styles.brandTagline, { color: palette.textMuted }]}>
                    Academic Study Hub
                  </Text>
                </View>
              </View>
              {headerAction ? <View>{headerAction}</View> : null}
            </View>

            <View style={styles.authHeadingBlock}>
              <Text style={[styles.authTitle, { color: palette.text }]}>{title}</Text>
              <Text style={[styles.authSubtitle, { color: palette.textSecondary }]}>{subtitle}</Text>
            </View>

            <View style={styles.authBody}>{children}</View>

            {footer ? <View style={styles.authFooter}>{footer}</View> : null}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

interface FormInputProps extends TextInputProps {
  label: string;
  icon?: IconName;
  rightAction?: ReactNode;
  error?: string | null;
}

export function FormInput({
  label,
  icon,
  rightAction,
  error,
  style,
  onFocus,
  onBlur,
  ...rest
}: FormInputProps) {
  const palette = usePalette();
  const [focused, setFocused] = useState(false);

  const borderColor = error ? palette.danger : focused ? palette.primary : palette.border;

  return (
    <View style={styles.fieldGroup}>
      <WebAutofillStyles />
      <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>{label}</Text>
      <View
        style={[
          styles.inputWrap,
          {
            backgroundColor: palette.background,
            borderColor,
          },
        ]}>
        {icon ? (
          <Ionicons
            name={icon}
            size={18}
            color={focused ? palette.primary : palette.textMuted}
            style={styles.inputIcon}
          />
        ) : null}
        <TextInput
          placeholderTextColor={palette.textMuted}
          style={[styles.input, { color: palette.text }, style]}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          {...rest}
        />
        {rightAction ? <View style={styles.inputRight}>{rightAction}</View> : null}
      </View>
      {error ? <Text style={[styles.fieldError, { color: palette.danger }]}>{error}</Text> : null}
    </View>
  );
}

interface InlineBannerProps {
  tone: 'error' | 'success' | 'info' | 'warning';
  message: string;
}

export function InlineBanner({ tone, message }: InlineBannerProps) {
  const palette = usePalette();

  const config: Record<InlineBannerProps['tone'], { bg: string; color: string; icon: IconName }> = {
    error: {
      bg: palette.dangerSoft,
      color: palette.danger,
      icon: 'alert-circle-outline',
    },
    success: {
      bg: palette.accentSoft,
      color: palette.accent,
      icon: 'checkmark-circle-outline',
    },
    info: {
      bg: palette.primarySoft,
      color: palette.primary,
      icon: 'information-circle-outline',
    },
    warning: {
      bg: palette.warningSoft,
      color: palette.warning,
      icon: 'warning-outline',
    },
  };

  const current = config[tone];

  return (
    <View style={[styles.banner, { backgroundColor: current.bg, borderColor: current.color }]}>
      <Ionicons name={current.icon} size={18} color={current.color} style={styles.bannerIcon} />
      <Text style={[styles.bannerText, { color: current.color }]}>{message}</Text>
    </View>
  );
}

interface PrimaryButtonProps {
  label: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  icon?: IconName;
  variant?: 'primary' | 'secondary' | 'danger';
}

export function PrimaryButton({
  label,
  onPress,
  loading = false,
  disabled = false,
  icon,
  variant = 'primary',
}: PrimaryButtonProps) {
  const palette = usePalette();
  const isInactive = disabled || loading;

  const bg =
    variant === 'danger'
      ? palette.dangerSoft
      : variant === 'secondary'
        ? palette.surfaceMuted
        : palette.primary;
  const pressedBg =
    variant === 'danger'
      ? palette.dangerSoft
      : variant === 'secondary'
        ? palette.border
        : palette.primaryPressed;
  const fg =
    variant === 'danger'
      ? palette.danger
      : variant === 'secondary'
        ? palette.text
        : palette.primaryText;

  return (
    <Pressable
      onPress={onPress}
      disabled={isInactive}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: pressed && !isInactive ? pressedBg : bg,
          borderColor:
            variant === 'danger'
              ? palette.danger
              : variant === 'secondary'
                ? palette.borderStrong
                : palette.border,
          borderWidth: variant === 'primary' ? 0 : StyleSheet.hairlineWidth,
          opacity: isInactive ? 0.65 : pressed ? 0.92 : 1,
        },
      ]}>
      {loading ? (
        <ActivityIndicator size="small" color={fg} />
      ) : (
        <View style={styles.buttonContent}>
          {icon ? <Ionicons name={icon} size={18} color={fg} /> : null}
          <Text style={[styles.buttonText, { color: fg }]}>{label}</Text>
        </View>
      )}
    </Pressable>
  );
}

export function RoleBadge({ role }: { role: UserRole }) {
  const palette = usePalette();
  const meta = getRoleMeta(role, palette);

  return (
    <View style={[styles.roleBadge, { backgroundColor: meta.bg }]}>
      <Ionicons name={meta.icon} size={13} color={meta.color} />
      <Text style={[styles.roleBadgeText, { color: meta.color }]}>{meta.label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  authScroll: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 18,
  },
  authCard: {
    width: '100%',
    maxWidth: 460,
    borderRadius: 20,
    borderWidth: 1,
    padding: Platform.OS === 'web' ? 32 : 22,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.08,
    shadowRadius: 24,
    elevation: 4,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 24,
  },
  brandIdentity: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  brandBadge: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandName: {
    fontSize: 19,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  brandTagline: {
    fontSize: 12,
    fontWeight: '500',
    marginTop: 1,
  },
  authHeadingBlock: {
    marginBottom: 22,
    gap: 6,
  },
  authTitle: {
    fontSize: 26,
    fontWeight: '700',
    letterSpacing: -0.5,
  },
  authSubtitle: {
    fontSize: 14,
    lineHeight: 20,
  },
  authBody: {
    gap: 16,
  },
  authFooter: {
    marginTop: 22,
    paddingTop: 18,
    alignItems: 'center',
  },
  fieldGroup: {
    gap: 6,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    minHeight: 48,
    paddingHorizontal: 12,
  },
  inputIcon: {
    marginRight: 10,
  },
  input: {
    flex: 1,
    fontSize: 15,
    paddingVertical: Platform.OS === 'ios' ? 12 : 10,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : {}),
  },
  inputRight: {
    marginLeft: 8,
  },
  fieldError: {
    fontSize: 12,
    fontWeight: '500',
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
  },
  bannerIcon: {
    marginTop: 1,
  },
  bannerText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '500',
  },
  button: {
    minHeight: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  buttonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  buttonText: {
    fontSize: 15,
    fontWeight: '600',
  },
  roleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    gap: 5,
  },
  roleBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
});
