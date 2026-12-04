const TOKEN_KEY = "crackit_auth_token";
const USER_KEY = "crackit_auth_user";

export function getToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token: string): void {
  try {
    localStorage.setItem(TOKEN_KEY, token);
  } catch {}
}

export function clearToken(): void {
  try {
    localStorage.removeItem(TOKEN_KEY);
  } catch {}
}

export interface StoredUser {
  id: string;
  full_name: string;
  email: string;
  role?: string;
  is_verified?: boolean;
  target_job_role?: string;
  experience_level?: string;
  streak_count?: number;
  profile_photo?: string | null;
}

export function getUser(): StoredUser | null {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function setUser(user: StoredUser): void {
  try {
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  } catch {}
}

export function clearUser(): void {
  try {
    localStorage.removeItem(USER_KEY);
  } catch {}
}

export function clearAuth(): void {
  clearToken();
  clearUser();
}
