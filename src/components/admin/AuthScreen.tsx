import { FormEvent, useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  RefreshCw,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import type { AuthSession, Language } from '../../types';
import { apiRequest, setAuthToken } from '../../lib/api';
import { ADMIN_TEXT } from './adminI18n';

interface AuthScreenProps {
  lang: Language;
  initialized: boolean;
  brandName: string;
  brandNameBn: string;
  onLanguageChange: (lang: Language) => void;
  onAuthSuccess: (session: AuthSession) => void;
  onBackToStore: () => void;
}

type AuthMode = 'login' | 'register' | 'otp_request' | 'otp_verify' | 'forgot' | 'reset';

interface CaptchaPayload {
  captchaId: string;
  imageDataUrl: string;
  expiresInSeconds: number;
}

export function AuthScreen({
  lang,
  initialized,
  brandName,
  brandNameBn,
  onLanguageChange,
  onAuthSuccess,
  onBackToStore,
}: AuthScreenProps) {
  const [mode, setMode] = useState<AuthMode>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Server-side CAPTCHA state
  const [captchaId, setCaptchaId] = useState('');
  const [captchaImg, setCaptchaImg] = useState('');
  const [captchaAnswer, setCaptchaAnswer] = useState('');
  const [captchaLoading, setCaptchaLoading] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const t = ADMIN_TEXT[lang];
  const isSetup = !initialized;
  const needsCaptcha =
    !isSetup && (mode === 'login' || mode === 'register' || mode === 'otp_request');

  const fetchCaptcha = useCallback(async () => {
    setCaptchaLoading(true);
    setCaptchaAnswer('');
    try {
      const data = await apiRequest<CaptchaPayload>('/api/auth/captcha');
      setCaptchaId(data.captchaId);
      setCaptchaImg(data.imageDataUrl);
    } catch {
      setCaptchaId('');
      setCaptchaImg('');
    } finally {
      setCaptchaLoading(false);
    }
  }, []);

  useEffect(() => {
    if (needsCaptcha) {
      fetchCaptcha();
    }
  }, [needsCaptcha, mode, fetchCaptcha]);

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setError(null);
    setInfoMsg(null);
    setCaptchaAnswer('');
    if (next === 'otp_request') {
      setOtpCode('');
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setError(null);
    setInfoMsg(null);

    if (needsCaptcha && (!captchaId || captchaAnswer.trim().length < 4)) {
      setError(t.captchaRequired);
      return;
    }

    // Forgot password request
    if (!isSetup && mode === 'forgot') {
      setLoading(true);
      try {
        const res = await apiRequest<{ ok: boolean; message: string }>(
          '/api/auth/forgot-password',
          {
            method: 'POST',
            body: JSON.stringify({ email: email.trim() }),
          }
        );
        setInfoMsg(res.message);
        setMode('reset');
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to request reset code.');
      } finally {
        setLoading(false);
      }
      return;
    }

    // Reset password confirm
    if (!isSetup && mode === 'reset') {
      if (password.length < 8) {
        setError(t.passwordShort);
        return;
      }
      if (password !== confirmPassword) {
        setError(t.passwordMismatch);
        return;
      }
      setLoading(true);
      try {
        const res = await apiRequest<{ ok: boolean; message: string }>(
          '/api/auth/reset-password',
          {
            method: 'POST',
            body: JSON.stringify({
              email: email.trim(),
              code: resetCode.trim(),
              newPassword: password,
            }),
          }
        );
        setResetCode('');
        setPassword('');
        setConfirmPassword('');
        setMode('login');
        setInfoMsg(res.message);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to reset password.');
      } finally {
        setLoading(false);
      }
      return;
    }

    // Passwordless login OTP request (requires CAPTCHA)
    if (!isSetup && mode === 'otp_request') {
      setLoading(true);
      try {
        const res = await apiRequest<{ ok: boolean; message: string }>(
          '/api/auth/login/otp/request',
          {
            method: 'POST',
            body: JSON.stringify({
              email: email.trim(),
              captchaId,
              captchaAnswer: captchaAnswer.trim(),
            }),
          }
        );
        setInfoMsg(res.message);
        setOtpCode('');
        setMode('otp_verify');
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to request OTP.');
        fetchCaptcha();
      } finally {
        setLoading(false);
      }
      return;
    }

    // Passwordless login OTP verify
    if (!isSetup && mode === 'otp_verify') {
      setLoading(true);
      try {
        const result = await apiRequest<{
          token: string;
          user: AuthSession['user'];
          permissions: AuthSession['permissions'];
        }>('/api/auth/login/otp/verify', {
          method: 'POST',
          body: JSON.stringify({
            email: email.trim(),
            otp: otpCode.trim(),
          }),
        });
        setOtpCode('');
        setAuthToken(result.token);
        onAuthSuccess({ user: result.user, permissions: result.permissions });
      } catch (err) {
        setError(err instanceof Error ? err.message : 'OTP verification failed.');
      } finally {
        setLoading(false);
      }
      return;
    }

    if ((isSetup || mode === 'register') && password.length < 8) {
      setError(t.passwordShort);
      return;
    }
    if ((isSetup || mode === 'register') && password !== confirmPassword) {
      setError(t.passwordMismatch);
      return;
    }

    setLoading(true);
    try {
      const endpoint = isSetup
        ? '/api/auth/setup'
        : mode === 'register'
          ? '/api/auth/register'
          : '/api/auth/login';

      const body = isSetup
        ? { name: name.trim(), email: email.trim(), password }
        : mode === 'register'
          ? {
              name: name.trim(),
              email: email.trim(),
              password,
              captchaId,
              captchaAnswer: captchaAnswer.trim(),
            }
          : {
              email: email.trim(),
              password,
              captchaId,
              captchaAnswer: captchaAnswer.trim(),
            };

      const result = await apiRequest<{
        token: string;
        user: AuthSession['user'];
        permissions: AuthSession['permissions'];
      }>(endpoint, {
        method: 'POST',
        body: JSON.stringify(body),
      });

      setAuthToken(result.token);
      onAuthSuccess({ user: result.user, permissions: result.permissions });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
      if (needsCaptcha) {
        fetchCaptcha();
      }
    } finally {
      setLoading(false);
    }
  };

  const title = isSetup
    ? t.authSetupTitle
    : mode === 'register'
      ? t.authRegisterTitle
      : mode === 'otp_request'
        ? t.otpTitle
        : mode === 'otp_verify'
          ? t.otpVerifyTitle
          : mode === 'forgot'
            ? t.forgotTitle
            : mode === 'reset'
              ? t.resetTitle
              : t.authLoginTitle;

  const subtitle = isSetup
    ? t.authSetupSubtitle
    : mode === 'register'
      ? t.authRegisterSubtitle
      : mode === 'otp_request'
        ? t.otpSubtitle
        : mode === 'otp_verify'
          ? t.otpVerifySubtitle
          : mode === 'forgot'
            ? t.forgotSubtitle
            : mode === 'reset'
              ? t.resetSubtitle
              : t.authLoginSubtitle;

  const isSignInFamily = mode === 'login' || mode === 'otp_request' || mode === 'otp_verify';

  return (
    <div className="min-h-screen bg-light-surface text-light-on-surface flex flex-col">
      <header className="border-b border-light-outline-variant bg-light-surface-container-lowest">
        <div className="max-w-[1280px] mx-auto px-4 md:px-8 h-16 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onBackToStore}
            className="inline-flex items-center gap-2 font-body text-label-lg text-light-on-surface-variant hover:text-light-primary transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
            <span className="whitespace-nowrap">{t.backToStore}</span>
          </button>

          <div
            className="inline-flex items-center rounded-full border border-light-outline-variant bg-light-surface p-0.5"
            role="group"
            aria-label="Language switcher"
          >
            <button
              type="button"
              onClick={() => onLanguageChange('en')}
              className={`px-2.5 py-1 rounded-full font-body text-label-sm transition-colors cursor-pointer ${
                lang === 'en'
                  ? 'bg-light-primary text-light-on-primary'
                  : 'text-light-on-surface-variant hover:text-light-on-surface'
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => onLanguageChange('bn')}
              className={`px-2.5 py-1 rounded-full font-body text-label-sm transition-colors cursor-pointer ${
                lang === 'bn'
                  ? 'bg-light-primary text-light-on-primary'
                  : 'text-light-on-surface-variant hover:text-light-on-surface'
              }`}
            >
              বাংলা
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-7 md:p-9 flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <div className="flex items-baseline gap-2">
              <span className="font-headline text-title-lg tracking-wider text-light-primary">
                {brandName}
              </span>
              <span className="font-body text-label-sm text-light-on-surface-variant">
                {brandNameBn}
              </span>
            </div>

            {isSetup && (
              <div className="inline-flex items-center gap-1.5 self-start text-light-on-tertiary-container bg-light-tertiary-container px-3 py-1 rounded-full font-body text-label-sm mt-1">
                <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{lang === 'en' ? 'First-Time Setup' : 'প্রথমবার সেট আপ'}</span>
              </div>
            )}

            {(mode === 'forgot' || mode === 'reset') && !isSetup && (
              <div className="inline-flex items-center gap-1.5 self-start text-light-primary bg-light-surface-container px-3 py-1 rounded-full font-body text-label-sm mt-1">
                <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.forgotTitle}</span>
              </div>
            )}

            <h1 className="font-headline text-headline-md text-light-on-surface mt-1">{title}</h1>
            <p className="font-body text-body-md text-light-on-surface-variant leading-relaxed">
              {subtitle}
            </p>
          </div>

          {!isSetup && (isSignInFamily || mode === 'register') && (
            <div className="grid grid-cols-2 p-1 rounded-full bg-light-surface-container border border-light-outline-variant">
              <button
                type="button"
                onClick={() => switchMode('login')}
                className={`py-2 rounded-full font-body text-label-lg transition-colors cursor-pointer ${
                  isSignInFamily
                    ? 'bg-light-primary text-light-on-primary'
                    : 'text-light-on-surface-variant hover:text-light-on-surface'
                }`}
              >
                {t.tabLogin}
              </button>
              <button
                type="button"
                onClick={() => switchMode('register')}
                className={`py-2 rounded-full font-body text-label-lg transition-colors cursor-pointer ${
                  mode === 'register'
                    ? 'bg-light-primary text-light-on-primary'
                    : 'text-light-on-surface-variant hover:text-light-on-surface'
                }`}
              >
                {t.tabRegister}
              </button>
            </div>
          )}

          {!isSetup && isSignInFamily && (
            <div
              className="grid grid-cols-2 gap-2"
              role="group"
              aria-label="Sign in method"
            >
              <button
                type="button"
                onClick={() => switchMode('login')}
                className={`inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg border font-body text-label-sm transition-colors cursor-pointer ${
                  mode === 'login'
                    ? 'border-light-primary bg-light-primary/8 text-light-primary font-medium'
                    : 'border-light-outline-variant bg-light-surface text-light-on-surface-variant hover:text-light-on-surface'
                }`}
              >
                <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.loginMethodPassword}</span>
              </button>
              <button
                type="button"
                onClick={() => switchMode('otp_request')}
                className={`inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg border font-body text-label-sm transition-colors cursor-pointer ${
                  mode === 'otp_request' || mode === 'otp_verify'
                    ? 'border-light-primary bg-light-primary/8 text-light-primary font-medium'
                    : 'border-light-outline-variant bg-light-surface text-light-on-surface-variant hover:text-light-on-surface'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.loginMethodOtp}</span>
              </button>
            </div>
          )}

          {infoMsg && (
            <div
              role="status"
              className="flex items-start gap-2 rounded-md bg-light-tertiary-container text-light-on-tertiary-container px-3.5 py-2.5 font-body text-label-sm leading-relaxed"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{infoMsg}</span>
            </div>
          )}

          {error && (
            <p
              role="alert"
              className="rounded-md bg-light-error-container text-light-on-error-container px-3.5 py-2.5 font-body text-label-sm"
            >
              {error}
            </p>
          )}

          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            {(isSetup || mode === 'register') && (
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="auth-name"
                  className="font-body text-label-sm text-light-on-surface-variant"
                >
                  {t.fullName}
                </label>
                <input
                  id="auth-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="rounded-md border border-light-outline-variant bg-light-surface px-3.5 py-2.5 font-body text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
                />
              </div>
            )}

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="auth-email"
                className="font-body text-label-sm text-light-on-surface-variant"
              >
                {t.email}
              </label>
              <input
                id="auth-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                readOnly={mode === 'otp_verify'}
                className="rounded-md border border-light-outline-variant bg-light-surface px-3.5 py-2.5 font-body text-body-md text-light-on-surface focus:border-light-primary focus:outline-none read-only:opacity-80"
              />
            </div>

            {!isSetup && mode === 'otp_verify' && (
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="auth-otp-code"
                  className="font-body text-label-sm text-light-on-surface-variant"
                >
                  {t.otpCodeLabel}
                </label>
                <input
                  id="auth-otp-code"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  required
                  autoFocus
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="123456"
                  className="rounded-md border border-light-outline-variant bg-light-surface px-3.5 py-2.5 font-mono text-title-md tracking-[0.25em] text-light-on-surface focus:border-light-primary focus:outline-none"
                />
              </div>
            )}

            {!isSetup && mode === 'reset' && (
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="auth-reset-code"
                  className="font-body text-label-sm text-light-on-surface-variant"
                >
                  {t.resetCodeLabel}
                </label>
                <input
                  id="auth-reset-code"
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  value={resetCode}
                  onChange={(e) => setResetCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="123456"
                  className="rounded-md border border-light-outline-variant bg-light-surface px-3.5 py-2.5 font-mono text-title-md tracking-[0.25em] text-light-on-surface focus:border-light-primary focus:outline-none"
                />
              </div>
            )}

            {(isSetup ||
              mode === 'login' ||
              mode === 'register' ||
              mode === 'reset') && (
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="auth-password"
                    className="font-body text-label-sm text-light-on-surface-variant"
                  >
                    {mode === 'reset' ? t.newPasswordLabel : t.password}
                  </label>
                  {!isSetup && mode === 'login' && (
                    <button
                      type="button"
                      onClick={() => switchMode('forgot')}
                      className="font-body text-label-sm text-light-primary hover:underline underline-offset-4 cursor-pointer"
                    >
                      {t.forgotPasswordLink}
                    </button>
                  )}
                </div>
                <div className="relative">
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete={
                      isSetup || mode === 'register' || mode === 'reset'
                        ? 'new-password'
                        : 'current-password'
                    }
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full rounded-md border border-light-outline-variant bg-light-surface pl-3.5 pr-11 py-2.5 font-body text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full hover:bg-light-surface-container text-light-on-surface-variant inline-flex items-center justify-center cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Eye className="w-4 h-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>
            )}

            {(isSetup || mode === 'register' || mode === 'reset') && (
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="auth-confirm"
                  className="font-body text-label-sm text-light-on-surface-variant"
                >
                  {t.confirmPassword}
                </label>
                <input
                  id="auth-confirm"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="rounded-md border border-light-outline-variant bg-light-surface px-3.5 py-2.5 font-body text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
                />
              </div>
            )}

            {needsCaptcha && (
              <div className="flex flex-col gap-2 rounded-lg border border-light-outline-variant bg-light-surface-container-low p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="auth-captcha"
                    className="font-body text-label-sm text-light-on-surface-variant"
                  >
                    {t.captchaLabel}
                  </label>
                  <button
                    type="button"
                    onClick={fetchCaptcha}
                    disabled={captchaLoading}
                    aria-label={t.captchaRefresh}
                    className="inline-flex items-center gap-1 font-body text-label-sm text-light-primary hover:underline underline-offset-4 disabled:opacity-50 cursor-pointer"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${captchaLoading ? 'animate-spin' : ''}`}
                      aria-hidden="true"
                    />
                    <span>{t.captchaRefresh}</span>
                  </button>
                </div>

                <div className="flex items-center gap-3">
                  <div className="shrink-0 w-[160px] h-[50px] rounded-md border border-light-outline-variant bg-[#F8ECEA] overflow-hidden flex items-center justify-center">
                    {captchaImg ? (
                      <img
                        src={captchaImg}
                        alt="Security CAPTCHA challenge"
                        className="w-full h-full object-contain select-none pointer-events-none"
                        draggable={false}
                      />
                    ) : (
                      <span className="font-mono text-mono-sm text-light-on-surface-variant">
                        ...
                      </span>
                    )}
                  </div>
                  <input
                    id="auth-captcha"
                    type="text"
                    required
                    autoComplete="off"
                    spellCheck={false}
                    maxLength={6}
                    value={captchaAnswer}
                    onChange={(e) =>
                      setCaptchaAnswer(
                        e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6)
                      )
                    }
                    placeholder={t.captchaPlaceholder}
                    className="flex-1 min-w-0 rounded-md border border-light-outline-variant bg-light-surface px-3 py-2.5 font-mono text-title-sm tracking-[0.2em] uppercase text-light-on-surface focus:border-light-primary focus:outline-none"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="mt-1 w-full py-3 px-6 rounded-full bg-light-primary text-light-on-primary hover:bg-light-primary-container disabled:opacity-60 font-body text-label-lg transition-colors cursor-pointer"
            >
              {loading
                ? t.processing
                : isSetup
                  ? t.setupBtn
                  : mode === 'register'
                    ? t.registerBtn
                    : mode === 'otp_request'
                      ? t.sendOtpBtn
                      : mode === 'otp_verify'
                        ? t.verifyOtpBtn
                        : mode === 'forgot'
                          ? t.sendCodeBtn
                          : mode === 'reset'
                            ? t.resetPasswordBtn
                            : t.loginBtn}
            </button>
          </form>

          {!isSetup && mode === 'otp_verify' && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-light-outline-variant text-label-sm">
              <button
                type="button"
                onClick={() => switchMode('otp_request')}
                className="text-light-primary hover:underline underline-offset-4 cursor-pointer"
              >
                {t.resendOtpLink}
              </button>
              <button
                type="button"
                onClick={() => switchMode('login')}
                className="text-light-on-surface-variant hover:text-light-primary hover:underline underline-offset-4 cursor-pointer"
              >
                {t.usePasswordLink}
              </button>
            </div>
          )}

          {!isSetup && (mode === 'forgot' || mode === 'reset') && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-light-outline-variant text-label-sm">
              <button
                type="button"
                onClick={() => switchMode('login')}
                className="text-light-on-surface-variant hover:text-light-primary hover:underline underline-offset-4 cursor-pointer"
              >
                {t.backToLogin}
              </button>
              {mode === 'forgot' && (
                <button
                  type="button"
                  onClick={() => switchMode('reset')}
                  className="text-light-primary hover:underline underline-offset-4 cursor-pointer"
                >
                  {t.haveCodeLink}
                </button>
              )}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
