import { useQuery } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import Grid from '../components/Grid';
import { useAuth } from '../components/AuthContext';
import api from './courseService';
export default function ListCourses() {
  const { isLoading } = useAuth();
  const [params, setParams] = useSearchParams();
  const level = params.get('level') || 'All levels';
  const catalog = useQuery({
    queryKey: ['discover', level],
    queryFn: ({ signal }) => api.discover(level, signal),
    enabled: !isLoading,
  });
  const loading = isLoading || catalog.isLoading;
  const { courses = [], learning = [], teaching = [] } = catalog.data || {};
  return (
    <>
      <section className="mt-9" id="courses">
        <div className="flex items-center justify-between gap-2">
          <h2 className="section-title">Explore courses</h2>
          <Link
            to="/CoursePage"
            className="inline-flex gap-2 items-center text-brand-400 text-sm font-semibold"
          >
            View all <ArrowRight size={16} />
          </Link>
        </div>
        <div className="level-options flex gap-2 flex-wrap mt-4 mb-5">
          {['All levels', 'Beginner', 'Intermediate', 'Advanced'].map((l) => (
            <button
              className="chip"
              aria-label={l}
              key={l}
              aria-pressed={level === l}
              onClick={() =>
                setParams(l === 'All levels' ? {} : { level: l }, {
                  replace: true,
                })
              }
            >
              {' '}
              {l === 'All levels' ? (
                <>
                  All<span className="hidden sm:inline"> levels</span>
                </>
              ) : (
                l
              )}
            </button>
          ))}
        </div>
        <Grid
          courses={courses.slice(0, 8)}
          loading={loading}
          error={catalog.error}
          retry={() => catalog.refetch()}
          empty="No new courses at this level."
        >
          <Link className="primary" to="/CoursePage">
            Browse all courses
          </Link>
        </Grid>
      </section>
      {!loading && learning.length > 0 && (
        <section className="mt-9">
          <h2 className="section-title mb-5">Continue learning</h2>
          <Grid courses={learning.slice(0, 4)} enrolled />
        </section>
      )}
      {!loading && teaching.length > 0 && (
        <section className="mt-9">
          <h2 className="section-title mb-5">Courses you teach</h2>
          <Grid courses={teaching.slice(0, 4)} owned />
        </section>
      )}
    </>
  );
}
