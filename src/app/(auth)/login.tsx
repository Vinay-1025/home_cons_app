import { router } from 'expo-router';
import { HardHat, Moon, Sun } from 'lucide-react-native';
import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppButton, AppCard, BodyText, FormField, SubtitleText, TitleText } from '../../components/ui';
import { apiClient, extractApiError } from '../../services/api';
import { API_ENDPOINTS } from '../../services/endpoints';
import { loginThunk, registerThunk } from '../../store/authSlice';
import { useAppDispatch } from '../../store/hooks';
import { useTheme } from '../../theme/ThemeProvider';

type AuthMode = 'login' | 'register' | 'forgot' | 'reset';

export default function LoginScreen() {
  const { theme, mode, toggleTheme } = useTheme();
  const dispatch = useAppDispatch();

  const [authMode, setAuthMode] = useState<AuthMode>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const handleSubmit = async () => {
    setError(null);
    setInfoMsg(null);
    setLoading(true);
    try {
      if (authMode === 'login') {
        await dispatch(loginThunk({ email: email.trim(), password })).unwrap();
        router.replace('/(tabs)/home');
      } else if (authMode === 'register') {
        if (name.trim().length < 2) throw new Error('Enter your full name');
        if (password.length < 8) throw new Error('Password must be at least 8 characters');
        await dispatch(
          registerThunk({
            name: name.trim(),
            email: email.trim(),
            password,
            phone: phone.trim() || undefined,
          })
        ).unwrap();
        router.replace('/(tabs)/home');
      } else if (authMode === 'forgot') {
        const res = await apiClient.post(API_ENDPOINTS.auth.forgotPassword, { email: email.trim() });
        const preview = res.data.data?.resetTokenPreview;
        setInfoMsg(
          preview
            ? `Reset code issued: ${preview}`
            : 'If an account exists, reset instructions were sent.'
        );
        if (preview) setResetToken(preview);
        setAuthMode('reset');
      } else if (authMode === 'reset') {
        await apiClient.post(API_ENDPOINTS.auth.resetPassword, {
          token: resetToken.trim(),
          newPassword: password,
        });
        setInfoMsg('Password updated. Please sign in with your new password.');
        setPassword('');
        setAuthMode('login');
      }
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          <View style={styles.topRow}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View
                style={[
                  styles.logoBox,
                  { backgroundColor: theme.colors.primarySoft, borderRadius: theme.radii.md },
                ]}
              >
                <HardHat size={24} color={theme.colors.primary} />
              </View>
              <View>
                <TitleText variant="sectionTitle">BuildLedger</TitleText>
                <SubtitleText small>Home Construction Manager</SubtitleText>
              </View>
            </View>
            <Pressable
              onPress={toggleTheme}
              style={{
                padding: 10,
                borderRadius: theme.radii.full,
                backgroundColor: theme.colors.secondaryBackground,
              }}
            >
              {mode === 'dark' ? (
                <Sun size={20} color={theme.colors.primary} />
              ) : (
                <Moon size={20} color={theme.colors.textPrimary} />
              )}
            </Pressable>
          </View>

          <AppCard style={{ marginTop: 16 }}>
            <TitleText variant="pageTitle" style={{ marginBottom: 4 }}>
              {authMode === 'login'
                ? 'Welcome back'
                : authMode === 'register'
                ? 'Create homeowner account'
                : authMode === 'forgot'
                ? 'Reset password'
                : 'Set new password'}
            </TitleText>
            <SubtitleText style={{ marginBottom: 18 }}>
              {authMode === 'login'
                ? 'Track every construction section, site diary, material bill, and payment.'
                : 'Your construction data is securely stored and offline-ready.'}
            </SubtitleText>

            {error ? (
              <View
                style={{
                  backgroundColor: theme.colors.errorSoft,
                  padding: 12,
                  borderRadius: theme.radii.md,
                  marginBottom: 14,
                }}
              >
                <BodyText style={{ color: theme.colors.error }}>{error}</BodyText>
              </View>
            ) : null}

            {infoMsg ? (
              <View
                style={{
                  backgroundColor: theme.colors.infoSoft,
                  padding: 12,
                  borderRadius: theme.radii.md,
                  marginBottom: 14,
                }}
              >
                <BodyText style={{ color: theme.colors.info }}>{infoMsg}</BodyText>
              </View>
            ) : null}

            {authMode === 'register' ? (
              <>
                <FormField
                  label="Full Name"
                  placeholder="Aarav Sharma"
                  value={name}
                  onChangeText={setName}
                />
                <FormField
                  label="Phone (Optional)"
                  placeholder="+91 98765 43210"
                  keyboardType="phone-pad"
                  value={phone}
                  onChangeText={setPhone}
                />
              </>
            ) : null}

            {authMode !== 'reset' ? (
              <FormField
                label="Email Address"
                placeholder="homeowner@example.com"
                autoCapitalize="none"
                keyboardType="email-address"
                value={email}
                onChangeText={setEmail}
              />
            ) : (
              <FormField
                label="Reset Code"
                placeholder="Paste reset token"
                autoCapitalize="none"
                value={resetToken}
                onChangeText={setResetToken}
              />
            )}

            {authMode !== 'forgot' ? (
              <FormField
                label={authMode === 'reset' ? 'New Password' : 'Password'}
                placeholder="Minimum 8 characters"
                secureTextEntry
                value={password}
                onChangeText={setPassword}
              />
            ) : null}

            <AppButton
              title={
                authMode === 'login'
                  ? 'Sign In'
                  : authMode === 'register'
                  ? 'Create Account'
                  : authMode === 'forgot'
                  ? 'Send Reset Code'
                  : 'Update Password'
              }
              loading={loading}
              onPress={handleSubmit}
              style={{ marginTop: 8 }}
            />

            <View style={styles.switchRow}>
              {authMode === 'login' ? (
                <>
                  <Pressable onPress={() => setAuthMode('register')}>
                    <BodyText variant="bodyMedium" style={{ color: theme.colors.primary }}>
                      Create an account
                    </BodyText>
                  </Pressable>
                  <Pressable onPress={() => setAuthMode('forgot')}>
                    <BodyText variant="bodyMedium" style={{ color: theme.colors.accent }}>
                      Forgot password?
                    </BodyText>
                  </Pressable>
                </>
              ) : (
                <Pressable onPress={() => setAuthMode('login')}>
                  <BodyText variant="bodyMedium" style={{ color: theme.colors.primary }}>
                    Back to Sign In
                  </BodyText>
                </Pressable>
              )}
            </View>
          </AppCard>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    padding: 20,
    justifyContent: 'center',
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  logoBox: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 18,
  },
});
