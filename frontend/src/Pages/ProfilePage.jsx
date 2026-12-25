import { useQueryClient } from '@tanstack/react-query';
import React, { useState, useEffect } from 'react';
import Loading from '../components/Loading';
import { Link } from 'react-router-dom';
import { useAuth } from '../components/AuthContext';
import courseService from '../Services/courseService';
import { toast } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';

// Error Boundary Component
class ErrorBoundary extends React.Component {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="text-red-500 text-center">
          Something went wrong. Please try again.
        </div>
      );
    }
    return this.props.children;
  }
}

const ProfilePage = () => {
  const cache = useQueryClient();
  const { user: authUser } = useAuth();
  const [user, setUser] = useState({
    username: 'Guest',
    name: 'Guest',
    gender: 'Not specified',
    email: 'No email provided',
    phone: 'Not specified',
    address: 'Not specified',
    avatar: null,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [saveLoading, setSaveLoading] = useState(false);

  useEffect(() => {
    let isMounted = true;

    const fetchData = async () => {
      setIsLoading(true);
      try {
        const profileData = await cache.fetchQuery({
          queryKey: ['profile'],
          queryFn: courseService.getProfileData,
        });
        if (isMounted) {
          setUser({
            username: profileData.username || authUser?.username || 'Guest',
            name: profileData.name || authUser?.name || 'Guest',
            gender: profileData.gender || authUser?.gender || 'Not specified',
            email: profileData.email || authUser?.email || 'No email provided',
            phone: profileData.phone || authUser?.phone || 'Not specified',
            address:
              profileData.address || authUser?.address || 'Not specified',
            avatar: profileData.avatar || authUser?.avatar || null,
          });
          setIsLoading(false);
        }
      } catch (err) {
        console.error('Failed to fetch profile data:', err);
        if (isMounted) {
          toast.error('Failed to load profile data.');
          if (authUser) {
            setUser({
              username: authUser.username || 'Guest',
              name: authUser.name || 'Guest',
              gender: authUser.gender || 'Not specified',
              email: authUser.email || 'No email provided',
              phone: authUser.phone || 'Not specified',
              address: authUser.address || 'Not specified',
              avatar: authUser.avatar || null,
            });
          }
          setIsLoading(false);
        }
      }
    };

    fetchData();

    return () => {
      isMounted = false;
    };
  }, [authUser, cache]);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setUser((prev) => ({ ...prev, [name]: value }));
  };

  const handleSave = async () => {
    setSaveLoading(true);
    try {
      const formData = new FormData();
      formData.append('username', user.username);
      formData.append('fullName', user.name);
      formData.append('gender', user.gender || '');
      formData.append('email', user.email);
      formData.append('phone', user.phone || '');
      formData.append('address', user.address || '');
      await courseService.updateProfile(formData);
      toast.success('Profile updated successfully!');
      setIsEditing(false);
    } catch (err) {
      console.error('Failed to save user data:', err);
      toast.error('Failed to update profile.');
    } finally {
      setSaveLoading(false);
    }
  };

  if (isLoading) return <Loading />;
  return (
    <ErrorBoundary>
      <div className="wrap max-w-3xl py-9">
        <div className="flex items-center gap-4 mb-7">
          {user.avatar ? (
            <img
              className="size-14 rounded-full object-cover"
              src={user.avatar}
              alt=""
            />
          ) : (
            <span className="size-14 shrink-0 grid place-items-center rounded-full text-brand-400 bg-brand-100 text-xl">
              {user.name[0]}
            </span>
          )}
          <div className="flex-1">
            <h1 className="section-title">{user.name}</h1>
            <p className="text-text-muted text-sm">{user.email}</p>
          </div>
          <Link to="/settings" className="text-sm text-brand-400">
            Settings
          </Link>
        </div>
        <div>
          <div className="panel p-5 sm:p-8">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-lg font-semibold text-white">
                Profile Details
              </h2>
              <button
                onClick={() => setIsEditing(!isEditing)}
                className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors"
              >
                {isEditing ? 'Cancel' : 'Edit Profile'}
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-gray-300">
              <div>
                <p className="font-medium text-gray-200">Username</p>
                {isEditing ? (
                  <input
                    type="text"
                    aria-label="username"
                    name="username"
                    value={user.username}
                    onChange={handleInputChange}
                    className="mt-2 w-full bg-gray-700 text-white rounded-lg p-2 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                ) : (
                  <p className="mt-2">{user.username}</p>
                )}
              </div>
              <div>
                <p className="font-medium text-gray-200">Name</p>
                {isEditing ? (
                  <input
                    type="text"
                    aria-label="name"
                    name="name"
                    value={user.name}
                    onChange={handleInputChange}
                    className="mt-2 w-full bg-gray-700 text-white rounded-lg p-2 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                ) : (
                  <p className="mt-2">{user.name}</p>
                )}
              </div>
              <div>
                <p className="font-medium text-gray-200">Gender</p>
                {isEditing ? (
                  <input
                    type="text"
                    aria-label="gender"
                    name="gender"
                    value={user.gender || ''}
                    onChange={handleInputChange}
                    className="mt-2 w-full bg-gray-700 text-white rounded-lg p-2 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                ) : (
                  <p className="mt-2">{user.gender || 'Not specified'}</p>
                )}
              </div>
              <div>
                <p className="font-medium text-gray-200">Email</p>
                {isEditing ? (
                  <input
                    type="email"
                    aria-label="email"
                    name="email"
                    value={user.email}
                    onChange={handleInputChange}
                    className="mt-2 w-full bg-gray-700 text-white rounded-lg p-2 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                ) : (
                  <p className="mt-2">{user.email}</p>
                )}
              </div>
              <div>
                <p className="font-medium text-gray-200">Phone</p>
                {isEditing ? (
                  <input
                    type="tel"
                    aria-label="phone"
                    name="phone"
                    value={user.phone || ''}
                    onChange={handleInputChange}
                    className="mt-2 w-full bg-gray-700 text-white rounded-lg p-2 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                ) : (
                  <p className="mt-2">{user.phone || 'Not specified'}</p>
                )}
              </div>
              <div>
                <p className="font-medium text-gray-200">Address</p>
                {isEditing ? (
                  <input
                    type="text"
                    aria-label="address"
                    name="address"
                    value={user.address || ''}
                    onChange={handleInputChange}
                    className="mt-2 w-full bg-gray-700 text-white rounded-lg p-2 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                ) : (
                  <p className="mt-2">{user.address || 'Not specified'}</p>
                )}
              </div>
            </div>
            {isEditing && (
              <div className="mt-6 flex justify-end">
                <button
                  onClick={handleSave}
                  disabled={saveLoading}
                  className={`px-6 py-2 rounded-lg transition-colors ${
                    saveLoading ? 'bg-teal-400 cursor-not-allowed' : 'primary'
                  } text-white`}
                >
                  {saveLoading ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </ErrorBoundary>
  );
};

export default ProfilePage;
