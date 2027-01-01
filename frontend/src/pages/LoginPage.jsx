import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Lock, Sparkles, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import GoogleSignInButton from '../components/GoogleSignInButton';
import { PageTransition } from '../components/MotionPrimitives';

export default function LoginPage() {
  const { login } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!username.trim() || !password) {
      addToast('Please enter both username and password.', 'error');
      return;
    }
    setLoading(true);
    try {
      const user = await login(username.trim(), password, rememberMe);
      addToast(`Welcome back, ${user.first_name || user.username}!`);
      if (user.role === 'admin') navigate('/admin/dashboard');
      else if (user.role === 'restaurant') navigate('/restaurant/dashboard');
      else if (user.role === 'delivery') navigate('/delivery/dashboard');
      else navigate('/');
    } catch (err) {
      const apiUnavailable = !err.response || [404, 502, 503, 504].includes(err.response.status);
      const message = err.response?.data?.detail
        || (apiUnavailable
          ? 'Could not reach the API. Check that the backend is deployed and accessible from this site.'
          : 'Invalid username or password.');
      addToast(message, 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <PageTransition className="min-h-[82vh] flex items-center justify-center px-4 py-12 bg-[#FFF9F5]">
      <div className="max-w-md w-full bg-white rounded-[2rem] p-8 shadow-xl border border-neutral-100 space-y-6">
        <div className="text-center">
          <div className="w-12 h-12 rounded-2xl bg-[#FF5A1F] text-white flex items-center justify-center mx-auto mb-3 shadow-md shadow-[#FF5A1F]/25">
            <Sparkles className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-extrabold text-[#141414]">Sign in to ZestCraft</h1>
          <p className="text-sm text-neutral-500 mt-1">Secure JWT authentication for customers & partners.</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="text-xs font-bold text-neutral-600">Email or Username</label>
            <div className="relative mt-1">
              <User className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Enter email or username"
                className="w-full pl-10 pr-4 py-3 rounded-2xl bg-neutral-50 border border-neutral-200 text-sm outline-none focus:border-[#FF5A1F]"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-neutral-600">Password</label>
            <div className="relative mt-1">
              <Lock className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                required
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                className="w-full pl-10 pr-11 py-3 rounded-2xl bg-neutral-50 border border-neutral-200 text-sm outline-none focus:border-[#FF5A1F]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((s) => !s)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-[#141414] cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            disabled={loading}
            className="w-full py-3.5 rounded-2xl bg-[#FF5A1F] hover:bg-[#E04810] disabled:opacity-60 text-white font-bold text-sm shadow-lg shadow-[#FF5A1F]/20 transition cursor-pointer"
          >
            {loading ? 'Signing in...' : 'Login'}
          </button>
        </form>

        <div className="flex items-center justify-between text-xs">
          <label className="flex items-center gap-2 font-medium text-neutral-600 cursor-pointer">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="accent-[#FF5A1F]"
            />
            Remember me
          </label>
          <Link to="/forgot-password" className="text-[#FF5A1F] font-semibold hover:underline">
            Forgot password?
          </Link>
        </div>

        <div className="flex items-center gap-3">
          <div className="h-px bg-neutral-200 flex-1" />
          <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-400">OR</span>
          <div className="h-px bg-neutral-200 flex-1" />
        </div>

        <GoogleSignInButton label="Continue with Google" />

        <p className="text-center text-xs text-neutral-500">
          Don&apos;t have an account? <Link to="/register" className="text-[#FF5A1F] font-bold hover:underline">Create Customer Account</Link>
        </p>
      </div>
    </PageTransition>
  );
}
