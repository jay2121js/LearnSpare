import SyncStatus from './SyncStatus';
import Teaching from './Teaching';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Bookmark, History, GraduationCap, Presentation } from 'lucide-react';
import api from '../Services/courseService';
import { useStudy } from '../lib/study';
import { useAuth } from './AuthContext';
import Grid from './Grid';
import { useState, createElement } from 'react';

export default function MyLearning() {
  const { user, isLoading } = useAuth();
  const [params, setParams] = useSearchParams();
  const teacher = user?.role === 'TEACHER';
  const tabs = [
    ['courses', 'Enrolled', GraduationCap],
    ['saved', 'Wishlist', Bookmark],
    ['recent', 'Recently viewed', History],
  ];
  if (teacher) tabs.push(['teach', 'Teaching', Presentation]);
  const tab = tabs.find(([key]) => key === params.get('tab'))?.[0] || 'courses';
  const [{ saved, recent, progress }, study] = useStudy();
  const [filter, setFilter] = useState('');
  const [status, setStatus] = useState('');
  const [limit, setLimit] = useState(24);
  const owned = tab === 'teach';
  const personal = tab === 'saved' || tab === 'recent';
  const ids = tab === 'saved' ? saved : recent;
  const list = useQuery({
    queryKey: personal ? ['cards', ids] : [owned ? 'teaching' : 'learning'],
    queryFn: personal
      ? ({ signal }) => api.cards(ids, signal)
      : owned
        ? api.myOwnedCourses
        : api.getEnrolledCourses,
    enabled: !isLoading && (personal || !!user),
  });
  const all = list.data || [];
  const byId = new Map(all.map((c) => [String(c.courseId), c]));
  const items = personal
    ? ids.map((id) => byId.get(id)).filter(Boolean)
    : all.filter((c) => {
        const stats = progress[c.courseId];
        const lessons = c.lessonCount ?? c.videos?.length;
        if (
          filter &&
          !String(c.title || c.courseName)
            .toLowerCase()
            .includes(filter.toLowerCase())
        )
          return false;
        if (owned)
          return !status || (status === 'empty' ? lessons === 0 : lessons > 0);
        const state = !stats
          ? 'new'
          : stats.done.length === stats.total
            ? 'complete'
            : 'active';
        return !status || status === state;
      });
  if (!personal && !owned)
    items.sort(
      (a, b) =>
        (progress[b.courseId]?.updated || 0) -
        (progress[a.courseId]?.updated || 0),
    );
  const loading = isLoading || list.isLoading;
  const totalLessons = all.every(
    (c) => c.lessonCount != null || Array.isArray(c.videos),
  )
    ? all.reduce((n, c) => n + Number(c.lessonCount ?? c.videos.length), 0)
    : null;
  return (
    <div className="wrap py-8">
      <h1 className="section-title">My learning</h1>
      <div className="flex gap-2 flex-wrap my-5">
        {tabs.map(([key, name, icon]) => (
          <button
            key={key}
            aria-pressed={tab === key}
            className="chip"
            onClick={() => {
              setFilter('');
              setStatus('');
              setParams({ tab: key });
            }}
          >
            {createElement(icon, { size: 15 })}
            {name}
          </button>
        ))}
      </div>
      {user && !owned && <SyncStatus />}
      {owned && <Teaching />}
      {personal && (
        <div className="flex flex-wrap justify-between gap-3 items-center mb-5 text-sm text-text-muted">
          <span>
            {user
              ? tab === 'recent'
                ? 'Recent history stays on this browser.'
                : 'Your bookmarked courses.'
              : 'Saved in this browser while signed out.'}
          </span>
          {tab === 'recent' && !!recent.length && (
            <button
              onClick={() => study.update(() => ({ recent: [] }))}
              className="text-brand-400"
            >
              Clear history
            </button>
          )}
        </div>
      )}
      {!personal && !user && !isLoading ? (
        <div className="panel text-center px-5 py-16">
          <p className="mb-5">Log in to continue your courses.</p>
          <Link className="primary" to="/login">
            Log in
          </Link>{' '}
          <Link className="chip" to="/signup">
            Sign up
          </Link>
        </div>
      ) : (
        <>
          {!personal && user && (
            <div className="flex flex-wrap items-center gap-3 mb-6 text-sm">
              <h2 className="text-lg font-semibold mr-auto">
                {owned ? 'Courses you teach' : 'Enrolled courses'}
                {!loading && !list.error && (
                  <span className="text-text-muted font-normal text-sm ml-3">
                    {all.length} {all.length === 1 ? 'course' : 'courses'}
                    {owned && totalLessons !== null
                      ? ' · ' +
                        totalLessons +
                        (totalLessons === 1 ? ' lesson' : ' lessons')
                      : ''}
                  </span>
                )}
              </h2>
              <input
                className="field min-w-0 grow sm:grow-0"
                type="search"
                aria-label="Find a course"
                placeholder="Find a course"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
              />
              <select
                className="field"
                aria-label="Course status"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                <option value="">All courses</option>
                {owned ? (
                  <>
                    <option value="empty">Needs lessons</option>
                    <option value="ready">Has lessons</option>
                  </>
                ) : (
                  <>
                    <option value="new">Not started</option>
                    <option value="active">In progress</option>
                    <option value="complete">Completed</option>
                  </>
                )}
              </select>
            </div>
          )}
          <Grid
            courses={items.slice(0, limit)}
            loading={loading}
            error={list.error}
            retry={() => list.refetch()}
            owned={owned}
            enrolled={tab === 'courses'}
            empty={
              filter || status
                ? 'No courses match this filter.'
                : owned
                  ? 'Use Create course to publish your first class.'
                  : tab === 'saved'
                    ? 'Bookmark a course to find it here.'
                    : tab === 'recent'
                      ? 'Courses you open will appear here.'
                      : 'You haven’t enrolled in any courses yet.'
            }
          >
            {status || filter ? (
              <button
                className="primary"
                onClick={() => {
                  setStatus('');
                  setFilter('');
                }}
              >
                Clear filter
              </button>
            ) : (
              !owned && (
                <Link className="primary" to="/CoursePage">
                  Browse courses
                </Link>
              )
            )}
          </Grid>
          {items.length > limit && (
            <div className="mt-5 text-center">
              <button className="chip" onClick={() => setLimit((n) => n + 24)}>
                Show more courses ({items.length - limit} remaining)
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
