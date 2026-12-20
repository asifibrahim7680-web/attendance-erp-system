import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import { auth, logOut, requestPasswordReset, signInWithEmail, signInWithGoogle } from '../lib/firebase';
import { erpApi, type ApiBootstrap } from '../services/api';
import type { NavSection, Role } from '../types';

interface ToastState {
  id: number;
  message: string;
  tone: 'success' | 'info' | 'warning';
}

interface ErpContextValue {
  authLoading: boolean;
  dataLoading: boolean;
  error: string | null;
  firebaseUser: FirebaseUser | null;
  data: ApiBootstrap | null;
  activeNav: NavSection;
  activeViewRole: Role;
  academicYear: string;
  globalSearch: string;
  toast: ToastState | null;
  setActiveNav: (nav: NavSection) => void;
  setActiveViewRole: (role: Role) => void;
  setAcademicYear: (year: string) => void;
  setGlobalSearch: (q: string) => void;
  showToast: (message: string, tone?: 'success' | 'info' | 'warning') => void;
  dismissToast: () => void;
  refreshData: () => Promise<void>;
  handleGoogleSignIn: () => Promise<void>;
  handleEmailSignIn: (email: string, password: string) => Promise<void>;
  handlePasswordReset: (email: string) => Promise<void>;
  handleSignOut: () => Promise<void>;
}

const ErpContext = createContext<ErpContextValue | null>(null);

export function ErpProvider({ children }: { children: React.ReactNode }) {
  const [authLoading, setAuthLoading] = useState(true);
  const [dataLoading, setDataLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [data, setData] = useState<ApiBootstrap | null>(null);
  const [activeNav, setActiveNav] = useState<NavSection>('dashboard');
  const [activeViewRole, setActiveViewRoleState] = useState<Role>('faculty');
  const [academicYear, setAcademicYear] = useState('AY 2026–27');
  const [globalSearch, setGlobalSearch] = useState('');
  const [toast, setToast] = useState<ToastState | null>(null);

  const showToast = useCallback((message: string, tone: 'success' | 'info' | 'warning' = 'success') => {
    setToast({ id: Date.now(), message, tone });
  }, []);

  const dismissToast = useCallback(() => setToast(null), []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(t);
  }, [toast]);

  const refreshData = useCallback(async () => {
    if (!auth.currentUser) {
      setData(null);
      return;
    }
    setDataLoading(true);
    setError(null);
    try {
      const payload = await erpApi.bootstrap();
      setData(payload);
      setAcademicYear(payload.settings.academicYear || 'AY 2026–27');
      setActiveViewRoleState((prev) =>
        payload.user.role === 'super_admin' ? prev : payload.user.role,
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to load ERP data.';
      setError(msg);
    } finally {
      setDataLoading(false);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        setAuthLoading(false);
        setDataLoading(true);
        setError(null);
        try {
          const payload = await erpApi.bootstrap();
          setData(payload);
          setAcademicYear(payload.settings.academicYear || 'AY 2026–27');
          setActiveViewRoleState(payload.user.role);
        } catch (err) {
          setError(err instanceof Error ? err.message : 'Failed to connect to College ERP server.');
        } finally {
          setDataLoading(false);
        }
      } else {
        setData(null);
        setActiveNav('dashboard');
        setAuthLoading(false);
        setDataLoading(false);
      }
    });
    return () => unsub();
  }, []);

  // Only server-verified super_admin can preview other role dashboard layouts
  const setActiveViewRole = useCallback(
    (role: Role) => {
      if (data?.user.role !== 'super_admin') return;
      setActiveViewRoleState(role);
      setActiveNav('dashboard');
      showToast(`Previewing ${role.replace('_', ' ')} workspace`, 'info');
    },
    [data?.user.role, showToast],
  );

  const handleGoogleSignIn = useCallback(async () => {
    setError(null);
    await signInWithGoogle();
  }, []);

  const handleEmailSignIn = useCallback(async (email: string, password: string) => {
    setError(null);
    await signInWithEmail(email, password);
  }, []);

  const handlePasswordReset = useCallback(async (email: string) => {
    await requestPasswordReset(email);
  }, []);

  const handleSignOut = useCallback(async () => {
    await logOut();
    setData(null);
    setActiveNav('dashboard');
    setGlobalSearch('');
  }, []);

  return (
    <ErpContext.Provider
      value={{
        authLoading,
        dataLoading,
        error,
        firebaseUser,
        data,
        activeNav,
        activeViewRole,
        academicYear,
        globalSearch,
        toast,
        setActiveNav,
        setActiveViewRole,
        setAcademicYear,
        setGlobalSearch,
        showToast,
        dismissToast,
        refreshData,
        handleGoogleSignIn,
        handleEmailSignIn,
        handlePasswordReset,
        handleSignOut,
      }}
    >
      {children}
    </ErpContext.Provider>
  );
}

export function useErp() {
  const ctx = useContext(ErpContext);
  if (!ctx) throw new Error('useErp must be used inside ErpProvider');
  return ctx;
}
