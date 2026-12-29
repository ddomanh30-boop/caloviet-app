import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useAppConfig } from './AppConfigContext';
import {
  apiFetchMe,
  apiLogin,
  apiRegister,
  isUserPro,
  loadStoredAuth,
  saveStoredAuth,
} from '../services/authService';
import { AuthUser } from '../types';

interface AuthActionResult {
  ok: boolean;
  error?: string;
  user?: AuthUser;
}

interface AuthContextValue {
  authReady: boolean;
  user: AuthUser | null;
  token: string | null;
  isLoggedIn: boolean;
  isPro: boolean;
  login: (email: string, password: string) => Promise<AuthActionResult>;
  register: (name: string, email: string, password: string) => Promise<AuthActionResult>;
  logout: () => Promise<void>;
  refreshMe: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { backendUrl } = useAppConfig();
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setToken] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const stored = await loadStoredAuth();
      if (cancelled) return;
      if (stored) {
        setToken(stored.token);
        setUser(stored.user);
        // Refresh user & subscription state in background
        const res = await apiFetchMe(backendUrl, stored.token);
        if (!cancelled && res.ok && res.data?.user) {
          setUser(res.data.user);
          await saveStoredAuth({ token: stored.token, user: res.data.user });
        } else if (!cancelled && res.status === 401) {
          setToken(null);
          setUser(null);
          await saveStoredAuth(null);
        }
      }
      if (!cancelled) setAuthReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [backendUrl]);

  const login = useCallback(
    async (email: string, password: string): Promise<AuthActionResult> => {
      const res = await apiLogin(backendUrl, { email, password });
      if (!res.ok || !res.data?.token || !res.data?.user) {
        return { ok: false, error: res.error || 'Đăng nhập chưa thành công.' };
      }
      setToken(res.data.token);
      setUser(res.data.user);
      await saveStoredAuth({ token: res.data.token, user: res.data.user });
      return { ok: true, user: res.data.user };
    },
    [backendUrl]
  );

  const register = useCallback(
    async (name: string, email: string, password: string): Promise<AuthActionResult> => {
      const res = await apiRegister(backendUrl, { name, email, password });
      if (!res.ok || !res.data?.token || !res.data?.user) {
        return { ok: false, error: res.error || 'Tạo tài khoản chưa thành công.' };
      }
      setToken(res.data.token);
      setUser(res.data.user);
      await saveStoredAuth({ token: res.data.token, user: res.data.user });
      return { ok: true, user: res.data.user };
    },
    [backendUrl]
  );

  const logout = useCallback(async () => {
    setToken(null);
    setUser(null);
    await saveStoredAuth(null);
  }, []);

  const refreshMe = useCallback(async () => {
    if (!token) return;
    const res = await apiFetchMe(backendUrl, token);
    if (res.ok && res.data?.user) {
      setUser(res.data.user);
      await saveStoredAuth({ token, user: res.data.user });
    } else if (res.status === 401) {
      setToken(null);
      setUser(null);
      await saveStoredAuth(null);
    }
  }, [backendUrl, token]);

  const value = useMemo<AuthContextValue>(
    () => ({
      authReady,
      user,
      token,
      isLoggedIn: Boolean(user && token),
      isPro: isUserPro(user),
      login,
      register,
      logout,
      refreshMe,
    }),
    [authReady, user, token, login, register, logout, refreshMe]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
