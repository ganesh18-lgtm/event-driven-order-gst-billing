import { createContext, useContext, useState, type ReactNode } from 'react';
import { api } from '../api';
import type { AuthResponse, User } from '../types';

interface AuthContextValue {
  user: User | null;
  loginWithResponse: (auth: AuthResponse) => void;
  updateUser: (user: User) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function loadSavedUser(): User | null {
  try {
    const raw = localStorage.getItem('gst_user');
    return raw ? (JSON.parse(raw) as User) : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(loadSavedUser);

  function loginWithResponse(auth: AuthResponse) {
    localStorage.setItem('gst_access_token', auth.access_token);
    localStorage.setItem('gst_user', JSON.stringify(auth.user));
    setUser(auth.user);
  }

  function updateUser(nextUser: User) {
    localStorage.setItem('gst_user', JSON.stringify(nextUser));
    setUser(nextUser);
  }

  function logout() {
    api.logout().catch(() => {
      // Clear local credentials even if network call fails
    });
    localStorage.removeItem('gst_access_token');
    localStorage.removeItem('gst_user');
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, loginWithResponse, updateUser, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
