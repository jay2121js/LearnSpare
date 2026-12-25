import { beginGoogle, acceptGoogle } from '../Services/google';
import { backendUri } from '../Services/httpClient';
import React, { useEffect, useState, useRef } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../components/AuthContext';

function Signup() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    username: '',
    password: '',
    name: '',
    gender: '',
    email: '',
    phone: '',
    address: '',
    role: 'STUDENT',
  });
  const hasFetched = useRef(false); // Prevents multiple OAuth fetch requests

  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
  const base = (
    import.meta.env.VITE_GOOGLE_REDIRECT_URI || window.location.origin
  ).replace(/\/+$/, '');
  const redirectUri = base + '/signup';

  const role = sessionStorage.getItem('oauth_role');

  // Handle Google OAuth callback
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const code = urlParams.get('code');

    if (code && !hasFetched.current) {
      hasFetched.current = true; // Block duplicate requests
      if (!acceptGoogle(redirectUri, urlParams)) {
        setError('Google sign-in expired. Please start again in this tab.');
        return;
      }
      setLoading(true);
      setError('');

      fetch(`${backendUri}/auth/google/signup/callback`, {
        method: 'POST',
        body: new URLSearchParams({ code, role }),
        credentials: 'include',
      })
        .then((res) => {
          if (!res.ok) {
            return res.json().then((data) => {
              throw new Error(
                data.error ||
                  `HTTP ${res.status}: Failed to authenticate with Google`,
              );
            });
          }
          return login();
        })
        .then((verified) => {
          if (verified) {
            sessionStorage.removeItem('oauth_role');
            navigate('/', { replace: true });
          } else {
            setError(
              'Could not verify your session. Check your browser cookies and try again.',
            );
          }
        })
        .catch((err) => {
          console.error('OAuth failed:', err);
          if (err.message.includes('Account already exists')) {
            setError(
              'This Google account is already registered. Please log in instead.',
            );
          } else {
            setError(err.message || 'Google authentication failed.');
          }
        })
        .finally(() => setLoading(false));
    }
  }, [navigate, login, role, redirectUri]);

  // Update form data on input change
  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData({ ...formData, [name]: value });
    setError('');
  };

  // Handle manual form submission
  const handleSignupSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    // Basic form validation
    if (
      formData.password.length < 8 ||
      new TextEncoder().encode(formData.password).length > 72
    ) {
      setError('Password must be at least 8 characters and at most 72 bytes.');
      setLoading(false);
      return;
    }

    if (formData.phone && !/^\d{10}$/.test(formData.phone)) {
      setError('Phone number must be exactly 10 digits.');
      setLoading(false);
      return;
    }

    if (!/^[\w-.]+@([\w-]+\.)+[\w-]{2,4}$/.test(formData.email)) {
      setError('Please enter a valid email address (e.g., user@example.com).');
      setLoading(false);
      return;
    }

    try {
      const response = await fetch(`${backendUri}/Public/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ ...formData, phone: formData.phone || null }),
      });

      if (response.ok) {
        if (await login()) navigate('/', { replace: true });
        else setError('Account created. Please log in to verify your session.');
      } else {
        const errorText = await response.text();
        setError(errorText || 'Failed to sign up. Please try again.');
      }
    } catch (err) {
      console.error('Signup error:', err);
      setError(
        'Failed to connect to the server. Please check your connection.',
      );
    } finally {
      setLoading(false);
    }
  };

  // Trigger Google OAuth signup
  const handleGoogleSignup = (role_value) => {
    sessionStorage.setItem('oauth_role', role_value);
    beginGoogle(clientId, redirectUri, setError);
  };

  return (
    <div className="wrap py-9 sm:py-12">
      <div className="auth panel mx-auto p-5 sm:p-8 max-w-2xl registration">
        <h1 className="section-title mb-6">Create your account</h1>
        {error && (
          <div
            role="alert"
            className="mb-4 p-3 bg-red-100 dark:bg-red-900 text-red-700 dark:text-red-200 rounded-md text-sm font-medium"
          >
            {error}
          </div>
        )}

        <form
          onSubmit={handleSignupSubmit}
          className="grid sm:grid-cols-2 gap-4"
        >
          {[
            {
              label: 'Username',
              name: 'username',
              type: 'text',
              required: true,
              placeholder: 'Enter username',
            },
            {
              label: 'Full Name',
              name: 'name',
              type: 'text',
              placeholder: 'Your full name',
            },
            {
              label: 'Email',
              name: 'email',
              type: 'email',
              required: true,
              placeholder: 'you@example.com',
            },
            {
              label: 'Phone',
              name: 'phone',
              type: 'text',
              placeholder: '1234567890',
            },
            {
              label: 'Address',
              name: 'address',
              type: 'text',
              placeholder: 'Your address',
            },
            {
              label: 'Password',
              name: 'password',
              type: 'password',
              required: true,
              placeholder: 'Create password',
            },
          ].map(({ label, name, type, required, placeholder }) => (
            <div key={name}>
              <label
                htmlFor={name}
                className="block text-sm font-medium text-gray-300 mb-1"
              >
                {label}
              </label>
              <input
                id={name}
                type={type}
                name={name}
                required={required}
                value={formData[name]}
                onChange={handleInputChange}
                placeholder={placeholder}
                className="field w-full"
                disabled={loading}
              />
            </div>
          ))}

          <div>
            <label
              htmlFor="gender"
              className="block text-sm font-medium text-gray-300 mb-1"
            >
              Gender
            </label>
            <select
              id="gender"
              name="gender"
              value={formData.gender}
              onChange={handleInputChange}
              className="field w-full"
              disabled={loading}
            >
              <option value="">Select gender</option>
              <option value="MALE">Male</option>
              <option value="FEMALE">Female</option>
              <option value="OTHER">Other</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              I am a:
            </label>
            <div className="flex items-center gap-6 text-sm text-gray-700 dark:text-gray-300">
              {['STUDENT', 'TEACHER'].map((roleOption) => (
                <label key={roleOption} className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="role"
                    value={roleOption}
                    checked={formData.role === roleOption}
                    onChange={handleInputChange}
                    className="accent-brand-400 w-4 h-4"
                    disabled={loading}
                  />
                  {roleOption === 'STUDENT' ? 'Student' : 'Teacher'}
                </label>
              ))}
            </div>
          </div>

          <button
            type="submit"
            className="primary w-full sm:col-span-2"
            disabled={loading}
          >
            {loading ? 'Loading...' : 'Sign Up'}
          </button>
        </form>

        <div className="my-4 text-center text-gray-400 text-sm">or</div>

        <div className="grid sm:grid-cols-2 gap-3">
          <button
            onClick={() => handleGoogleSignup('STUDENT')}
            disabled={loading}
            className="field w-full text-sm hover:bg-surface-hover"
          >
            Sign up with Google as Student
          </button>
          <button
            onClick={() => handleGoogleSignup('TEACHER')}
            disabled={loading}
            className="field w-full text-sm hover:bg-surface-hover"
          >
            Sign up with Google as Teacher
          </button>
        </div>

        <p className="mt-6 text-center text-sm font-medium text-gray-600 dark:text-gray-400">
          Already have an account?{' '}
          <Link
            to="/login"
            className="text-purple-600 dark:text-brand-400 hover:underline font-semibold"
          >
            Login
          </Link>
        </p>
      </div>
    </div>
  );
}

export default Signup;
