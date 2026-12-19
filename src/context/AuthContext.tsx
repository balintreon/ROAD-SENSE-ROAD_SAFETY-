import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, setUnauthorizedHandler, tokenStore } from '../services/api';
import type { User } from '../types';

interface AuthState {
  user: User | null;
  token: string | null;
  checking: boolean;
  login: (identifier: string, password: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(tokenStore.get());
  const [user, setUser] = useState<User | null>(null);
  const [checking, setChecking] = useState<boolean>(!!tokenStore.get());

  const logout = useCallback(() => {
    if (tokenStore.get()) api('/api/auth/logout', { method: 'POST' }).catch(() => {});
    tokenStore.clear();
    setToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => { tokenStore.clear(); setToken(null); setUser(null); });
  }, []);

  // Validate a stored token on load
  useEffect(() => {
    if (!token) { setChecking(false); return; }
    let cancelled = false;
    api<{ user: User }>('/api/auth/me')
      .then((r) => { if (!cancelled) setUser(r.user); })
      .catch(() => { if (!cancelled) { tokenStore.clear(); setToken(null); } })
      .finally(() => { if (!cancelled) setChecking(false); });
    return () => { cancelled = true; };
  }, [token]);

  const login = useCallback(async (identifier: string, password: string) => {
    const r = await api<{ token: string; user: User }>('/api/auth/login', { method: 'POST', body: { identifier, password } });
    tokenStore.set(r.token);
    setUser(r.user);
    setToken(r.token);
  }, []);

  const value = useMemo(() => ({ user, token, checking, login, logout }), [user, token, checking, login, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
