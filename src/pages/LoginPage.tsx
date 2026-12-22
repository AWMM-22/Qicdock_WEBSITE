import React, { useState, useRef, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  Mail,
  Lock,
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  KeyRound,
  Smartphone,
  RefreshCw,
  Loader2,
  Clock,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  classifyMsg91Failure,
  loadMsg91WidgetScript,
  normalizeMsg91Identifier,
  openMsg91OtpWidget,
} from '../lib/msg91';

type LoginMethod = 'otp' | 'password';
type OtpChannel = 'email' | 'phone';
type Msg91Status = 'idle' | 'loading' | 'verifying' | 'verified' | 'expired' | 'error';

export default function LoginPage() {
  const [loginMethod, setLoginMethod] = useState<LoginMethod>('otp');
  const [otpChannel, setOtpChannel] = useState<OtpChannel>('email');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [isSignUp, setIsSignUp] = useState(false);

  // Supabase Email Magic Code flow states
  const [otpSent, setOtpSent] = useState(false);

  // MSG91 Default UI flow states (Phone OTP only)
  const [msg91Status, setMsg91Status] = useState<Msg91Status>('idle');
  const [msg91ScriptReady, setMsg91ScriptReady] = useState(false);
  const [msg91Error, setMsg91Error] = useState<string | null>(null);
  const [msg91Success, setMsg91Success] = useState<string | null>(null);
  const [msg91ResendCooldown, setMsg91ResendCooldown] = useState(0);

  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const navigate = useNavigate();
  const location = useLocation();
  const { setMsg91Auth } = useAuth();
  const locationState = (location.state as any) || {};
  const from = locationState?.from?.pathname || '/';

  // Keep latest callbacks/phone in refs so MSG91 widget callbacks never read stale state
  const phoneRef = useRef(phoneNumber);
  phoneRef.current = phoneNumber;
  const fromRef = useRef(from);
  fromRef.current = from;
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  // Preload MSG91 script once when Via Phone OTP is selected
  useEffect(() => {
    if (loginMethod !== 'otp' || otpChannel !== 'phone' || msg91ScriptReady) return;
    loadMsg91WidgetScript()
      .then(() => {
        if (isMountedRef.current) setMsg91ScriptReady(true);
      })
      .catch(() => {
        // Defer visible error until user clicks the button
      });
  }, [loginMethod, otpChannel, msg91ScriptReady]);

  // Resend cooldown timer for MSG91 popup retry
  useEffect(() => {
    if (msg91ResendCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setMsg91ResendCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [msg91ResendCooldown]);

  const handleOpenMsg91Otp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (msg91Status === 'loading' || msg91Status === 'verifying') return;

    const rawPhone = phoneRef.current.trim();
    const formattedPhone = normalizeMsg91Identifier(rawPhone);

    if (rawPhone && (rawPhone.includes('@') || formattedPhone.length < 10)) {
      setMsg91Status('error');
      setMsg91Error('Please enter a valid 10-digit mobile number, or leave it blank to enter it in the popup.');
      return;
    }

    setMsg91Status('loading');
    setMsg91Error(null);
    setMsg91Success(null);

    try {
      await openMsg91OtpWidget({
        identifier: formattedPhone || undefined,
        onSuccess: async (accessToken: string) => {
          if (!isMountedRef.current) return;
          setMsg91Status('verifying');
          setMsg91Error(null);

          try {
            const res = await fetch('/api/auth/msg91/verify', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                accessToken,
                identifier: formattedPhone || undefined,
              }),
            });
            const data = await res.json().catch(() => ({}));

            if (!res.ok || !data?.verified || !data?.session?.access_token) {
              const errMsg = String(
                data?.error || 'Could not verify your OTP token on the server. Please try again.'
              );
              const lower = errMsg.toLowerCase();
              if (isMountedRef.current) {
                setMsg91Status(lower.includes('expir') ? 'expired' : 'error');
                setMsg91Error(errMsg);
                setMsg91ResendCooldown(10);
              }
              return;
            }

            if (!isMountedRef.current) return;
            setMsg91Auth(data.user, data.session);
            setMsg91Status('verified');
            setMsg91Success('Verified! Signing you in...');
            window.setTimeout(() => {
              if (isMountedRef.current) {
                navigate(fromRef.current, { replace: true });
              }
            }, 400);
          } catch {
            if (isMountedRef.current) {
              setMsg91Status('error');
              setMsg91Error('Network error while verifying OTP with our server. Please retry.');
              setMsg91ResendCooldown(10);
            }
          }
        },
        onFailure: (err: any) => {
          if (!isMountedRef.current) return;
          const classified = classifyMsg91Failure(err);
          setMsg91Status(classified.kind === 'expired' ? 'expired' : 'error');
          setMsg91Error(classified.message);
          setMsg91ResendCooldown(classified.kind === 'cancelled' ? 0 : 10);
        },
      });

      if (isMountedRef.current) {
        setMsg91ScriptReady(true);
        // Once popup opens, release loading spinner so user can retry if they dismiss it
        setMsg91Status((prev) => (prev === 'loading' ? 'idle' : prev));
      }
    } catch (err: any) {
      if (isMountedRef.current) {
        setMsg91Status('error');
        setMsg91Error(
          err?.message ||
            'Unable to open the OTP verification popup. Please check your connection or ad blocker.'
        );
      }
    }
  };

  const handlePasswordAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccessMsg(null);
    try {
      if (isSignUp) {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
        });
        if (error) throw error;

        if (data.session) {
          navigate(from, { replace: true });
        } else {
          setSuccessMsg(
            'Account created successfully! You can now sign in (check your email for a verification link if required).'
          );
          setIsSignUp(false);
          setPassword('');
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (error) throw error;
        navigate(from, { replace: true });
      }
    } catch (err: any) {
      setError(err.message || 'An error occurred during authentication');
    } finally {
      setLoading(false);
    }
  };

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) {
      setError('Please enter your email address first.');
      return;
    }
    setLoading(true);
    setError(null);
    setSuccessMsg(null);

    try {
      const { error } = await supabase.auth.signInWithOtp({
        email,
        options: {
          shouldCreateUser: true,
          emailRedirectTo: window.location.origin,
        },
      });
      if (error) throw error;
      setOtpSent(true);
      setSuccessMsg('A magic code has been sent to your email!');
    } catch (err: any) {
      setError(err.message || 'Failed to send OTP code');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const { error } = await supabase.auth.verifyOtp({
        email,
        token: otp,
        type: 'email',
      });
      if (error) throw error;
      navigate(from, { replace: true });
    } catch (err: any) {
      setError(err.message || 'Invalid or expired code');
    } finally {
      setLoading(false);
    }
  };

  const resetState = () => {
    setError(null);
    setSuccessMsg(null);
    setMsg91Error(null);
    setMsg91Success(null);
    setMsg91Status('idle');
    setPassword('');
    setOtp('');
    setOtpSent(false);
  };

  return (
    <main className="flex-1 flex items-center justify-center bg-[#F4F0E6] py-20 px-4">
      <div className="w-full max-w-md bg-[#FAF7F0] border border-[#E2DAC8] rounded-3xl p-8 md:p-10 shadow-[0_15px_40px_rgba(10,30,63,0.08)]">
        {/* Header */}
        <div className="text-center mb-6">
          <h1 className="text-3xl font-['Anton'] text-[#0A1E3F] uppercase tracking-wide mb-2">
            {loginMethod === 'otp'
              ? 'Login with OTP'
              : isSignUp
              ? 'Create Account'
              : 'Welcome Back'}
          </h1>
          <p className="text-gray-600 text-sm">
            {loginMethod === 'otp'
              ? otpChannel === 'phone'
                ? 'Verify your mobile number using a one-time passcode.'
                : 'Enter your Gmail or email to receive a magic sign-in code.'
              : isSignUp
              ? 'Join the QICDOCK ecosystem today.'
              : 'Sign in to access your orders and saved setups.'}
          </p>
        </div>

        {/* Login Method Toggle */}
        <div className="flex bg-[#EBE5D9] rounded-xl p-1 mb-6 gap-1">
          <button
            type="button"
            onClick={() => {
              setLoginMethod('otp');
              resetState();
              setIsSignUp(false);
            }}
            className={`flex-1 py-2 text-xs font-bold uppercase tracking-wider rounded-lg transition-all cursor-pointer ${
              loginMethod === 'otp'
                ? 'bg-white shadow-sm text-[#0A1E3F]'
                : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            Magic Code
          </button>
          <button
            type="button"
            onClick={() => {
              setLoginMethod('password');
              resetState();
            }}
            className={`flex-1 py-2 text-xs font-bold uppercase tracking-wider rounded-lg transition-all cursor-pointer ${
              loginMethod === 'password'
                ? 'bg-white shadow-sm text-[#0A1E3F]'
                : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            Email
          </button>
        </div>

        {/* OTP Channel Switcher: Via Gmail (Resend / Supabase) or Via Phone (MSG91) */}
        {loginMethod === 'otp' && (
          <div className="grid grid-cols-2 gap-2.5 mb-6">
            <button
              type="button"
              onClick={() => {
                if (otpChannel !== 'email') {
                  setOtpChannel('email');
                  resetState();
                }
              }}
              className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
                otpChannel === 'email'
                  ? 'bg-[#0A1E3F] text-[#F4F0E6] border-[#0A1E3F] shadow-sm'
                  : 'bg-[#FAF7F0] text-[#0A1E3F] border-[#D6CDB8] hover:border-[#0A1E3F]/50'
              }`}
            >
              <Mail className="w-4 h-4 shrink-0" />
              Via Gmail
            </button>
            <button
              type="button"
              onClick={() => {
                if (otpChannel !== 'phone') {
                  setOtpChannel('phone');
                  resetState();
                }
              }}
              className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
                otpChannel === 'phone'
                  ? 'bg-[#0A1E3F] text-[#F4F0E6] border-[#0A1E3F] shadow-sm'
                  : 'bg-[#FAF7F0] text-[#0A1E3F] border-[#D6CDB8] hover:border-[#0A1E3F]/50'
              }`}
            >
              <Smartphone className="w-4 h-4 shrink-0" />
              Via Phone
            </button>
          </div>
        )}

        {/* Phone OTP (MSG91 Default UI) */}
        {loginMethod === 'otp' && otpChannel === 'phone' && (
          <form onSubmit={handleOpenMsg91Otp} className="space-y-5">
            {msg91Status === 'expired' && msg91Error && (
              <div className="bg-amber-50 border border-amber-200 text-amber-800 p-4 rounded-xl flex items-start gap-3 text-sm">
                <Clock className="w-5 h-5 shrink-0 mt-0.5 text-amber-600" />
                <div>
                  <p className="font-bold text-xs uppercase tracking-wider mb-0.5">OTP Expired</p>
                  <p className="text-xs leading-relaxed">{msg91Error}</p>
                </div>
              </div>
            )}

            {msg91Status === 'error' && msg91Error && (
              <div className="bg-red-50 border border-red-200 text-red-700 p-4 rounded-xl flex items-start gap-3 text-sm">
                <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                <p className="text-xs leading-relaxed">{msg91Error}</p>
              </div>
            )}

            {msg91Success && (
              <div className="bg-green-50 border border-green-200 text-green-700 p-4 rounded-xl flex items-start gap-3 text-sm">
                <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
                <p className="text-xs font-medium">{msg91Success}</p>
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#0A1E3F] uppercase tracking-wider pl-1">
                Mobile Number <span className="text-gray-400 font-normal">(Optional)</span>
              </label>
              <div className="relative">
                <Smartphone className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input
                  type="tel"
                  inputMode="numeric"
                  value={phoneNumber}
                  disabled={msg91Status === 'loading' || msg91Status === 'verifying' || msg91Status === 'verified'}
                  onChange={(e) => {
                    setPhoneNumber(e.target.value);
                    if (msg91Error) setMsg91Error(null);
                  }}
                  className="w-full bg-[#EBE5D9] border border-[#D6CDB8] rounded-xl pl-12 pr-4 py-3.5 text-sm font-medium text-[#0A1E3F] focus:outline-none focus:border-[#0A1E3F] transition-colors placeholder:text-gray-500 disabled:opacity-60"
                  placeholder="10-digit mobile (e.g. 9876543210)"
                />
              </div>
              <p className="text-[11px] text-gray-500 pl-1">
                Indian 10-digit numbers are automatically prefixed with country code 91.
              </p>
            </div>

            <button
              type="submit"
              disabled={
                msg91Status === 'loading' ||
                msg91Status === 'verifying' ||
                msg91Status === 'verified'
              }
              className="w-full flex items-center justify-center gap-2 bg-[#0A1E3F] hover:bg-[#152B52] text-[#F4F0E6] disabled:opacity-70 font-bold uppercase tracking-widest text-xs py-4 rounded-xl transition-all shadow-[0_5px_15px_rgba(10,30,63,0.3)] cursor-pointer"
            >
              {msg91Status === 'loading' ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Opening OTP Popup...
                </>
              ) : msg91Status === 'verifying' ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Verifying Securely...
                </>
              ) : msg91Status === 'verified' ? (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  Verified!
                </>
              ) : (
                <>
                  Send Phone OTP
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>

            {(msg91Status === 'expired' || msg91Status === 'error') && (
              <button
                type="button"
                disabled={msg91ResendCooldown > 0}
                onClick={() => handleOpenMsg91Otp()}
                className="w-full flex items-center justify-center gap-2 bg-transparent border border-[#0A1E3F]/30 hover:border-[#0A1E3F] text-[#0A1E3F] disabled:opacity-50 font-bold uppercase tracking-wider text-xs py-3 rounded-xl transition-all cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                {msg91ResendCooldown > 0
                  ? `Resend OTP in ${msg91ResendCooldown}s`
                  : msg91Status === 'expired'
                  ? 'Send a New OTP'
                  : 'Resend / Try Again'}
              </button>
            )}
          </form>
        )}

        {/* Shared Error / Success States for Supabase Tabs */}
        {!(loginMethod === 'otp' && otpChannel === 'phone') && error && (
          <div className="mb-6 bg-red-50 border border-red-200 text-red-600 p-4 rounded-xl flex items-start gap-3 text-sm">
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
            <p>{error}</p>
          </div>
        )}

        {!(loginMethod === 'otp' && otpChannel === 'phone') && successMsg && (
          <div className="mb-6 bg-green-50 border border-green-200 text-green-700 p-4 rounded-xl flex items-start gap-3 text-sm">
            <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
            <p>{successMsg}</p>
          </div>
        )}

        {/* Password Form */}
        {loginMethod === 'password' && (
          <form onSubmit={handlePasswordAuth} className="space-y-5">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#0A1E3F] uppercase tracking-wider pl-1">
                Email Address
              </label>
              <div className="relative">
                <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full bg-[#EBE5D9] border border-[#D6CDB8] rounded-xl pl-12 pr-4 py-3.5 text-sm font-medium text-[#0A1E3F] focus:outline-none focus:border-[#0A1E3F] transition-colors placeholder:text-gray-500"
                  placeholder="you@example.com"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#0A1E3F] uppercase tracking-wider pl-1">
                Password
              </label>
              <div className="relative">
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-[#EBE5D9] border border-[#D6CDB8] rounded-xl pl-12 pr-4 py-3.5 text-sm font-medium text-[#0A1E3F] focus:outline-none focus:border-[#0A1E3F] transition-colors placeholder:text-gray-500"
                  placeholder="••••••••"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 bg-[#0A1E3F] hover:bg-[#152B52] text-[#F4F0E6] disabled:opacity-70 font-bold uppercase tracking-widest text-xs py-4 rounded-xl transition-all shadow-[0_5px_15px_rgba(10,30,63,0.3)] mt-2 cursor-pointer"
            >
              {loading ? 'Processing...' : isSignUp ? 'Sign Up' : 'Sign In'}
              {!loading && <ArrowRight className="w-4 h-4" />}
            </button>
          </form>
        )}

        {/* Email Magic Code OTP Form (existing Supabase / Resend architecture) */}
        {loginMethod === 'otp' && otpChannel === 'email' && (
          <form onSubmit={otpSent ? handleVerifyOtp : handleSendOtp} className="space-y-5">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#0A1E3F] uppercase tracking-wider pl-1">
                Email Address
              </label>
              <div className="relative">
                <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input
                  type="email"
                  required
                  disabled={otpSent}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full bg-[#EBE5D9] border border-[#D6CDB8] rounded-xl pl-12 pr-4 py-3.5 text-sm font-medium text-[#0A1E3F] focus:outline-none focus:border-[#0A1E3F] transition-colors placeholder:text-gray-500 disabled:opacity-50"
                  placeholder="you@example.com"
                />
              </div>
            </div>

            {otpSent && (
              <div className="space-y-1.5 animate-fadeIn">
                <label className="text-xs font-bold text-[#0A1E3F] uppercase tracking-wider pl-1">
                  6-Digit Verification Code
                </label>
                <div className="relative">
                  <KeyRound className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                  <input
                    type="text"
                    required
                    maxLength={6}
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/[^0-9]/g, ''))}
                    className="w-full bg-[#EBE5D9] border border-[#D6CDB8] rounded-xl pl-12 pr-4 py-3.5 text-sm font-medium text-[#0A1E3F] focus:outline-none focus:border-[#0A1E3F] transition-colors placeholder:text-gray-500 tracking-[0.3em] text-center"
                    placeholder="000000"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 bg-[#0A1E3F] hover:bg-[#152B52] text-[#F4F0E6] disabled:opacity-70 font-bold uppercase tracking-widest text-xs py-4 rounded-xl transition-all shadow-[0_5px_15px_rgba(10,30,63,0.3)] mt-2 cursor-pointer"
            >
              {loading ? 'Processing...' : otpSent ? 'Verify Code' : 'Send Magic Code'}
              {!loading && <ArrowRight className="w-4 h-4" />}
            </button>

            {otpSent && (
              <button
                type="button"
                onClick={() => setOtpSent(false)}
                className="w-full text-center text-xs font-bold text-gray-500 hover:text-[#0A1E3F] uppercase tracking-wider mt-4 cursor-pointer"
              >
                Change Email Address
              </button>
            )}
          </form>
        )}

        {/* Toggle Sign Up / Sign In (Only for Password Mode) */}
        {loginMethod === 'password' && (
          <div className="mt-8 text-center border-t border-[#E2DAC8] pt-6">
            <p className="text-sm text-gray-600">
              {isSignUp ? 'Already have an account?' : "Don't have an account?"}{' '}
              <button
                type="button"
                onClick={() => {
                  setIsSignUp(!isSignUp);
                  setError(null);
                }}
                className="font-bold text-[#0A1E3F] hover:underline uppercase tracking-wide text-xs cursor-pointer"
              >
                {isSignUp ? 'Sign In' : 'Create One'}
              </button>
            </p>
          </div>
        )}
      </div>
    </main>
  );
}
