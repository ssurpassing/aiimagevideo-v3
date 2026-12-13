'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Loader2, Sparkles } from 'lucide-react';
import { useLocale } from '@/components/LocaleProvider';
import { getExtraMessages } from '@/lib/i18n/ui-extra';
import { signIn, signUp } from '@/lib/auth/client';

function getSafeNextUrl(): string {
  if (typeof window === 'undefined') return '/studio';
  const raw = new URLSearchParams(window.location.search).get('next') || '/studio';
  if (!raw.startsWith('/') || raw.startsWith('//') || raw.startsWith('/\\')) {
    return '/studio';
  }
  try {
    const resolved = new URL(raw, window.location.origin);
    return resolved.origin === window.location.origin
      ? `${resolved.pathname}${resolved.search}${resolved.hash}`
      : '/studio';
  } catch {
    return '/studio';
  }
}

export default function SignInPage() {
  const { locale } = useLocale();
  const tx = getExtraMessages(locale).auth;

  const [nextUrl, setNextUrl] = useState('/studio');
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setNextUrl(getSafeNextUrl());
  }, []);

  const handleGoogle = async () => {
    setLoading(true);
    setError('');
    try {
      await signIn.social({ provider: 'google', callbackURL: nextUrl });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google sign-in failed');
      setLoading(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res =
        mode === 'signin'
          ? await signIn.email({ email, password })
          : await signUp.email({
              email,
              password,
              name: name || email.split('@')[0],
            });
      if (res.error) {
        throw new Error(res.error.message || 'Authentication failed');
      }
      window.location.href = nextUrl;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F9F8F4] p-4">
      <div className="w-full max-w-md rounded-3xl border border-[#E7E4DC] bg-white p-7 shadow-sm">
        <Link href="/" className="mb-6 inline-flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#141413] text-[#FACC15]">
            <Sparkles className="h-4 w-4" />
          </div>
          <span className="font-display text-base font-bold text-[#141413]">
            AIImageVideo V3
          </span>
        </Link>

        <h1 className="font-display text-2xl font-bold text-[#141413]">
          {mode === 'signin' ? tx.signInTitle : tx.signUpTitle}
        </h1>
        <p className="mt-1 text-xs text-[#666259]">{tx.subtitle}</p>

        <button
          onClick={handleGoogle}
          disabled={loading}
          className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl border border-[#DFDCD2] bg-[#FAF9F5] py-2.5 text-xs font-bold text-[#141413] hover:border-[#141413] disabled:opacity-50"
        >
          {tx.googleBtn}
        </button>

        <div className="my-5 flex items-center gap-3 text-[11px] text-[#8E897E]">
          <div className="h-px flex-1 bg-[#EFECE4]" />
          <span>{tx.orEmail}</span>
          <div className="h-px flex-1 bg-[#EFECE4]" />
        </div>

        <form onSubmit={handleEmailSubmit} className="space-y-3">
          {mode === 'signup' && (
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={tx.namePlaceholder}
              className="w-full rounded-xl border border-[#DFDCD2] bg-[#FAF9F5] px-3.5 py-2.5 text-xs focus:border-[#141413] focus:bg-white focus:outline-none"
            />
          )}
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@company.com"
            className="w-full rounded-xl border border-[#DFDCD2] bg-[#FAF9F5] px-3.5 py-2.5 text-xs focus:border-[#141413] focus:bg-white focus:outline-none"
          />
          <input
            type="password"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={tx.passwordPlaceholder}
            className="w-full rounded-xl border border-[#DFDCD2] bg-[#FAF9F5] px-3.5 py-2.5 text-xs focus:border-[#141413] focus:bg-white focus:outline-none"
          />

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#141413] py-2.5 text-xs font-bold text-white hover:bg-[#2A2A26] disabled:opacity-50"
          >
            {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {mode === 'signin' ? tx.signInBtn : tx.signUpBtn}
          </button>
        </form>

        <div className="mt-5 text-center text-xs text-[#666259]">
          {mode === 'signin' ? (
            <>
              {tx.noAccount}{' '}
              <button
                onClick={() => setMode('signup')}
                className="font-bold text-[#141413] underline"
              >
                {tx.signUpLink}
              </button>
            </>
          ) : (
            <>
              {tx.hasAccount}{' '}
              <button
                onClick={() => setMode('signin')}
                className="font-bold text-[#141413] underline"
              >
                {tx.signInLink}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
