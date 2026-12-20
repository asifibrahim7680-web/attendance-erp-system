import React, { useState } from 'react';
import { Icon } from '../components/Icon';
import { useErp } from '../context/ErpContext';

type AuthCardView = 'login' | 'forgot' | 'session';
type PortalRoleLabel = 'Staff / Faculty' | 'Student' | 'Parent';

const ROLE_PLACEHOLDERS: Record<PortalRoleLabel, string> = {
  'Staff / Faculty': 'priya.nair@sxiet.edu',
  Student: '24CS101@sxiet.edu',
  Parent: 'ramesh.sharma@parent.sxiet.edu',
};

export function LoginPage() {
  const { handleGoogleSignIn, handleEmailSignIn, handlePasswordReset } = useErp();

  const [view, setView] = useState<AuthCardView>('login');
  const [selectedRole, setSelectedRole] = useState<PortalRoleLabel>('Staff / Faculty');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [keepSignedIn, setKeepSignedIn] = useState(true);
  const [resetEmail, setResetEmail] = useState('');
  const [resetSent, setResetSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const onSelectRole = (role: PortalRoleLabel) => {
    setSelectedRole(role);
    setErrorMsg(null);
  };

  const onGoogleClick = async () => {
    setBusy(true);
    setErrorMsg(null);
    try {
      await handleGoogleSignIn();
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/popup-closed-by-user') {
        setErrorMsg('Sign-in popup was closed before completion.');
      } else {
        setErrorMsg(err instanceof Error ? err.message : 'Google sign-in failed.');
      }
    } finally {
      setBusy(false);
    }
  };

  const onSubmitLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg(null);
    try {
      await handleEmailSignIn(email.trim(), password);
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/operation-not-allowed') {
        setErrorMsg(
          'Email/password sign-in is not enabled on this project. Please use "Continue with Google" below.',
        );
      } else if (code === 'auth/invalid-credential' || code === 'auth/user-not-found') {
        setErrorMsg('Invalid email or password. Use "Continue with Google" for SSO access.');
      } else {
        setErrorMsg(err instanceof Error ? err.message : 'Sign-in failed.');
      }
    } finally {
      setBusy(false);
    }
  };

  const onSubmitReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg(null);
    try {
      await handlePasswordReset(resetEmail.trim());
      setResetSent(true);
    } catch {
      // Avoid enumerating whether account exists
      setResetSent(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="bg-light-background text-light-on-background font-body min-h-screen flex flex-col">
      {/* Top Institutional Strip */}
      <header className="w-full bg-light-surface border-b border-light-outline-variant px-gutter-lg py-gutter-md">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-gutter-md">
          <div className="flex items-center gap-gutter-sm">
            <div className="w-9 h-9 rounded-sm bg-light-primary text-light-on-primary flex items-center justify-center">
              <Icon name="school" size={20} />
            </div>
            <div>
              <p className="font-headline text-title-lg text-light-primary leading-tight">
                COLLEGE ERP
              </p>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                St. Xavier&apos;s Institute of Engineering &amp; Technology
              </p>
            </div>
          </div>
          <div className="hidden sm:flex items-center gap-gutter-sm">
            <span className="inline-flex items-center gap-1.5 px-gutter-sm py-gutter-xs rounded-full bg-light-primary-container text-light-on-primary-container font-label text-label-sm">
              <span className="w-2 h-2 rounded-full bg-light-secondary" />
              AY 2026–27 Active
            </span>
          </div>
        </div>
      </header>

      {/* Main Centered Auth Area */}
      <main className="flex-1 flex items-center justify-center p-gutter-md sm:p-gutter-lg">
        <div className="w-full max-w-md flex flex-col gap-gutter-lg">
          {view === 'login' && (
            <section className="bg-light-surface border border-light-outline-variant rounded-md shadow-sm p-gutter-xl">
              <div className="mb-gutter-lg">
                <h1 className="font-headline text-headline-lg text-light-on-surface mb-gutter-xs text-balance">
                  Sign in to College ERP
                </h1>
                <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
                  Enter your institutional credentials to access your academic or administrative workspace.
                </p>
              </div>

              {/* Role Portal Indicator */}
              <div className="mb-gutter-lg">
                <p className="font-label text-label-md text-light-on-surface mb-gutter-xs">
                  Select Portal Role
                </p>
                <div
                  className="grid grid-cols-3 gap-gutter-xs p-gutter-xs rounded bg-light-surface-container-low border border-light-outline-variant"
                  role="tablist"
                  aria-label="Portal role"
                >
                  {(['Staff / Faculty', 'Student', 'Parent'] as PortalRoleLabel[]).map((roleLabel) => {
                    const active = selectedRole === roleLabel;
                    return (
                      <button
                        key={roleLabel}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => onSelectRole(roleLabel)}
                        className={`py-gutter-xs px-gutter-sm rounded-sm font-label text-label-sm whitespace-nowrap transition-colors ${
                          active
                            ? 'bg-light-surface text-light-primary shadow-sm'
                            : 'text-light-on-surface hover:bg-light-surface'
                        }`}
                      >
                        {roleLabel}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Primary Google SSO Button (Firebase Auth) */}
              <button
                type="button"
                disabled={busy}
                onClick={() => void onGoogleClick()}
                className="w-full mb-gutter-md inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-2.5 rounded-sm bg-light-primary text-light-on-primary hover:bg-light-secondary disabled:opacity-60 transition-colors duration-state-change font-label text-label-lg"
              >
                <Icon name="verified_user" size={18} />
                <span>{busy ? 'Signing in...' : 'Continue with Google (SSO)'}</span>
              </button>

              <div className="relative flex items-center gap-gutter-sm mb-gutter-md">
                <div className="flex-1 h-px bg-light-outline-variant" />
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  or institutional email
                </span>
                <div className="flex-1 h-px bg-light-outline-variant" />
              </div>

              <form onSubmit={(e) => void onSubmitLogin(e)} className="flex flex-col gap-gutter-md">
                <label className="flex flex-col gap-gutter-xs w-full">
                  <span className="font-label text-label-md text-light-on-surface">
                    Institutional Email or ID
                  </span>
                  <div className="relative flex items-center">
                    <Icon
                      name="badge"
                      size={18}
                      className="text-light-on-surface-variant absolute left-3 pointer-events-none"
                    />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder={ROLE_PLACEHOLDERS[selectedRole]}
                      required
                      className="w-full rounded-sm border border-light-outline bg-light-surface pl-10 pr-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-secondary focus:ring-1 focus:ring-light-secondary focus:outline-none"
                    />
                  </div>
                </label>

                <label className="flex flex-col gap-gutter-xs w-full">
                  <div className="flex items-center justify-between">
                    <span className="font-label text-label-md text-light-on-surface">Password</span>
                    <button
                      type="button"
                      onClick={() => {
                        setErrorMsg(null);
                        setView('forgot');
                      }}
                      className="font-label text-label-sm text-light-secondary hover:underline"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="relative flex items-center">
                    <Icon
                      name="lock"
                      size={18}
                      className="text-light-on-surface-variant absolute left-3 pointer-events-none"
                    />
                    <input
                      type={showPwd ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter password"
                      autoComplete="current-password"
                      required
                      className="w-full rounded-sm border border-light-outline bg-light-surface pl-10 pr-10 py-gutter-sm font-body text-body-md text-light-on-surface focus:border-light-secondary focus:ring-1 focus:ring-light-secondary focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPwd((v) => !v)}
                      aria-label="Toggle password visibility"
                      className="absolute right-2.5 text-light-on-surface-variant hover:text-light-on-surface p-1"
                    >
                      <Icon name={showPwd ? 'visibility_off' : 'visibility'} size={18} />
                    </button>
                  </div>
                </label>

                <div className="flex items-center justify-between pt-gutter-xs">
                  <label className="inline-flex items-center gap-gutter-sm cursor-pointer">
                    <input
                      type="checkbox"
                      checked={keepSignedIn}
                      onChange={(e) => setKeepSignedIn(e.target.checked)}
                      className="rounded-sm border-light-outline text-light-secondary focus:ring-light-secondary"
                    />
                    <span className="font-body text-body-sm text-light-on-surface-variant">
                      Keep me signed in on this workstation
                    </span>
                  </label>
                </div>

                {errorMsg && (
                  <div className="p-gutter-sm rounded-sm bg-danger-container text-on-danger-container font-body text-body-sm flex items-start gap-gutter-sm">
                    <Icon name="error" size={18} className="shrink-0 mt-0.5" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full mt-gutter-xs inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-2.5 rounded-sm bg-light-secondary text-light-on-secondary hover:bg-light-primary disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-secondary focus-visible:ring-offset-2 transition-colors duration-state-change ease-state-change"
                >
                  <span className="font-label text-label-lg">Sign In to Portal</span>
                  <Icon name="arrow_forward" size={18} />
                </button>
              </form>

              <div className="mt-gutter-lg pt-gutter-md border-t border-light-outline-variant flex items-center justify-between text-light-on-surface-variant">
                <span className="font-body text-body-sm">SSO &amp; Campus ID Supported</span>
                <button
                  type="button"
                  onClick={() => setView('session')}
                  className="font-label text-label-sm text-light-on-surface-variant hover:text-light-on-surface underline"
                >
                  Session Help
                </button>
              </div>
            </section>
          )}

          {view === 'forgot' && (
            <section className="bg-light-surface border border-light-outline-variant rounded-md shadow-sm p-gutter-xl">
              <button
                type="button"
                onClick={() => {
                  setResetSent(false);
                  setView('login');
                }}
                className="inline-flex items-center gap-1 font-label text-label-md text-light-secondary hover:underline mb-gutter-md"
              >
                <Icon name="arrow_back" size={16} />
                <span>Back to Sign In</span>
              </button>
              <h1 className="font-headline text-headline-lg text-light-on-surface mb-gutter-xs">
                Reset Password
              </h1>
              <p className="font-body text-body-md text-light-on-surface-variant mb-gutter-lg">
                Enter your institutional email address to receive a password reset link from the ERP Administrator.
              </p>
              <form onSubmit={(e) => void onSubmitReset(e)} className="flex flex-col gap-gutter-md">
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-light-on-surface">
                    Institutional Email
                  </span>
                  <input
                    type="email"
                    required
                    value={resetEmail}
                    onChange={(e) => setResetEmail(e.target.value)}
                    placeholder="name@sxiet.edu"
                    className="w-full rounded-sm border border-light-outline bg-light-surface px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface focus:border-light-secondary focus:ring-1 focus:ring-light-secondary focus:outline-none"
                  />
                </label>
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full inline-flex items-center justify-center px-gutter-md py-2.5 rounded-sm bg-light-secondary text-light-on-secondary hover:bg-light-primary font-label text-label-lg"
                >
                  <span>Send Reset Link</span>
                </button>
              </form>
              {resetSent && (
                <div className="mt-gutter-md p-gutter-sm rounded-sm bg-info-container text-on-info-container font-body text-body-sm">
                  If an account exists for that email, a reset link has been dispatched.
                </div>
              )}
            </section>
          )}

          {view === 'session' && (
            <section className="bg-light-surface border border-light-outline-variant rounded-md shadow-sm p-gutter-xl">
              <div className="w-10 h-10 rounded-full bg-warning-container text-on-warning-container flex items-center justify-center mb-gutter-md">
                <Icon name="schedule" size={22} />
              </div>
              <h1 className="font-headline text-headline-lg text-light-on-surface mb-gutter-xs">
                Session Expired
              </h1>
              <p className="font-body text-body-md text-light-on-surface-variant mb-gutter-lg">
                For institutional data security, ERP sessions expire after 30 minutes of inactivity. Sign in again to continue.
              </p>
              <button
                type="button"
                onClick={() => setView('login')}
                className="w-full inline-flex items-center justify-center px-gutter-md py-2.5 rounded-sm bg-light-secondary text-light-on-secondary hover:bg-light-primary font-label text-label-lg"
              >
                <span>Return to Sign In</span>
              </button>
            </section>
          )}

          <p className="text-center font-body text-body-sm text-light-on-surface-variant">
            IT Helpdesk: erp-support@sxiet.edu • Ext. 4410 • v4.2 Enterprise
          </p>
        </div>
      </main>
    </div>
  );
}
