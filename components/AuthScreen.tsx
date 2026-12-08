import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Eye, EyeOff, Lock, LogIn, User, UserPlus, ArrowLeft, AlertCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { assetService } from '../services/assetService';
import { audioService } from '../services/audioService';

interface AuthScreenProps {
  onComplete: () => void;
  onCancel?: () => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({ onComplete, onCancel }) => {
  const {
    signInWithGoogle,
    signInWithPassword,
    registerWithPassword,
    continueAsGuest,
    isBusy,
    authError,
    clearAuthError,
  } = useAuth();

  const [mode, setMode] = useState<'signin' | 'register'>('signin');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const displayError = localError || authError;

  const switchMode = (nextMode: 'signin' | 'register') => {
    audioService.playUiSound('click');
    setMode(nextMode);
    setLocalError(null);
    clearAuthError();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    audioService.playUiSound('click');
    setLocalError(null);
    clearAuthError();

    if (mode === 'register') {
      if (password !== confirmPassword) {
        setLocalError('Passwords do not match.');
        return;
      }
      const ok = await registerWithPassword(username, password);
      if (ok) onComplete();
    } else {
      const ok = await signInWithPassword(username, password);
      if (ok) onComplete();
    }
  };

  const handleGoogle = async () => {
    audioService.playUiSound('click');
    setLocalError(null);
    clearAuthError();
    const ok = await signInWithGoogle();
    if (ok) onComplete();
  };

  const handleGuest = () => {
    audioService.playUiSound('click');
    setLocalError(null);
    clearAuthError();
    continueAsGuest();
    onComplete();
  };

  return (
    <div
      data-testid="auth-screen"
      className="h-full w-full bg-[#120f0c] flex flex-col items-center justify-center relative overflow-y-auto px-4 sm:px-6 py-8"
    >
      {/* 16-Bit Pixel Art Realm Backdrop */}
      <div
        className="fixed inset-0 bg-cover bg-center opacity-44 pointer-events-none"
        style={{ backgroundImage: `url("${assetService.getWorldMapUrl()}")` }}
      />
      <div className="fixed inset-0 pixel-scanlines opacity-40 pointer-events-none" />
      <div className="fixed inset-0 bg-gradient-to-b from-[#0d0a08]/78 via-[#120f0c]/55 to-[#0d0a08]/92 pointer-events-none" />

      <motion.div
        initial={{ opacity: 0.9, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
        className="z-10 w-full max-w-md my-auto"
      >
        {onCancel && (
          <button
            type="button"
            onClick={() => {
              audioService.playUiSound('click');
              onCancel();
            }}
            className="mb-4 inline-flex items-center gap-1.5 text-xs font-medium text-[#ddd0b8] hover:text-[#f4ead5] transition-colors cursor-pointer"
          >
            <ArrowLeft size={14} />
            <span>Back to Title</span>
          </button>
        )}

        {/* 16-Bit Pixel Crest & Title */}
        <div className="text-center mb-6">
          <svg
            width="36"
            height="36"
            viewBox="0 0 16 16"
            fill="none"
            aria-hidden="true"
            shapeRendering="crispEdges"
            className="mx-auto mb-3 drop-shadow-[3px_3px_0_#080605]"
          >
            <rect x="7" y="1" width="2" height="2" fill="#dfb563" />
            <rect x="5" y="3" width="2" height="2" fill="#dfb563" />
            <rect x="9" y="3" width="2" height="2" fill="#dfb563" />
            <rect x="3" y="5" width="2" height="2" fill="#dfb563" />
            <rect x="11" y="5" width="2" height="2" fill="#dfb563" />
            <rect x="1" y="7" width="2" height="2" fill="#f7dc9c" />
            <rect x="13" y="7" width="2" height="2" fill="#f7dc9c" />
            <rect x="3" y="9" width="2" height="2" fill="#b88836" />
            <rect x="11" y="9" width="2" height="2" fill="#b88836" />
            <rect x="5" y="11" width="2" height="2" fill="#b88836" />
            <rect x="9" y="11" width="2" height="2" fill="#b88836" />
            <rect x="7" y="13" width="2" height="2" fill="#8f6722" />
            <rect x="6" y="6" width="4" height="4" fill="#f7dc9c" />
            <rect x="7" y="7" width="2" height="2" fill="#cf564e" />
          </svg>
          <h1
            className="text-3xl sm:text-4xl font-serif font-bold tracking-tight text-[#f4ead5] leading-none pixel-title-shadow"
            style={{ textWrap: 'balance' }}
          >
            Side Story
          </h1>
          <p className="mt-1.5 text-[11px] font-mono uppercase tracking-[0.16em] text-[#dfb563] drop-shadow-[2px_2px_0_#080605]">
            Your RPG Making Framework
          </p>
          <p className="mt-2 text-xs text-[#ddd0b8] drop-shadow-[2px_2px_0_#080605]">
            Sign in to sync your save profiles across sessions
          </p>
        </div>

        {/* Main Auth Card */}
        <div className="pixel-panel bg-[#1b1612]/96 p-5 sm:p-6 space-y-5">
          {/* Segmented Mode Switch */}
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#120f0c] border border-[#e8ce9e]/12">
            <button
              type="button"
              data-testid="auth-tab-signin"
              onClick={() => switchMode('signin')}
              className={`min-h-[38px] py-2 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                mode === 'signin'
                  ? 'bg-[#241d17] text-[#f4ead5]'
                  : 'text-[#b6a68d] hover:text-[#f4ead5]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              data-testid="auth-tab-register"
              onClick={() => switchMode('register')}
              className={`min-h-[38px] py-2 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                mode === 'register'
                  ? 'bg-[#241d17] text-[#f4ead5]'
                  : 'text-[#b6a68d] hover:text-[#f4ead5]'
              }`}
            >
              Create Account
            </button>
          </div>

          {displayError && (
            <div
              data-testid="auth-error-banner"
              role="alert"
              className="rounded-xl bg-rose-950/50 border border-rose-500/35 px-3.5 py-2.5 flex items-start gap-2.5 text-xs text-rose-200 leading-relaxed"
            >
              <AlertCircle size={15} className="text-rose-400 shrink-0 mt-0.5" />
              <span>{displayError}</span>
            </div>
          )}

          {/* Username & Password Form */}
          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div className="space-y-1.5">
              <label
                htmlFor="auth-username"
                className="block text-xs font-medium text-[#ddd0b8]"
              >
                Username or Email
              </label>
              <div className="relative">
                <User
                  size={15}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#8e7f69] pointer-events-none"
                />
                <input
                  id="auth-username"
                  data-testid="auth-username-input"
                  type="text"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    if (localError) setLocalError(null);
                  }}
                  placeholder="e.g. shadowblade or you@example.com"
                  maxLength={64}
                  disabled={isBusy}
                  className="w-full min-h-[42px] pl-10 pr-3.5 py-2.5 rounded-xl bg-[#120f0c] border border-[#e8ce9e]/16 focus:border-[#dfb563]/75 focus:outline-none text-sm text-[#f4ead5] placeholder:text-[#70624f] transition-colors"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="auth-password"
                className="block text-xs font-medium text-[#ddd0b8]"
              >
                Password
              </label>
              <div className="relative">
                <Lock
                  size={15}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#8e7f69] pointer-events-none"
                />
                <input
                  id="auth-password"
                  data-testid="auth-password-input"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (localError) setLocalError(null);
                  }}
                  placeholder={mode === 'register' ? 'At least 6 characters' : 'Enter password'}
                  disabled={isBusy}
                  className="w-full min-h-[42px] pl-10 pr-10 py-2.5 rounded-xl bg-[#120f0c] border border-[#e8ce9e]/16 focus:border-[#dfb563]/75 focus:outline-none text-sm text-[#f4ead5] placeholder:text-[#70624f] transition-colors"
                />
                <button
                  type="button"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-[#8e7f69] hover:text-[#f4ead5] cursor-pointer"
                >
                  {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>

            {mode === 'register' && (
              <div className="space-y-1.5">
                <label
                  htmlFor="auth-confirm-password"
                  className="block text-xs font-medium text-[#ddd0b8]"
                >
                  Confirm Password
                </label>
                <div className="relative">
                  <Lock
                    size={15}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#8e7f69] pointer-events-none"
                  />
                  <input
                    id="auth-confirm-password"
                    data-testid="auth-confirm-password-input"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      if (localError) setLocalError(null);
                    }}
                    placeholder="Re-enter password"
                    disabled={isBusy}
                    className="w-full min-h-[42px] pl-10 pr-3.5 py-2.5 rounded-xl bg-[#120f0c] border border-[#e8ce9e]/16 focus:border-[#dfb563]/75 focus:outline-none text-sm text-[#f4ead5] placeholder:text-[#70624f] transition-colors"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              data-testid="auth-submit-btn"
              disabled={isBusy}
              className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-[#dfb563] hover:bg-[#ecc981] disabled:opacity-60 text-[#120f0c] font-semibold text-xs tracking-wide flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
            >
              {mode === 'signin' ? <LogIn size={15} /> : <UserPlus size={15} />}
              <span>
                {isBusy
                  ? 'Please wait...'
                  : mode === 'signin'
                    ? 'Sign In'
                    : 'Create Account'}
              </span>
            </button>
          </form>

          {/* Clean Divider */}
          <div className="flex items-center gap-3">
            <div className="h-px flex-1 bg-[#e8ce9e]/14" />
            <span className="text-[11px] text-[#9d8e77]">or</span>
            <div className="h-px flex-1 bg-[#e8ce9e]/14" />
          </div>

          {/* Google Sign-In */}
          <button
            type="button"
            data-testid="auth-google-btn"
            disabled={isBusy}
            onClick={handleGoogle}
            className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-[#241d17] hover:bg-[#2d251d] disabled:opacity-60 text-[#f4ead5] border border-[#e8ce9e]/18 font-medium text-xs flex items-center justify-center gap-2.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47a5.54 5.54 0 0 1-2.4 3.63v3h3.88c2.27-2.09 3.54-5.17 3.54-8.87z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.94-2.91l-3.88-3c-1.08.72-2.45 1.16-4.06 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.09A12 12 0 0 0 12 24z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.29A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.38-2.29V6.62H1.29A12 12 0 0 0 0 12c0 1.94.46 3.77 1.29 5.38l3.99-3.09z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.43-3.43C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.29 6.62l3.99 3.09c.95-2.85 3.6-4.96 6.72-4.96z"
              />
            </svg>
            <span>Continue with Google</span>
          </button>

          {/* Guest Fallback */}
          <div className="pt-1 text-center">
            <button
              type="button"
              data-testid="auth-guest-btn"
              disabled={isBusy}
              onClick={handleGuest}
              className="w-full min-h-[40px] py-2 px-3 rounded-xl border border-transparent hover:border-[#e8ce9e]/14 text-xs font-medium text-[#b6a68d] hover:text-[#dfb563] transition-colors cursor-pointer"
            >
              Continue as Guest (Local Saves Only)
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
};
