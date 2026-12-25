import { beginGoogle, acceptGoogle } from '../Services/google';
import { backendUri } from '../Services/httpClient';
import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import GoogleButton from '../components/GoogleButton';
import { useAuth } from '../components/AuthContext';

function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const hasProcessed = useRef(false); // Track if callback has been processed
  const [loading, setLoading] = useState(false);
  const base = (
    import.meta.env.VITE_GOOGLE_REDIRECT_URI || window.location.origin
  ).replace(/\/+$/, '');
  const redirectUri = base + '/login';
  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const code = urlParams.get('code');

    if (code && !hasProcessed.current) {
      hasProcessed.current = true; // Mark as processed
      if (!acceptGoogle(redirectUri, urlParams)) {
        setError('Google sign-in expired. Please start again in this tab.');
        return;
      }
      setLoading(true);
      setError('');

      fetch(`${backendUri}/auth/google/login/callback`, {
        method: 'POST',
        body: new URLSearchParams({ code }),
        credentials: 'include',
      })
        .then((res) => {
          if (!res.ok) {
            throw new Error(
              res.status === 400
                ? 'Authorization code already used or invalid. Please try logging in again.'
                : 'Failed to authenticate with Google.',
            );
          }
          return login();
        })
        .then((verified) => {
          if (verified) navigate('/', { replace: true });
          else
            setError(
              'Could not verify your session. Check your browser cookies and try again.',
            );
        })
        .catch((err) => {
          console.error('OAuth failed:', err);
          setError(err.message || 'Google authentication failed.');
        })
        .finally(() => setLoading(false));
    }
  }, [login, navigate, redirectUri]);

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    const username = e.target[0].value;
    const password = e.target[1].value;

    if (password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }

    setLoading(true);
    setError('');
    try {
      const response = await fetch(`${backendUri}/Public/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
        credentials: 'include',
      });

      if (response.ok) {
        if (await login()) navigate('/', { replace: true });
        else
          setError(
            'Could not verify your session. Check your browser cookies and try again.',
          );
      } else {
        const errorText = await response.text();
        setError(errorText || 'Invalid username or password.');
      }
    } catch (err) {
      console.error('Login error:', err);
      setError(`Failed to connect to the server: ${err.message}.`);
    } finally {
      setLoading(false);
    }
  };
  const handleGoogleLogin = () => {
    beginGoogle(clientId, redirectUri, setError);
  };

  return (
    <div className="wrap py-9 sm:py-12">
      <div className="auth panel mx-auto p-5 sm:p-8 max-w-md">
        <h1 className="section-title mb-6">Welcome back</h1>
        {error && (
          <div
            role="alert"
            className="mb-4 p-3 bg-red-100 dark:bg-red-900 text-red-700 dark:text-red-200 rounded-lg text-sm"
          >
            {error}
          </div>
        )}
        <form onSubmit={handleLoginSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="Username"
              className="block text-sm font-medium text-text-secondary mb-2"
            >
              Username
            </label>
            <input
              type="text"
              className="field w-full"
              id="Username"
              autoComplete="username"
              placeholder="Your username"
              required
            />
          </div>
          <div>
            <label
              htmlFor="Password"
              className="block text-sm font-medium text-text-secondary mb-2"
            >
              Password
            </label>
            <input
              type="password"
              className="field w-full"
              id="Password"
              autoComplete="current-password"
              placeholder="Your password"
              required
            />
          </div>
          <button type="submit" disabled={loading} className="primary w-full">
            {loading ? 'Logging in…' : 'Log in'}
          </button>
        </form>
        <div className="my-4 text-center text-gray-500 dark:text-gray-400">
          or
        </div>
        <GoogleButton onClick={handleGoogleLogin} />
        <p className="mt-4 text-center text-sm text-gray-600 dark:text-gray-300">
          Don't have an account?{' '}
          <Link
            to="/signup"
            className="text-purple-500 dark:text-brand-400 hover:underline font-medium"
          >
            Sign Up
          </Link>
        </p>
      </div>
    </div>
  );
}

export default Login;
