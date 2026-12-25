import QuickSearch from './QuickSearch';
import { Link, NavLink } from 'react-router-dom';
import { Menu, MenuButton, MenuItem, MenuItems } from '@headlessui/react';
import { Menu as Bars, Plus, LogOut, Settings, User } from 'lucide-react';
import { useAuth } from './AuthContext';
import { lazy, Suspense } from 'react';
const NotificationDropdown = lazy(
  () => import('../Services/NotificationDropdown'),
);

const links = [
  ['/', 'Home'],
  ['/CoursePage', 'Courses'],
  ['/my-learning', 'My learning'],
  ['/about', 'About'],
];
export default function Navbar({ create }) {
  const { user, logout, isLoading } = useAuth();

  const teacher = user?.role === 'TEACHER';
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-surface">
      <div className="wrap flex items-center gap-2 h-16 md:h-[72px]">
        <Link
          to="/"
          className="flex shrink-0 whitespace-nowrap items-center gap-2 font-bold tracking-tight text-xl"
        >
          <svg
            width="32"
            height="32"
            viewBox="0 0 32 32"
            fill="currentColor"
            className="text-brand-400"
            aria-hidden="true"
          >
            <path d="M1 8 16 1l15 7-15 7zM1 13l15 7 15-7v5l-15 7-15-7z" />
            <path opacity=".55" d="m5 22 11 5 11-5v4l-11 5-11-5z" />
          </svg>
          LearnSpare
        </Link>
        <nav className="hidden lg:flex h-full gap-5 ml-6">
          {links.map(([path, label]) => (
            <NavLink className="navlink" key={path} to={path}>
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2 sm:gap-4">
          <QuickSearch />
          {isLoading ? (
            <span
              role="status"
              aria-label="Checking session"
              className="h-9 w-24 rounded-lg bg-surface-muted"
            />
          ) : user ? (
            <>
              {teacher && (
                <button className="primary create-desktop" onClick={create}>
                  <Plus size={16} />
                  Create course
                </button>
              )}
              {user.userId && (
                <Suspense
                  fallback={
                    <span
                      className="size-[38px]"
                      role="status"
                      aria-label="Loading notifications"
                    />
                  }
                >
                  <NotificationDropdown
                    key={user.userId}
                    account={user.userId}
                  />
                </Suspense>
              )}
            </>
          ) : (
            <>
              <Link
                className="hidden sm:block text-sm font-semibold"
                to="/login"
              >
                Log in
              </Link>
              <Link className="primary signup-link" to="/signup">
                Sign up
              </Link>
            </>
          )}
          <Menu as="div" className={user ? 'relative' : 'relative lg:hidden'}>
            <MenuButton
              aria-label="Open menu"
              className="flex items-center gap-2"
            >
              {user && (
                <span className="rounded-full bg-brand-100 text-brand-400 size-9 grid place-items-center overflow-hidden">
                  {user.avatar ? (
                    <img
                      src={user.avatar}
                      alt=""
                      className="size-full object-cover"
                    />
                  ) : (
                    (user.name || user.username || 'U')[0].toUpperCase()
                  )}
                </span>
              )}
              <Bars size={21} className="lg:hidden" />
            </MenuButton>
            <MenuItems className="absolute right-0 top-full mt-3 panel p-2 w-56 shadow-xl text-sm max-h-[80dvh] overflow-auto">
              <div className="lg:hidden">
                <MenuItem>
                  <Link className="item" to="/my-learning?tab=saved">
                    Wishlist
                  </Link>
                </MenuItem>
                {links.map(([path, label]) => (
                  <MenuItem key={path}>
                    <Link className="item" to={path}>
                      {label}
                    </Link>
                  </MenuItem>
                ))}
                {teacher && (
                  <MenuItem>
                    <button className="item" onClick={create}>
                      Create course
                    </button>
                  </MenuItem>
                )}
              </div>
              {user ? (
                <>
                  {teacher && (
                    <MenuItem>
                      <Link className="item" to="/my-learning?tab=teach">
                        Teaching dashboard
                      </Link>
                    </MenuItem>
                  )}
                  <MenuItem>
                    <Link className="item" to="/profile">
                      <User size={16} />
                      Profile
                    </Link>
                  </MenuItem>
                  <MenuItem>
                    <Link className="item" to="/settings">
                      <Settings size={16} />
                      Settings
                    </Link>
                  </MenuItem>
                  <MenuItem>
                    <button className="item" onClick={logout}>
                      <LogOut size={16} />
                      Log out
                    </button>
                  </MenuItem>
                </>
              ) : (
                !isLoading && (
                  <MenuItem>
                    <Link className="item" to="/login">
                      Log in
                    </Link>
                  </MenuItem>
                )
              )}
            </MenuItems>
          </Menu>
        </div>
      </div>
    </header>
  );
}
