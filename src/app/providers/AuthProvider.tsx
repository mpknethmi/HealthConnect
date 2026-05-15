import React, { createContext, useContext, useState, useEffect, type ReactNode } from 'react';
import type { User } from '@/types';
import {
  getCurrentUser,
  logout as authLogout,
  login as authLogin,
  loginAsRole as authLoginAsRole,
  register as authRegister,
  updateProfile as authUpdateProfile,
  type LoginResult,
  type RegisterProfileInput,
  type UpdateProfileInput,
} from '@/lib/auth';
import type { UserRole } from '@/types';

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<LoginResult>;
  register: (name: string, email: string, password: string, role: UserRole, profile?: RegisterProfileInput) => Promise<User>;
  updateProfile: (input: UpdateProfileInput) => Promise<User>;
  loginAsRole: (role: UserRole) => Promise<User>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const currentUser = getCurrentUser();
    setUser(currentUser);
    setIsLoading(false);
  }, []);

  const login = async (email: string, password: string) => {
    const result = await authLogin(email, password);
    setUser(result.user);
    return result;
  };

  const register = async (name: string, email: string, password: string, role: UserRole, profile?: RegisterProfileInput) => {
    const newUser = await authRegister(name, email, password, role, profile);
    setUser(newUser);
    return newUser;
  };

  const updateProfile = async (input: UpdateProfileInput) => {
    const nextUser = await authUpdateProfile(input);
    setUser(nextUser);
    return nextUser;
  };

  const loginAsRole = async (role: UserRole) => {
    await new Promise(r => setTimeout(r, 500));
    const u = authLoginAsRole(role);
    setUser(u);
    return u;
  };

  const logout = () => {
    authLogout();
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, isLoading, login, register, updateProfile, loginAsRole, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
