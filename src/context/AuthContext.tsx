import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { supabase, Session, User } from '../lib/supabase';

export interface Msg91AuthUser {
  id: string;
  email?: string;
  phone?: string;
  app_metadata?: Record<string, any>;
  user_metadata?: Record<string, any>;
}

export interface Msg91AuthSession {
  access_token: string;
  expires_at?: number;
  user: Msg91AuthUser;
}

interface AuthContextType {
  session: Session | Msg91AuthSession | null;
  user: User | Msg91AuthUser | null;
  setMsg91Auth: (user: Msg91AuthUser, session: Msg91AuthSession) => void;
  getAccessToken: () => string | null;
  signOut: () => Promise<void>;
  isLoading: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [supabaseSession, setSupabaseSession] = useState<Session | null>(null);
  const [supabaseUser, setSupabaseUser] = useState<User | null>(null);
  // Keep custom MSG91 OTP session token strictly in React memory (never localStorage/sessionStorage)
  const [msg91Session, setMsg91Session] = useState<Msg91AuthSession | null>(null);
  const [msg91User, setMsg91User] = useState<Msg91AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // Get initial Supabase session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSupabaseSession(session);
      setSupabaseUser(session?.user ?? null);
      setIsLoading(false);
    });

    // Listen for Supabase auth changes
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSupabaseSession(session);
      setSupabaseUser(session?.user ?? null);
      if (session?.user) {
        setMsg91Session(null);
        setMsg91User(null);
      }
      setIsLoading(false);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  const setMsg91Auth = useCallback((user: Msg91AuthUser, session: Msg91AuthSession) => {
    setMsg91User(user);
    setMsg91Session(session);
  }, []);

  const getAccessToken = useCallback(() => {
    return supabaseSession?.access_token || msg91Session?.access_token || null;
  }, [supabaseSession, msg91Session]);

  const signOut = useCallback(async () => {
    setMsg91Session(null);
    setMsg91User(null);
    await supabase.auth.signOut();
  }, []);

  const session = supabaseSession || msg91Session;
  const user = supabaseUser || msg91User;

  return (
    <AuthContext.Provider
      value={{ session, user, setMsg91Auth, getAccessToken, signOut, isLoading }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
