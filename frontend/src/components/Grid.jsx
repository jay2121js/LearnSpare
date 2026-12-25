import CourseCard from './CourseCard';
import { BookOpen } from 'lucide-react';
export default function Grid({
  courses = [],
  loading,
  error,
  retry,
  owned = false,
  enrolled = false,
  empty = 'No courses found',
  count = 4,
  children,
}) {
  if (loading)
    return (
      <div className="cards" role="status">
        <span className="sr-only">Loading courses…</span>
        {Array.from({ length: count }, (_, i) => (
          <div key={i} className="panel overflow-hidden" aria-hidden="true">
            <div className="cover bg-surface-hover animate-pulse" />
            <div className="h-[156px] p-4">
              <div className="h-5 w-4/5 rounded bg-surface-hover" />
              <div className="h-4 w-1/2 mt-6 rounded bg-surface-hover" />
            </div>
          </div>
        ))}
      </div>
    );
  if (error || !courses.length)
    return (
      <div
        className="panel text-center px-4 py-14"
        role={error ? 'alert' : 'status'}
      >
        <BookOpen className="mx-auto text-text-muted" />
        <p className="my-4">
          {error
            ? 'Couldn’t load courses. Check your connection and try again.'
            : empty}
        </p>
        {error ? (
          <button className="primary" onClick={retry}>
            Try again
          </button>
        ) : (
          children
        )}
      </div>
    );
  return (
    <div className="cards">
      {courses.map((c) => (
        <CourseCard
          key={c.courseId}
          {...c}
          image={c.thumbnailUrl}
          title={c.title || c.courseName}
          lessons={c.lessonCount ?? c.videos?.length}
          level={c.difficultyLevel}
          isEnrolled={enrolled || c.isEnrolled}
          isOwned={owned || c.isOwned}
        />
      ))}
    </div>
  );
}
