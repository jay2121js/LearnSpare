import { StudyContext, createStudy } from '../lib/study';
import { Suspense, useLayoutEffect, useState, useEffect } from 'react';
import { Outlet, Link, useLocation, useNavigationType } from 'react-router-dom';
import {
  useQueryClient,
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query';
import { ToastContainer } from 'react-toastify';
import { useAuth } from './AuthContext';
import Navbar from './Navbar';
import { lazy } from 'react';
const CourseForm = lazy(() => import('./CourseForm'));
import Loading from './Loading';
import ErrorBoundary from './ErrorBoundary';
import client from '../Services/httpClient';

function SessionPages() {
  const { user } = useAuth();
  const [study] = useState(() => createStudy(user));
  useEffect(() => study.start(), [study]);
  const cache = useQueryClient();
  useEffect(() => {
    const id = client.interceptors.response.use((response) => {
      if (
        response.config.method !== 'get' &&
        !response.config.url.startsWith('/User/study') &&
        !response.config.url.startsWith('/User/academy') &&
        (!response.config.url.startsWith('/Instructor/academy') ||
          response.config.url.endsWith('/publication')) &&
        !response.config.url.startsWith('/User/notifications') &&
        !response.config.url.endsWith('/announcements')
      )
        cache.invalidateQueries({
          predicate: ({ queryKey: [key] }) =>
            response.config.url.startsWith('/Instructor/teaching/')
              ? ['roster', 'teaching-summary', 'details'].includes(key)
              : !['inbox', 'roster'].includes(key),
        });
      return response;
    });
    return () => client.interceptors.response.eject(id);
  }, [cache]);
  const { pathname } = useLocation();
  return (
    <StudyContext.Provider value={study}>
      <ErrorBoundary key={pathname}>
        <Suspense fallback={<Loading />}>
          <Outlet />
        </Suspense>
      </ErrorBoundary>
    </StudyContext.Provider>
  );
}

function makeClient(identity) {
  return {
    identity,
    cache: new QueryClient({
      defaultOptions: {
        queries: {
          staleTime: 60000,
          refetchOnWindowFocus: false,
          retry: false,
        },
      },
    }),
  };
}
const positions = new Map();
export default function Layout() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const action = useNavigationType();
  const { key } = useLocation();
  const identity = user
    ? JSON.stringify([
        user.userId,
        user.id,
        user.username,
        user.email,
        user.role,
      ])
    : 'guest';
  const [client, setClient] = useState(() => makeClient(identity));
  if (client.identity !== identity) setClient(makeClient(identity));
  const cache = client.cache;
  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    const sync = () => setOnline(navigator.onLine);
    window.addEventListener('online', sync);
    window.addEventListener('offline', sync);
    return () => {
      window.removeEventListener('online', sync);
      window.removeEventListener('offline', sync);
    };
  }, []);
  useLayoutEffect(() => {
    if (action === 'POP' && positions.has(key)) {
      const y = positions.get(key);
      const restore = () => {
        if (window.scrollY !== y) window.scrollTo(0, y);
      };
      restore();
      const observer = new ResizeObserver(restore);
      observer.observe(document.body);
      const stop = () => observer.disconnect();
      const timer = setTimeout(stop, 1500);
      window.addEventListener('wheel', stop, { once: true });
      window.addEventListener('touchstart', stop, { once: true });
      return () => {
        stop();
        clearTimeout(timer);
        window.removeEventListener('wheel', stop);
        window.removeEventListener('touchstart', stop);
      };
    }
  }, [key, action]);
  useEffect(() => {
    const track = () => positions.set(key, window.scrollY);
    window.addEventListener('scroll', track);
    if (positions.size > 80) positions.delete(positions.keys().next().value);
    return () => window.removeEventListener('scroll', track);
  }, [key]);

  const [creating, setCreating] = useState(false);
  useEffect(() => {
    if (!user) setCreating(false);
  }, [user]);
  useLayoutEffect(() => {
    if (action !== 'POP') window.scrollTo(0, 0);
    document.title =
      ({
        '/': 'Home',
        '/CoursePage': 'Courses',
        '/my-learning': 'My learning',
        '/signup': 'Sign up',
        '/login': 'Log in',
        '/about': 'About',
        '/profile': 'Profile',
        '/settings': 'Settings',
      }[pathname] || 'Course') + ' · LearnSpare';
  }, [pathname, action]);
  return (
    <QueryClientProvider client={cache}>
      <div className="flex flex-col min-h-dvh">
        <a className="sr-only focus:not-sr-only" href="#content">
          Skip to content
        </a>
        <Navbar create={() => setCreating(true)} />
        {!online && (
          <div role="status" className="text-center text-sm py-2 bg-brand-100">
            You’re offline. Cached courses are available. Requests will resume
            when you reconnect.
          </div>
        )}
        <main id="content" tabIndex={-1} className="flex-1 min-w-0">
          <SessionPages
            key={['/login', '/signup'].includes(pathname) ? 'auth' : identity}
          />
        </main>
        <footer className="border-t border-border">
          <div className="wrap flex items-center gap-5 text-sm text-text-muted py-6">
            <span className="mr-auto">
              © {new Date().getFullYear()} LearnSpare
            </span>
            <Link to="/about">About</Link>
            <a href="https://github.com/jay2121js">GitHub</a>
          </div>
        </footer>
        {creating && user?.role === 'TEACHER' && (
          <Suspense
            fallback={
              <span role="status" className="sr-only">
                Opening course editor…
              </span>
            }
          >
            <CourseForm onClose={() => setCreating(false)} />
          </Suspense>
        )}
        <ToastContainer
          theme="dark"
          position="bottom-right"
          autoClose={2400}
          limit={2}
          hideProgressBar
        />
      </div>
    </QueryClientProvider>
  );
}
