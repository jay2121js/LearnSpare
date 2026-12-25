// src/App.jsx
import React, { Suspense } from 'react';
import { Link, Navigate, Outlet, Routes, Route } from 'react-router-dom';
import { useAuth } from './components/AuthContext';
import { AuthProvider } from './components/AuthProvider';
import Layout from './components/Layout';
import ErrorBoundary from './components/ErrorBoundary';
import './index.css'; // Ensure Tailwind CSS is applied
import Loading from './components/Loading'; // Import the Loading component

// The video player loads separately inside the classroom.
import HomePage from './Pages/HomePage';
const Verify = React.lazy(() => import('./Pages/Verify'));
const Login = React.lazy(() => import('./Pages/Login'));
const Signup = React.lazy(() => import('./Pages/Signup'));
const MyLearning = React.lazy(() => import('./components/MyLearning'));
const ProfilePage = React.lazy(() => import('./Pages/ProfilePage'));
const CourseDetailPage = React.lazy(() => import('./Pages/CourseDetail'));
const CoursesPage = React.lazy(() => import('./Pages/CoursesPage'));
const AboutUsPage = React.lazy(() => import('./Pages/AboutUs'));
const VideoStreamingPage = React.lazy(() => import('./Pages/VideoStreaming'));
const SettingsPage = React.lazy(() => import('./Pages/SettingsPage'));

function RequireSession() {
  const { isLoading, isLoggedIn } = useAuth();
  if (isLoading) return <Loading />;
  return isLoggedIn ? <Outlet /> : <Navigate to="/login" replace />;
}

const App = () => {
  return (
    <AuthProvider>
      <ErrorBoundary>
        <Suspense fallback={<Loading />}>
          <Routes>
            <Route element={<Layout />}>
              <Route path="/verify/:code" element={<Verify />} />
              <Route path="/login" element={<Login />} />
              <Route path="/signup" element={<Signup />} />
              <Route path="/" element={<HomePage />} />
              <Route path="/CoursePage" element={<CoursesPage />} />
              <Route path="/my-learning" element={<MyLearning />} />
              <Route path="/courses/:courseId" element={<CourseDetailPage />} />
              <Route
                path="*"
                element={
                  <div className="wrap text-center py-24">
                    <p className="text-brand-400">404</p>
                    <h1 className="section-title my-5">Page not found</h1>
                    <Link className="primary" to="/CoursePage">
                      Browse courses
                    </Link>
                  </div>
                }
              />
              <Route path="/about" element={<AboutUsPage />} />
              <Route element={<RequireSession />}>
                <Route path="/profile" element={<ProfilePage />} />
                <Route
                  path="/stream/:courseId"
                  element={<VideoStreamingPage />}
                />
                <Route path="/settings" element={<SettingsPage />} />
              </Route>
            </Route>
          </Routes>
        </Suspense>
      </ErrorBoundary>
    </AuthProvider>
  );
};

export default App;
