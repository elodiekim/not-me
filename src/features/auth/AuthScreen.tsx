import { FontAwesome6 } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Image, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Input } from '../../components/ui';
import { COLORS } from '../../constants/colors';
import { supabase } from '../../services/supabase';
import { EMAIL_TAKEN_ERROR, isEmailRegistered, looksLikeEmail } from './emailCheck';
import { exchangeGoogleCode, GoogleSignInCancelledError, signInWithGoogle } from './googleAuth';
import { MIN_PASSWORD_LENGTH, PASSWORD_TOO_SHORT_ERROR } from './password';

type AuthMode = 'sign-in' | 'sign-up';

// Lenient phone check — digits plus common separators, at least 7 chars.
// We only guard against obvious typos, not validate real numbers.
const PHONE_PATTERN = /^[0-9+\-\s()]{7,}$/;

// Public on purpose, same reasoning as notme-admin's demo.admin@notme.app:
// the portfolio site links here with ?demo=1 so a visitor lands on a
// pre-filled sign-in form instead of a dead end with no account to use —
// but they still have to tap Sign In themselves, no auto-login. Unlike the
// admin demo account, this one isn't read-only (it needs to actually create
// and complete missions), so its safety comes from being tightly scoped
// data (a pg_cron job only ever touches this one requester_id — see
// 0033_demo_mission_bot.sql) rather than a write-blocking RLS policy.
const DEMO_USER_CREDENTIALS = { email: 'demo.user.notme@gmail.com', password: 'notme-demo-1234' };

export function AuthScreen() {
  const router = useRouter();
  const { code: googleCode, demo } = useLocalSearchParams<{ code?: string; demo?: string }>();
  const isDemo = demo === '1';
  const [mode, setMode] = useState<AuthMode>('sign-in');
  const [name, setName] = useState('');
  const [email, setEmail] = useState(isDemo ? DEMO_USER_CREDENTIALS.email : '');
  const [password, setPassword] = useState(isDemo ? DEMO_USER_CREDENTIALS.password : '');
  const [passwordConfirm, setPasswordConfirm] = useState('');
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  // Checked when the email field loses focus, so a taken address is caught before
  // the rest of the form is filled in rather than on submit.
  const [emailTaken, setEmailTaken] = useState(false);
  // Web's Google flow is a full-page redirect (see googleAuth.ts), not the
  // native openAuthSessionAsync popup, so it lands back here with ?code= in
  // the URL instead of resolving in a function call. handledRef survives
  // React StrictMode's dev double-invoke so the one-time code isn't exchanged
  // twice; the effect fires once whether or not a code is even present.
  const handledGoogleCodeRef = useRef(false);

  useEffect(() => {
    if (!googleCode || handledGoogleCodeRef.current) return;
    handledGoogleCodeRef.current = true;
    let cancelled = false;

    setGoogleLoading(true);
    exchangeGoogleCode(googleCode)
      .catch(() => {
        if (!cancelled) {
          setError(
            'Something went wrong. Please try again.\n문제가 발생했어요. 다시 시도해주세요.',
          );
        }
      })
      .finally(() => {
        // Deliberately no router.replace here, on success or failure: on
        // success, navigating to the exact same route remounted this screen
        // and wiped state before AuthGate's own session-driven redirect to
        // '/' ever got a chance to fire — the actual bug behind "still on
        // sign-in after picking a Google account". On failure it also wiped
        // the error message we just set, above. The stale ?code= left in the
        // URL on failure is inert (single-use, already rejected) and harmless.
        if (!cancelled) setGoogleLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [googleCode]);

  const isSignUp = mode === 'sign-up';
  const passwordsMatch = password === passwordConfirm;
  const phoneValid = PHONE_PATTERN.test(phone.trim());
  // Only surface these once the user has typed, so the form isn't red on open.
  const passwordMismatchError =
    isSignUp && passwordConfirm.length > 0 && !passwordsMatch
      ? "Passwords don't match.\n비밀번호가 일치하지 않아요."
      : undefined;
  // Sign-up only: sign-in enters an existing password, so length isn't ours to police.
  const passwordTooShortError =
    isSignUp && password.length > 0 && password.length < MIN_PASSWORD_LENGTH
      ? PASSWORD_TOO_SHORT_ERROR
      : undefined;
  const phoneError =
    isSignUp && phone.length > 0 && !phoneValid
      ? "That phone number doesn't look right.\n휴대전화 번호를 확인해주세요."
      : undefined;

  const handleEmailBlur = async () => {
    if (!isSignUp || !looksLikeEmail(email)) return;
    setEmailTaken(await isEmailRegistered(email));
  };

  // Editing the address invalidates whatever the last check said.
  const handleEmailChange = (value: string) => {
    setEmail(value);
    setEmailTaken(false);
  };

  const canSubmit =
    email.length > 0 &&
    password.length > 0 &&
    (!isSignUp ||
      (!emailTaken &&
        name.length > 0 &&
        password.length >= MIN_PASSWORD_LENGTH &&
        passwordConfirm.length > 0 &&
        passwordsMatch &&
        phoneValid));

  const toggleMode = () => {
    setError(null);
    setMessage(null);
    setPasswordConfirm('');
    setPhone('');
    setEmailTaken(false);
    setMode(isSignUp ? 'sign-in' : 'sign-up');
  };

  const handleSubmit = async () => {
    setError(null);
    setMessage(null);
    setLoading(true);

    try {
      if (isSignUp) {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { name, phone: phone.trim() } },
        });
        if (signUpError) throw signUpError;

        // How Supabase reports "this email already has an account" depends on
        // whether email confirmation is switched on, so both shapes have to be
        // handled or the message breaks the next time that setting is flipped.
        //
        // Confirmation ON: 200 with a decoy user and even a confirmation_sent_at,
        // while no mail is sent at all — deliberate, so nobody can probe which
        // emails are registered, but it left the real case indistinguishable from
        // success and people sat waiting for a mail that was never coming. An
        // empty identities array is what gives it away.
        //
        // Confirmation OFF: a plain user_already_exists error, handled in catch.
        if (data.user && data.user.identities?.length === 0) {
          setEmailTaken(true);
          return;
        }

        if (!data.session) {
          setMessage(
            'Check your email to confirm your account.\n이메일을 확인해서 계정을 인증해주세요.',
          );
        }
      } else {
        const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
        if (signInError) throw signInError;
      }
    } catch (err) {
      const code = (err as { code?: string } | null)?.code;
      if (code === 'invalid_credentials') {
        setError(
          "That email or password doesn't look right.\n이메일 또는 비밀번호를 확인해주세요.",
        );
      } else if (code === 'user_already_exists') {
        // Surfaced on the email field rather than as a form error, so the message
        // lands in the same place whether it came from the blur check or from here.
        setEmailTaken(true);
      } else {
        setError('Something went wrong. Please try again.\n문제가 발생했어요. 다시 시도해주세요.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    setMessage(null);
    setGoogleLoading(true);
    try {
      await signInWithGoogle();
      // No further action needed here: the session change flows through
      // useAuthStore's onAuthStateChange listener, and AuthGate redirects
      // away from this screen on its own once session is set.
    } catch (err) {
      if (!(err instanceof GoogleSignInCancelledError)) {
        setError('Something went wrong. Please try again.\n문제가 발생했어요. 다시 시도해주세요.');
      }
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top']}>
      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          justifyContent: 'center',
          paddingHorizontal: 24,
          paddingVertical: 32,
          gap: 24,
        }}
        keyboardShouldPersistTaps="handled"
      >
        <View className="items-center gap-3">
          <Image
            source={require('../../../assets/logo/brand-logo.png')}
            style={{ width: 164, height: 55 }}
            resizeMode="contain"
          />
          <View className="items-center gap-1">
            <Text className="text-2xl font-sans-bold text-text-primary">
              {isSignUp ? 'Create your account' : 'Welcome back'}
            </Text>
            <Text className="text-center text-sm text-text-secondary">
              {isDemo
                ? 'Demo account filled in — just tap Sign In.\n데모 계정이 채워져 있어요 — Sign In만 눌러주세요.'
                : isSignUp
                  ? '계정을 만들어주세요'
                  : '다시 만나서 반가워요'}
            </Text>
          </View>
        </View>

        <View className="gap-4">
          {isSignUp && (
            <Input label="Name" placeholder="Your name" value={name} onChangeText={setName} />
          )}
          <Input
            label="Email"
            placeholder="you@example.com"
            autoCapitalize="none"
            keyboardType="email-address"
            value={email}
            onChangeText={handleEmailChange}
            onBlur={handleEmailBlur}
            error={emailTaken ? EMAIL_TAKEN_ERROR : undefined}
          />
          {isSignUp && (
            <Input
              label="Phone"
              placeholder="010-1234-5678"
              keyboardType="phone-pad"
              value={phone}
              onChangeText={setPhone}
              error={phoneError}
            />
          )}
          <Input
            label="Password"
            placeholder="••••••••"
            secureTextEntry
            value={password}
            onChangeText={setPassword}
            error={passwordTooShortError ?? error ?? undefined}
          />
          {!isSignUp && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Forgot password?"
              onPress={() => router.push('/forgot-password')}
            >
              <Text className="text-center text-sm text-text-secondary">
                Forgot password? · 비밀번호를 잊으셨나요?
              </Text>
            </Pressable>
          )}
          {isSignUp && (
            <Input
              label="Confirm Password"
              placeholder="••••••••"
              secureTextEntry
              value={passwordConfirm}
              onChangeText={setPasswordConfirm}
              error={passwordMismatchError}
            />
          )}
          {message && <Text className="text-xs text-text-secondary">{message}</Text>}
        </View>

        <Button
          label={isSignUp ? 'Sign Up' : 'Sign In'}
          variant="primary"
          loading={loading}
          disabled={!canSubmit || googleLoading}
          onPress={handleSubmit}
        />

        <View className="flex-row items-center gap-3">
          <View className="h-px flex-1 bg-surface" />
          <Text className="font-sans text-xs text-text-secondary">or · 또는</Text>
          <View className="h-px flex-1 bg-surface" />
        </View>

        <View className="gap-3">
          {/* Placeholder only — disabled until an Apple Developer account
              exists to register Sign in with Apple against (see TODO.md).
              Listed above Google per Apple's own guideline (HIG 4.8): when
              other social sign-in options are offered, Sign in with Apple
              should be at least as prominent, not below them. */}
          <Button
            label="Continue with Apple"
            variant="secondary"
            disabled
            // FontAwesome6's apple glyph sits smaller within its own box than
            // google's does — same size prop renders visibly smaller, so this
            // needs a larger number to actually look the same size next to it.
            icon={<FontAwesome6 name="apple" brand size={18} color={COLORS.textPrimary} />}
          />
          <Button
            label="Continue with Google"
            variant="secondary"
            loading={googleLoading}
            disabled={loading || googleLoading}
            onPress={handleGoogleSignIn}
            icon={<FontAwesome6 name="google" brand size={14} color={COLORS.textPrimary} />}
          />

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              isSignUp ? 'Already have an account? Sign In' : "Don't have an account? Sign Up"
            }
            onPress={toggleMode}
          >
            <Text className="text-center text-sm text-text-secondary">
              {isSignUp ? (
                <>
                  Already have an account?{' '}
                  <Text className="font-sans-semibold text-primary">Sign In</Text>
                </>
              ) : (
                <>
                  Don&apos;t have an account?{' '}
                  <Text className="font-sans-semibold text-primary">Sign Up</Text>
                </>
              )}
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
