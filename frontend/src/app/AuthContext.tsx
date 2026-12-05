import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

import { type MeResponse, authApi } from "../lib/api";
import {
  clearAuth,
  getToken,
  getUser,
  setToken,
  setUser,
  type StoredUser,
} from "../lib/auth";

export interface AuthUser extends StoredUser {
  role?: string;
  is_verified?: boolean;
  profile_photo?: string | null;
  target_job_role?: string;
  experience_level?: string;
  streak_count?: number;
}

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  signup: (fullName: string, email: string, password: string) => Promise<void>;
  logout: () => void;
  updateUser: (partial: Partial<AuthUser>) => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUserState] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  const syncFromMe = useCallback(async () => {
    try {
      const me: MeResponse = await authApi.me();
      const fullUser: AuthUser = {
        id: me.id,
        full_name: me.full_name,
        email: me.email,
        role: me.role,
        is_verified: me.is_verified,
        target_job_role: me.target_job_role,
        experience_level: me.experience_level,
        streak_count: me.streak_count,
      };
      setUserState(fullUser);
      setUser(fullUser);
    } catch {
      clearAuth();
      setUserState(null);
    }
  }, []);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setLoading(false);
      return;
    }

    const cached = getUser();
    if (cached) setUserState(cached);

    syncFromMe().finally(() => setLoading(false));
  }, [syncFromMe]);

  useEffect(() => {
    const onUnauthorized = () => {
      clearAuth();
      setUserState(null);
    };
    window.addEventListener("crackit:unauthorized", onUnauthorized);
    return () => window.removeEventListener("crackit:unauthorized", onUnauthorized);
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const res = await authApi.login(email, password);
    setToken(res.access_token);
    const u: AuthUser = res.user;
    setUser(u);
    setUserState(u);
  }, []);

  const signup = useCallback(
    async (fullName: string, email: string, password: string) => {
      const res = await authApi.signup(fullName, email, password);
      setToken(res.access_token);
      const u: AuthUser = res.user;
      setUser(u);
      setUserState(u);
    },
    [],
  );

  const logout = useCallback(() => {
    clearAuth();
    setUserState(null);
  }, []);

  const updateUser = useCallback((partial: Partial<AuthUser>) => {
    setUserState((prev) => {
      if (!prev) return prev;
      const next = { ...prev, ...partial };
      setUser(next);
      return next;
    });
  }, []);

  const refreshUser = useCallback(async () => {
    if (!getToken()) return;
    await syncFromMe();
  }, [syncFromMe]);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAuthenticated: user !== null,
        login,
        signup,
        logout,
        updateUser,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
