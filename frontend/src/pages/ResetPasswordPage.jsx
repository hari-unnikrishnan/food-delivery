import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useToast } from '../context/ToastContext';
import api from '../services/api';
import { PageTransition } from '../components/MotionPrimitives';

export default function ResetPasswordPage() {
  const { uidb64, token } = useParams();
  const { addToast } = useToast();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const { data } = await api.post(
        `/auth/password-reset/${encodeURIComponent(uidb64)}/${encodeURIComponent(token)}/`,
        { password, confirm_password: confirmPassword },
      );
      addToast(data.detail, 'success');
      navigate('/login');
    } catch (err) {
      const responseData = err.response?.data;
      const message = responseData?.detail
        || responseData?.password?.[0]
        || responseData?.confirm_password?.[0]
        || 'Could not reset the password. Please request a new link.';
      setError(message);
      addToast(message, 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <PageTransition className="min-h-[82vh] flex items-center justify-center bg-[#FFF9F5] px-4 py-12">
      <div className="w-full max-w-md space-y-6 rounded-[2rem] border border-neutral-100 bg-white p-8 shadow-xl">
        <div className="text-center">
          <h1 className="text-2xl font-extrabold text-[#141414]">Choose a new password</h1>
          <p className="mt-2 text-sm text-neutral-500">Enter and confirm your new account password.</p>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <label className="block text-xs font-bold text-neutral-600">
            New password
            <input
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 w-full rounded-2xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-sm outline-none focus:border-[#FF5A1F]"
            />
          </label>
          <label className="block text-xs font-bold text-neutral-600">
            Confirm new password
            <input
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="mt-1 w-full rounded-2xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-sm outline-none focus:border-[#FF5A1F]"
            />
          </label>
          {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-2xl bg-[#FF5A1F] py-3.5 text-sm font-bold text-white transition hover:bg-[#E04810] disabled:opacity-60"
          >
            {loading ? 'Updating password...' : 'Reset password'}
          </button>
        </form>
        <p className="text-center text-xs text-neutral-500">
          Return to <Link to="/login" className="font-bold text-[#FF5A1F] hover:underline">Sign In</Link>
        </p>
      </div>
    </PageTransition>
  );
}
