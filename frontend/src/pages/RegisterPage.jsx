import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import GoogleSignInButton from '../components/GoogleSignInButton';
import { PageTransition } from '../components/MotionPrimitives';

function getPasswordStrength(pw) {
  let score = 0;
  if (pw.length >= 6) score += 1;
  if (pw.length >= 10) score += 1;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score += 1;
  if (/[0-9]/.test(pw) && /[^A-Za-z0-9]/.test(pw)) score += 1;
  const labels = ['Too Weak', 'Weak', 'Fair', 'Strong', 'Very Strong'];
  const colors = ['bg-red-500', 'bg-orange-500', 'bg-amber-500', 'bg-emerald-500', 'bg-emerald-600'];
  return { score, label: labels[score], color: colors[score] };
}

export default function RegisterPage() {
  const { register, login } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    full_name: '',
    username: '',
    email: '',
    phone: '',
    password: '',
    confirm_password: '',
  });
  const [showPw, setShowPw] = useState(false);
  const [terms, setTerms] = useState(false);
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);

  const strength = useMemo(() => getPasswordStrength(form.password), [form.password]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const nextErrors = {};
    if (!form.full_name.trim()) nextErrors.full_name = 'Full name is required.';
    if (!form.username.trim()) nextErrors.username = 'Username is required.';
    if (!form.email.trim()) nextErrors.email = 'Email is required.';
    if (form.password.length < 6) nextErrors.password = 'Password must be at least 6 characters.';
    if (form.password !== form.confirm_password) nextErrors.confirm_password = 'Passwords do not match.';
    if (!terms) nextErrors.terms = 'Please accept the terms and conditions.';

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      addToast(Object.values(nextErrors)[0], 'error');
      return;
    }

    setErrors({});
    setLoading(true);
    try {
      await register(form);
      try {
        const user = await login(form.username.trim(), form.password);
        addToast(`Account created. Welcome, ${user.first_name || user.username}!`);
        navigate('/');
      } catch {
        addToast('Account created, but automatic sign-in failed. Please sign in with your new account.', 'info');
        navigate('/login');
      }
    } catch (err) {
      const unavailableStatuses = [404, 502, 503, 504];
      const apiUnavailable = !err.response
        || unavailableStatuses.includes(err.response.status);
      if (apiUnavailable) {
        addToast('Could not reach the API. Check that the backend is deployed and accessible from this site.', 'error');
      } else {
        const data = err.response.data || {};
        const apiErrors = {};
        if (typeof data === 'object') {
          Object.entries(data).forEach(([key, value]) => {
            apiErrors[key] = Array.isArray(value) ? value[0] : String(value);
          });
        }
        setErrors(apiErrors);
        const message = (typeof data.detail === 'string' && data.detail)
          || Object.values(apiErrors)[0]
          || `Registration failed (HTTP ${err.response.status}).`;
        addToast(message, 'error');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <PageTransition className="min-h-[85vh] flex items-center justify-center px-4 py-12 bg-[#FFF9F5]">
      <div className="max-w-lg w-full bg-white rounded-[2rem] p-8 shadow-xl border border-neutral-100 space-y-6">
        <div className="text-center">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFF4EE] text-[#FF5A1F] text-xs font-bold mb-2">
            <ShieldCheck className="w-3.5 h-3.5" /> Customer Registration
          </div>
          <h1 className="text-2xl font-extrabold text-[#141414]">Create Your Account</h1>
          <p className="text-sm text-neutral-500 mt-1">Sign up to order from artisanal kitchens and track deliveries.</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <input
              required
              placeholder="Full Name"
              value={form.full_name}
              onChange={(e) => setForm({ ...form, full_name: e.target.value })}
              className="w-full px-4 py-3 rounded-2xl bg-neutral-50 border border-neutral-200 text-sm outline-none focus:border-[#FF5A1F]"
            />
            {errors.full_name && <p className="text-xs text-red-600 mt-1">{errors.full_name}</p>}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <input
                required
                placeholder="Username"
                value={form.username}
                onChange={(e) => setForm({ ...form, username: e.target.value })}
                className="w-full px-4 py-3 rounded-2xl bg-neutral-50 border border-neutral-200 text-sm outline-none focus:border-[#FF5A1F]"
              />
              {errors.username && <p className="text-xs text-red-600 mt-1">{errors.username}</p>}
            </div>
            <div>
              <input
                required
                type="email"
                placeholder="Email Address"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full px-4 py-3 rounded-2xl bg-neutral-50 border border-neutral-200 text-sm outline-none focus:border-[#FF5A1F]"
              />
              {errors.email && <p className="text-xs text-red-600 mt-1">{errors.email}</p>}
            </div>
          </div>

          <input
            placeholder="Phone Number"
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
            className="w-full px-4 py-3 rounded-2xl bg-neutral-50 border border-neutral-200 text-sm outline-none focus:border-[#FF5A1F]"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="relative">
              <input
                required
                type={showPw ? 'text' : 'password'}
                placeholder="Password"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                className="w-full px-4 pr-10 py-3 rounded-2xl bg-neutral-50 border border-neutral-200 text-sm outline-none focus:border-[#FF5A1F]"
              />
              <button
                type="button"
                onClick={() => setShowPw((s) => !s)}
                className="absolute right-3.5 top-3.5 text-neutral-400 hover:text-[#141414] cursor-pointer"
              >
                {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
              {errors.password && <p className="text-xs text-red-600 mt-1">{errors.password}</p>}
            </div>

            <div>
              <input
                required
                type={showPw ? 'text' : 'password'}
                placeholder="Confirm Password"
                value={form.confirm_password}
                onChange={(e) => setForm({ ...form, confirm_password: e.target.value })}
                className="w-full px-4 py-3 rounded-2xl bg-neutral-50 border border-neutral-200 text-sm outline-none focus:border-[#FF5A1F]"
              />
              {errors.confirm_password && <p className="text-xs text-red-600 mt-1">{errors.confirm_password}</p>}
            </div>
          </div>

          {form.password && (
            <div className="space-y-1">
              <div className="flex justify-between text-[11px] font-semibold text-neutral-500">
                <span>Password Strength</span>
                <span>{strength.label}</span>
              </div>
              <div className="h-1.5 rounded-full bg-neutral-100 overflow-hidden">
                <div className={`h-full transition-all ${strength.color}`} style={{ width: `${(strength.score / 4) * 100}%` }} />
              </div>
            </div>
          )}

          <label className="flex items-start gap-2.5 text-xs text-neutral-600 cursor-pointer">
            <input type="checkbox" checked={terms} onChange={(e) => setTerms(e.target.checked)} className="mt-0.5 accent-[#FF5A1F]" />
            <span>I agree to the ZestCraft Terms of Service and Privacy Policy.</span>
          </label>
          {errors.terms && <p className="text-xs text-red-600">{errors.terms}</p>}

          <button
            disabled={loading}
            className="w-full py-3.5 rounded-2xl bg-[#FF5A1F] hover:bg-[#E04810] disabled:opacity-60 text-white font-bold text-sm shadow-lg shadow-[#FF5A1F]/20 transition cursor-pointer"
          >
            {loading ? 'Creating account...' : 'Create Customer Account'}
          </button>
        </form>

        <div className="flex items-center gap-3">
          <div className="h-px bg-neutral-200 flex-1" />
          <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-400">OR</span>
          <div className="h-px bg-neutral-200 flex-1" />
        </div>

        <GoogleSignInButton label="Sign up with Google" />

        <p className="text-center text-xs text-neutral-500">
          Already have an account? <Link to="/login" className="text-[#FF5A1F] font-bold hover:underline">Sign In</Link>
        </p>
      </div>
    </PageTransition>
  );
}
