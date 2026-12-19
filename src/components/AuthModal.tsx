import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Bike,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  HeartHandshake,
  ShieldCheck,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { UserAccount, UserRole } from '../shared/types';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: UserAccount | null;
  onDemoLogin: (role: UserRole) => Promise<void>;
  onCredentialsLogin: (email: string, password: string) => Promise<void>;
  onRegister: (payload: {
    name: string;
    email: string;
    password: string;
    role: UserRole;
    organization: string;
    phone: string;
    address: string;
    capacityKg?: number;
  }) => Promise<void>;
  onLogout: () => void;
}

const QUICK_ROLES = [
  {
    role: UserRole.DONOR,
    title: 'Donor',
    person: 'Meera Nair',
    desc: 'Share extra food from events or kitchens',
    icon: UtensilsCrossed,
    iconWrap: 'bg-fuchsia-100 text-fuchsia-800',
  },
  {
    role: UserRole.RIDER,
    title: 'Rider',
    person: 'Arjun Kumar',
    desc: 'Pick up food and deliver it fast',
    icon: Bike,
    iconWrap: 'bg-violet-100 text-violet-800',
  },
  {
    role: UserRole.NGO,
    title: 'Shelter',
    person: 'Sister Teresa',
    desc: 'Manage shelter space and incoming meals',
    icon: HeartHandshake,
    iconWrap: 'bg-indigo-100 text-indigo-800',
  },
  {
    role: UserRole.ADMIN,
    title: 'Admin',
    person: 'Deepa Krishnan',
    desc: 'View the city map, approvals, and reports',
    icon: ShieldCheck,
    iconWrap: 'bg-purple-100 text-purple-800',
  },
] as const;

const SIGNUP_ROLES = [
  { role: UserRole.DONOR, label: 'Donor', icon: UtensilsCrossed },
  { role: UserRole.RIDER, label: 'Rider', icon: Bike },
  { role: UserRole.NGO, label: 'Shelter', icon: HeartHandshake },
] as const;

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  onDemoLogin,
  onCredentialsLogin,
  onRegister,
  onLogout,
}) => {
  const [mode, setMode] = useState<'demo' | 'login' | 'register'>('demo');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [name, setName] = useState('');
  const [regRole, setRegRole] = useState<UserRole>(UserRole.DONOR);
  const [showExtras, setShowExtras] = useState(false);
  const [organization, setOrganization] = useState('');
  const [phone, setPhone] = useState('+91 98450 00000');
  const [address, setAddress] = useState('Indiranagar, Bengaluru');
  const [capacityKg, setCapacityKg] = useState(30);
  const [error, setError] = useState('');
  const [busyRole, setBusyRole] = useState<UserRole | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const switchMode = (next: 'demo' | 'login' | 'register') => {
    setMode(next);
    setError('');
    setShowPassword(false);
  };

  const handleDemo = async (role: UserRole) => {
    setError('');
    setBusyRole(role);
    setSubmitting(true);
    try {
      await onDemoLogin(role);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not sign in right now. Please try again.');
    } finally {
      setBusyRole(null);
      setSubmitting(false);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await onCredentialsLogin(email.trim(), password);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Wrong email or password. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await onRegister({
        name: name.trim(),
        email: email.trim(),
        password,
        role: regRole,
        organization: organization.trim() || name.trim(),
        phone: phone.trim() || '+91 98450 00000',
        address: address.trim() || 'Indiranagar, Bengaluru',
        capacityKg: regRole === UserRole.RIDER ? capacityKg : undefined,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create your account. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1D1530]/60 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-violet-200 bg-white p-6 shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-violet-100 pb-4">
          <div>
            <h2 id="auth-modal-title" className="font-display text-2xl font-bold tracking-tight text-[#1D1530]">
              {currentUser ? 'Switch Role' : 'Easy Sign In'}
            </h2>
            <p className="mt-1 text-sm text-[#5C5272]">
              {mode === 'login'
                ? 'Enter your email and password to open your dashboard.'
                : mode === 'register'
                  ? 'Make a free account in a few seconds.'
                  : currentUser
                    ? `Using as ${currentUser.name} (${currentUser.role}). Tap any role below to switch.`
                    : 'No password needed to try — just tap a role below.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sign in popup"
            className="rounded-lg p-2 text-[#5C5272] transition-colors hover:bg-violet-50 hover:text-[#1D1530]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Mode tabs */}
        <div className="mt-4 flex items-center gap-1 rounded-xl bg-violet-50 p-1">
          <button
            type="button"
            onClick={() => switchMode('demo')}
            className={`flex-1 rounded-lg px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              mode === 'demo' ? 'bg-white text-violet-900 shadow-sm' : 'text-[#5C5272] hover:text-[#1D1530]'
            }`}
          >
            1-Tap Sign In
          </button>
          <button
            type="button"
            onClick={() => switchMode('login')}
            className={`flex-1 rounded-lg px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              mode === 'login' ? 'bg-white text-violet-900 shadow-sm' : 'text-[#5C5272] hover:text-[#1D1530]'
            }`}
          >
            With Email
          </button>
          <button
            type="button"
            onClick={() => switchMode('register')}
            className={`flex-1 rounded-lg px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              mode === 'register' ? 'bg-white text-violet-900 shadow-sm' : 'text-[#5C5272] hover:text-[#1D1530]'
            }`}
          >
            New Account
          </button>
        </div>

        {error && (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800" role="alert">
            {error}
          </div>
        )}

        {/* 1-Tap Sign In */}
        {mode === 'demo' && (
          <div className="mt-5 space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              {QUICK_ROLES.map((item) => {
                const Icon = item.icon;
                const isActive = currentUser?.role === item.role;
                const isBusy = busyRole === item.role;
                return (
                  <button
                    key={item.role}
                    type="button"
                    disabled={submitting}
                    onClick={() => handleDemo(item.role)}
                    className={`group flex flex-col items-start rounded-2xl border p-4 text-left transition-all disabled:opacity-60 ${
                      isActive
                        ? 'border-violet-600 bg-violet-50 ring-2 ring-violet-200'
                        : 'border-violet-200/90 bg-white hover:border-violet-500 hover:bg-violet-50/50'
                    }`}
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${item.iconWrap}`}>
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </span>
                      {isActive ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-violet-800">
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Active
                        </span>
                      ) : (
                        <ArrowRight
                          className="h-4 w-4 text-violet-400 transition-transform group-hover:translate-x-0.5 group-hover:text-violet-700"
                          aria-hidden="true"
                        />
                      )}
                    </div>
                    <span className="mt-3 text-sm font-bold text-[#1D1530]">
                      {isBusy ? 'Signing in...' : `${item.title} · ${item.person}`}
                    </span>
                    <span className="mt-1 text-xs leading-relaxed text-[#5C5272]">{item.desc}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-violet-100 pt-3.5 text-xs">
              <button
                type="button"
                onClick={() => switchMode('login')}
                className="font-semibold text-violet-700 hover:text-violet-900 hover:underline"
              >
                Have an account? Sign in with email
              </button>
              {currentUser && (
                <button
                  type="button"
                  onClick={() => {
                    onLogout();
                    onClose();
                  }}
                  className="font-medium text-[#5C5272] underline hover:text-[#1D1530]"
                >
                  Sign out
                </button>
              )}
            </div>
          </div>
        )}

        {/* Email Sign In */}
        {mode === 'login' && (
          <form onSubmit={handleLoginSubmit} className="mt-5 space-y-4">
            <div>
              <label htmlFor="login-email" className="block text-sm font-semibold text-[#1D1530]">
                Email
              </label>
              <input
                id="login-email"
                type="email"
                required
                autoFocus
                autoComplete="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (error) setError('');
                }}
                placeholder="you@example.com"
                className="mt-1 w-full rounded-xl border border-violet-200 px-3.5 py-2.5 text-sm text-[#1D1530] focus:border-violet-700 focus:outline-none focus:ring-2 focus:ring-violet-100"
              />
            </div>

            <div>
              <label htmlFor="login-password" className="block text-sm font-semibold text-[#1D1530]">
                Password
              </label>
              <div className="relative mt-1">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="Enter your password"
                  className="w-full rounded-xl border border-violet-200 px-3.5 py-2.5 pr-11 text-sm text-[#1D1530] focus:border-violet-700 focus:outline-none focus:ring-2 focus:ring-violet-100"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-[#5C5272] hover:bg-violet-50 hover:text-[#1D1530]"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-violet-700 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-violet-800 disabled:opacity-60"
            >
              {submitting ? 'Signing in...' : 'Sign In'}
            </button>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
              <button
                type="button"
                onClick={() => switchMode('demo')}
                className="font-semibold text-violet-700 hover:underline"
              >
                Use 1-tap sign in instead
              </button>
              <button
                type="button"
                onClick={() => switchMode('register')}
                className="font-medium text-[#5C5272] hover:text-[#1D1530] hover:underline"
              >
                Need an account? Sign up
              </button>
            </div>
          </form>
        )}

        {/* Quick New Account */}
        {mode === 'register' && (
          <form onSubmit={handleRegisterSubmit} className="mt-5 space-y-4">
            <div>
              <span className="block text-sm font-semibold text-[#1D1530]">Who are you?</span>
              <div className="mt-1.5 grid grid-cols-3 gap-2">
                {SIGNUP_ROLES.map((r) => {
                  const Icon = r.icon;
                  const selected = regRole === r.role;
                  return (
                    <button
                      key={r.role}
                      type="button"
                      onClick={() => setRegRole(r.role)}
                      className={`flex flex-col items-center gap-1 rounded-xl border px-3 py-2.5 text-xs font-semibold transition-colors ${
                        selected
                          ? 'border-violet-700 bg-violet-50 text-violet-900 ring-1 ring-violet-300'
                          : 'border-violet-200 bg-white text-[#5C5272] hover:bg-violet-50/40'
                      }`}
                    >
                      <Icon className="h-4 w-4" aria-hidden="true" />
                      {r.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label htmlFor="reg-name" className="block text-sm font-semibold text-[#1D1530]">
                Your Name
              </label>
              <input
                id="reg-name"
                type="text"
                required
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Priya Sharma"
                className="mt-1 w-full rounded-xl border border-violet-200 px-3.5 py-2.5 text-sm text-[#1D1530] focus:border-violet-700 focus:outline-none focus:ring-2 focus:ring-violet-100"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="reg-email" className="block text-sm font-semibold text-[#1D1530]">
                  Email
                </label>
                <input
                  id="reg-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="mt-1 w-full rounded-xl border border-violet-200 px-3.5 py-2.5 text-sm text-[#1D1530] focus:border-violet-700 focus:outline-none focus:ring-2 focus:ring-violet-100"
                />
              </div>
              <div>
                <label htmlFor="reg-pass" className="block text-sm font-semibold text-[#1D1530]">
                  Password
                </label>
                <div className="relative mt-1">
                  <input
                    id="reg-pass"
                    type={showPassword ? 'text' : 'password'}
                    minLength={6}
                    required
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="6+ letters/numbers"
                    className="w-full rounded-xl border border-violet-200 px-3.5 py-2.5 pr-10 text-sm text-[#1D1530] focus:border-violet-700 focus:outline-none focus:ring-2 focus:ring-violet-100"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1 text-[#5C5272] hover:bg-violet-50 hover:text-[#1D1530]"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowExtras((s) => !s)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-violet-700 hover:text-violet-900"
            >
              {showExtras ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
              {showExtras ? 'Hide extra details' : 'Add phone, area, or name of place (optional)'}
            </button>

            {showExtras && (
              <div className="space-y-3 rounded-xl border border-violet-100 bg-[#FAF8FC] p-3.5">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="reg-org" className="block text-xs font-semibold text-[#1D1530]">
                      Place or Group Name
                    </label>
                    <input
                      id="reg-org"
                      type="text"
                      value={organization}
                      onChange={(e) => setOrganization(e.target.value)}
                      placeholder="Optional"
                      className="mt-1 w-full rounded-lg border border-violet-200 bg-white px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="reg-phone" className="block text-xs font-semibold text-[#1D1530]">
                      Phone Number
                    </label>
                    <input
                      id="reg-phone"
                      type="text"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-violet-200 bg-white px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="reg-addr" className="block text-xs font-semibold text-[#1D1530]">
                      Area / Address
                    </label>
                    <input
                      id="reg-addr"
                      type="text"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-violet-200 bg-white px-3 py-2 text-sm"
                    />
                  </div>
                  {regRole === UserRole.RIDER && (
                    <div>
                      <label htmlFor="reg-cap" className="block text-xs font-semibold text-[#1D1530]">
                        Bag Space (kg)
                      </label>
                      <input
                        id="reg-cap"
                        type="number"
                        min={5}
                        max={200}
                        value={capacityKg}
                        onChange={(e) => setCapacityKg(Number(e.target.value))}
                        className="mt-1 w-full rounded-lg border border-violet-200 bg-white px-3 py-2 text-sm"
                      />
                    </div>
                  )}
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-purple-800 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-purple-900 disabled:opacity-60"
            >
              {submitting ? 'Creating account...' : 'Sign Up & Start'}
            </button>

            <div className="text-center text-xs">
              <button
                type="button"
                onClick={() => switchMode('demo')}
                className="font-semibold text-violet-700 hover:underline"
              >
                Skip sign up — use 1-tap sign in
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
