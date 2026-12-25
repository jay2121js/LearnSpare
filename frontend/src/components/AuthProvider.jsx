import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from './AuthContext';

import { backendUri, readSession, sessionEnded } from '../Services/httpClient';

function hasSessionHint() {
  try {
    return localStorage.getItem('isLoggedIn') === 'true';
  } catch {
    return true; // Storage might be disabled. Let the API check the cookie.
  }
}

function rememberSession(active) {
  try {
    localStorage.removeItem('user');
    if (active) localStorage.setItem('isLoggedIn', 'true');
    else localStorage.removeItem('isLoggedIn');
  } catch {
    // Only a hint. The server remains the source of the signed-in identity.
  }
}

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(hasSessionHint);
  const version = useRef(0);
  const navigate = useNavigate();

  const clearSession = useCallback(() => {
    version.current++;
    rememberSession(false);
    setUser(null);
    setIsLoading(false);
  }, []);

  const fetchSession = useCallback(async (signal) => {
    const current = ++version.current;
    setIsLoading(true);
    try {
      const data = await readSession(signal);
      if (signal?.aborted || current !== version.current) return false;
      if (!data?.role) {
        clearSession();
        return false;
      }
      rememberSession(true);
      setUser(data);
      return true;
    } catch {
      if (!signal?.aborted && current === version.current) setUser(null);
      return false;
    } finally {
      if (current === version.current && !signal?.aborted) setIsLoading(false);
    }
  }, [clearSession]);

  useEffect(() => {
    const controller = new AbortController();
    if (hasSessionHint()) {
      // StrictMode runs a development-only setup and cleanup before mounting.
      queueMicrotask(() => {
        if (!controller.signal.aborted) fetchSession(controller.signal);
      });
    }
    const syncSession = (event) => {
      if (event.key !== 'isLoggedIn' && event.key !== null) return;
      if (hasSessionHint()) fetchSession(controller.signal);
      else clearSession();
    };
    window.addEventListener('storage', syncSession);
    window.addEventListener(sessionEnded, clearSession);
    return () => {
      controller.abort();
      window.removeEventListener('storage', syncSession);
      window.removeEventListener(sessionEnded, clearSession);
    };
  }, [clearSession, fetchSession]);

  const logout = async () => {
    try {
      await fetch(`${backendUri}/Public/logout`, { method: 'POST', credentials: 'include' });
    } catch (err) {
      console.error('Could not reach the server to sign out.', err);
    } finally {
      clearSession();
      navigate('/login', { replace: true });
    }
  };

  const getAuthHeaders = () => ({ 'Content-Type': 'application/json' });

  return (
    <AuthContext.Provider value={{
      isLoggedIn: Boolean(user), user, login: fetchSession, logout, getAuthHeaders, fetchSession, isLoading,
    }}>
      {children}
    </AuthContext.Provider>
  );
};
