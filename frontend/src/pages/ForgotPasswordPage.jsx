import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, KeyRound, Mail, Sparkles } from 'lucide-react';
import api from '../services/api';
import { useToast } from '../context/ToastContext';
import { PageTransition } from '../components/MotionPrimitives';

export default function ForgotPasswordPage() {
  const { addToast } = useToast();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [step, setStep] = useState('email');
  const [deliveryChannel, setDeliveryChannel] = useState('email');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const requestCode = async (event) => {
    event.preventDefault();
    setLoading(true);
    setError('');
    try {
      const { data } = await api.post('/auth/password-reset/', { email: email.trim() });
      setDeliveryChannel(data.delivery_channel || 'email');
      if (data.delivery_channel === 'unavailable') {
        setError(data.detail);
        return;
      }
      setStep('code');
      addToast(data.detail, 'info');
    } catch (requestError) {
      setError(
        requestError.response?.data?.detail
          || 'Could not request a verification code. Check your connection and try again.',
      );
    } finally {
      setLoading(false);
    }
  };

  const resetPassword = async (event) => {
    event.preventDefault();
    setLoading(true);
    setError('');
    try {
      const { data } = await api.post('/auth/password-reset/confirm/', {
        email: email.trim(),
        code: code.trim(),
        password,
        confirm_password: confirmPassword,
      });
      addToast(data.detail, 'success');
      navigate('/login');
    } catch (resetError) {
      const response = resetError.response?.data;
      setError(
        response?.detail
          || response?.code?.[0]
          || response?.password?.[0]
          || response?.confirm_password?.[0]
          || 'Could not reset the password. Request a new code and try again.',
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <PageTransition className="min-h-[82vh] flex items-center justify-center bg-[#FFF9F5] px-4 py-12">
      <div className="w-full max-w-md space-y-6 rounded-[2rem] border border-neutral-100 bg-white p-8 shadow-xl">
        <div className="text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FF5A1F] text-white shadow-md shadow-[#FF5A1F]/25">
            <Sparkles className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-extrabold text-[#141414]">Reset your password</h1>
          <p className="mt-2 text-sm leading-6 text-neutral-500">
            {step === 'email'
              ? 'Enter your account email and we’ll send a one-time verification code.'
              : deliveryChannel === 'console'
                ? 'Check the Django backend terminal for the six-digit verification code.'
                : `Enter the six-digit code sent to ${email}.`}
          </p>
        </div>

        {step === 'email' ? (
          <form onSubmit={requestCode} className="space-y-4">
            <label className="block text-xs font-bold text-neutral-600">
              Email address
              <span className="relative mt-1 block">
                <Mail className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                <input
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-2xl border border-neutral-200 bg-neutral-50 py-3 pl-10 pr-4 text-sm outline-none focus:border-[#FF5A1F]"
                />
              </span>
            </label>
            {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-2xl bg-[#FF5A1F] py-3.5 text-sm font-bold text-white transition hover:bg-[#E04810] disabled:opacity-60"
            >
              {loading ? 'Sending code…' : 'Email me a verification code'}
            </button>
          </form>
        ) : (
          <form onSubmit={resetPassword} className="space-y-4">
            <div className="flex items-center justify-between rounded-xl bg-neutral-50 px-3 py-2 text-xs">
              <span className="truncate font-semibold text-neutral-700">{email}</span>
              <button
                type="button"
                onClick={() => { setStep('email'); setError(''); }}
                className="ml-3 shrink-0 font-bold text-[#FF5A1F] hover:underline"
              >
                Change
              </button>
            </div>
            <label className="block text-xs font-bold text-neutral-600">
              Email verification code
              <span className="relative mt-1 block">
                <KeyRound className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  required
                  value={code}
                  onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="6-digit code"
                  className="w-full rounded-2xl border border-neutral-200 bg-neutral-50 py-3 pl-10 pr-4 text-center font-mono text-lg tracking-[0.3em] outline-none focus:border-[#FF5A1F]"
                />
              </span>
            </label>
            <label className="block text-xs font-bold text-neutral-600">
              New password
              <input
                type="password"
                autoComplete="new-password"
                minLength={8}
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="mt-1 w-full rounded-2xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-sm outline-none focus:border-[#FF5A1F]"
              />
            </label>
            <label className="block text-xs font-bold text-neutral-600">
              Confirm new password
              <input
                type="password"
                autoComplete="new-password"
                minLength={8}
                required
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                className="mt-1 w-full rounded-2xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-sm outline-none focus:border-[#FF5A1F]"
              />
            </label>
            {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-2xl bg-[#FF5A1F] py-3.5 text-sm font-bold text-white transition hover:bg-[#E04810] disabled:opacity-60"
            >
              {loading ? 'Updating password…' : 'Verify code and reset password'}
            </button>
          </form>
        )}

        <div className="space-y-3 text-center">
          <p className="text-xs leading-5 text-neutral-500">
            {deliveryChannel === 'console'
              ? 'Email is not configured on this server, so no message was sent. Configure SMTP to receive codes by email.'
              : deliveryChannel === 'unavailable'
                ? 'Google-only accounts should sign in with Google instead.'
                : 'Check your inbox and spam folder. Google-only accounts should sign in with Google instead.'}
          </p>
          <p className="text-xs text-neutral-500">
            Signed up with Google? Use <Link to="/login" className="font-bold text-[#FF5A1F] hover:underline">Continue with Google</Link>.
          </p>
          <Link to="/login" className="inline-flex items-center gap-1.5 text-xs font-bold text-neutral-600 hover:text-[#FF5A1F]">
            <ArrowLeft className="h-3.5 w-3.5" /> Back to sign in
          </Link>
        </div>
      </div>
    </PageTransition>
  );
}
