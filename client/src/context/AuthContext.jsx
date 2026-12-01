import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import api from '../api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('cbt_user')) || null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(() => !!localStorage.getItem('cbt_token'));

  const logout = useCallback(() => {
    localStorage.removeItem('cbt_token');
    localStorage.removeItem('cbt_user');
    setUser(null);
  }, []);

  const login = useCallback((token, userData) => {
    localStorage.setItem('cbt_token', token);
    localStorage.setItem('cbt_user', JSON.stringify(userData));
    setUser(userData);
  }, []);

  // Confirm the stored token is still valid when the app opens
  useEffect(() => {
    if (!localStorage.getItem('cbt_token')) {
      setLoading(false);
      return;
    }
    api
      .get('/auth/me')
      .then((res) => {
        localStorage.setItem('cbt_user', JSON.stringify(res.data.user));
        setUser(res.data.user);
      })
      .catch((err) => {
        // Only drop the session if the server rejected it, not on a network blip
        if (err.response?.status === 401) logout();
      })
      .finally(() => setLoading(false));
  }, [logout]);

  useEffect(() => {
    const onLogout = () => logout();
    window.addEventListener('cbt:logout', onLogout);
    return () => window.removeEventListener('cbt:logout', onLogout);
  }, [logout]);

  const value = useMemo(() => ({ user, loading, login, logout }), [user, loading, login, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
