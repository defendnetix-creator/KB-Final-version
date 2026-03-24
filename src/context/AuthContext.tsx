import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../supabaseClient';
import apiClient from '../services/apiClient';

interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: 'ADMIN' | 'USER';
  status?: string;
  organization: {
    id: string;
    name: string;
  };
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  login: (token: string, user: User) => void;
  logout: () => void;
  loading: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const clearStoredAuth = () => {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
};

/**
 * Read a local JWT (email/password login) from localStorage.
 * Returns null if missing, malformed, wrong type, or expired.
 * Supabase tokens are NOT returned here — they are handled by onAuthStateChange.
 */
const getValidLocalJwt = (): string | null => {
  try {
    const token = localStorage.getItem('token');
    if (!token) return null;

    const parts = token.split('.');
    if (parts.length !== 3) return null;

    const payload = JSON.parse(atob(parts[1]));

    // Must be a local JWT — Supabase tokens have 'sub', local ones have 'id' + 'orgId'
    if (!(payload.id && payload.orgId && !payload.sub)) return null;

    // Reject if expired
    if (payload.exp && Date.now() / 1000 > payload.exp) {
      clearStoredAuth();
      return null;
    }

    return token;
  } catch {
    return null;
  }
};

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser]       = useState<User | null>(null);
  const [token, setToken]     = useState<string | null>(null);
  /**
   * SECURITY: always start as true.
   * We NEVER trust localStorage alone — every page load must validate the
   * token with the server before protected routes are rendered.
   */
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    let cancelled = false;

    /**
     * Hit /auth/me with the given token.
     * On success: update state with fresh server data (role, status, org).
     * On failure: wipe all auth state.
     * Returns true if validation succeeded.
     */
    const validateToken = async (accessToken: string): Promise<boolean> => {
      try {
        const res = await apiClient.get('/auth/me', {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        if (cancelled) return false;

        const freshUser: User = res.data;
        setUser(freshUser);
        setToken(accessToken);
        localStorage.setItem('token', accessToken);
        localStorage.setItem('user', JSON.stringify(freshUser));
        return true;
      } catch (err: any) {
        if (cancelled) return false;

        if (err.response?.status === 403 && err.response?.data?.code === 'SUSPENDED') {
          clearStoredAuth();
          try { await supabase.auth.signOut(); } catch { /* ignore */ }
          navigate('/login?suspended=true');
          return false;
        }

        // Any other error (401, 500, network) → token is invalid; clear everything
        clearStoredAuth();
        setUser(null);
        setToken(null);
        return false;
      }
    };

    /**
     * Fallback: if Supabase's onAuthStateChange never fires (offline / SDK issue),
     * try the local JWT after 3 s. If that also fails, clear state and unblock loading.
     */
    const timeoutId = setTimeout(async () => {
      if (cancelled) return;

      const localToken = getValidLocalJwt();
      if (localToken) {
        await validateToken(localToken);
      } else {
        clearStoredAuth();
        setUser(null);
        setToken(null);
      }
      if (!cancelled) setLoading(false);
    }, 3000);

    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (_event, session) => {
      // Supabase fired — cancel the timeout fallback
      clearTimeout(timeoutId);
      if (cancelled) return;

      if (session?.access_token) {
        // Google / Supabase OAuth session — validate with server
        await validateToken(session.access_token);
      } else {
        // No Supabase session. Check for a local JWT (email/password login).
        const localToken = getValidLocalJwt();
        if (localToken) {
          await validateToken(localToken);
        } else {
          // No valid session of any kind — clear everything
          clearStoredAuth();
          setUser(null);
          setToken(null);
        }
      }

      if (!cancelled) setLoading(false);
    });

    return () => {
      cancelled = true;
      clearTimeout(timeoutId);
      subscription.unsubscribe();
    };
  }, []);

  const login = (newToken: string, newUser: User) => {
    setToken(newToken);
    setUser(newUser);
    localStorage.setItem('token', newToken);
    localStorage.setItem('user', JSON.stringify(newUser));
  };

  const logout = async () => {
    try { await supabase.auth.signOut(); } catch { /* ignore if offline */ }
    setToken(null);
    setUser(null);
    clearStoredAuth();
    navigate('/login');
  };

  return (
    <AuthContext.Provider value={{ user, token, login, logout, loading }}>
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
