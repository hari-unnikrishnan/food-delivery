import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || '';

export default function GoogleSignInButton({ label = 'Continue with Google' }) {
  const { loginWithGoogle } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();
  const btnContainerRef = useRef(null);
  const [loading, setLoading] = useState(false);

  const isConfigured = Boolean(GOOGLE_CLIENT_ID && GOOGLE_CLIENT_ID !== 'your_google_client_id');

  const handleCredentialResponse = async (response) => {
    if (!response?.credential) return;
    setLoading(true);
    try {
      const user = await loginWithGoogle(response.credential);
      addToast(`Signed in with Google as ${user.first_name || user.username}!`);
      if (user.role === 'admin') navigate('/admin/dashboard');
      else if (user.role === 'restaurant') navigate('/restaurant/dashboard');
      else if (user.role === 'delivery') navigate('/delivery/dashboard');
      else navigate('/');
    } catch (err) {
      addToast(err.response?.data?.detail || 'Google authentication failed.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!isConfigured || !window.google?.accounts?.id || !btnContainerRef.current) return;
    window.google.accounts.id.initialize({
      client_id: GOOGLE_CLIENT_ID,
      callback: handleCredentialResponse,
    });
    btnContainerRef.current.innerHTML = '';
    window.google.accounts.id.renderButton(btnContainerRef.current, {
      theme: 'outline',
      size: 'large',
      width: btnContainerRef.current.offsetWidth || 360,
      text: label.toLowerCase().includes('sign up') ? 'signup_with' : 'continue_with',
      shape: 'pill',
    });
  }, [isConfigured, label]);

  if (isConfigured) {
    return (
      <div className="w-full flex flex-col items-center">
        {loading && (
          <div className="flex items-center gap-2 text-xs font-semibold text-neutral-500 mb-2">
            <Loader2 className="w-4 h-4 animate-spin text-[#FF5A1F]" /> Verifying Google account...
          </div>
        )}
        <div ref={btnContainerRef} className="w-full flex justify-center min-h-[44px]" />
      </div>
    );
  }

  return (
    <motion.button
      type="button"
      whileHover={{ scale: 1.01 }}
      whileTap={{ scale: 0.98 }}
      onClick={() =>
        addToast('Set VITE_GOOGLE_CLIENT_ID in frontend/.env and GOOGLE_CLIENT_ID in backend/.env to enable Google Sign-In.', 'info')
      }
      className="w-full py-3 px-4 rounded-2xl bg-white border border-neutral-200 hover:border-neutral-300 hover:bg-neutral-50 shadow-sm flex items-center justify-center gap-3 text-sm font-semibold text-[#141414] transition cursor-pointer"
    >
      <svg className="w-5 h-5" viewBox="0 0 24 24" aria-hidden="true">
        <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z" />
        <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z" />
        <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z" />
        <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z" />
      </svg>
      <span>{label}</span>
    </motion.button>
  );
}
