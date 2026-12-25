import { backendUri } from '../Services/httpClient';
import { useState, useEffect, useContext } from 'react';
import { Link, useNavigate, useParams, useLocation } from 'react-router-dom';
import { CheckCircle2, Play, Star } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { detailQuery, StudyContext, useStudy } from '../lib/study';
import Grid from '../components/Grid';
import Lesson from '../components/Lesson';
import courseService from '../Services/courseService';
import { useAuth } from '../components/AuthContext';

// Utility function to format duration from seconds to MM:SS
const formatDuration = (seconds) => {
  if (!seconds) return '0:00';
  const minutes = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${minutes}:${secs < 10 ? '0' : ''}${secs}`;
};

function chapter(video, i) {
  const ready = !video.deliveryState || video.hslReady;
  return {
    id: String(video.id ?? video.videoId ?? 'index-' + i),
    title: video.title || 'Untitled Video',
    duration: formatDuration(video.duration),
    description: video.description || '',
    url: ready
      ? video.hlsUrl ||
        (video.videoUrl?.startsWith('/User/media/')
          ? backendUri + video.videoUrl
          : video.videoUrl) ||
        ''
      : '',
    mime: video.hlsUrl ? 'application/x-mpegURL' : 'video/mp4',
    pending: ['PROCESSING', 'REPLACING'].includes(video.deliveryState),
    unavailable: video.deliveryState?.endsWith('FAILED'),
  };
}

function VideoStreamingPage() {
  const navigate = useNavigate();
  const cache = useQueryClient();
  const { courseId } = useParams();
  const { user } = useAuth();
  const study = useContext(StudyContext);
  const [{ sync }] = useStudy();
  const waiting = sync === 'loading';
  const { state } = useLocation();
  const [index, setIndex] = useState(0);
  const [error, setError] = useState('');
  const [courseData, setCourseData] = useState(null);
  const [relatedCourses, setRelatedCourses] = useState([]);
  const [isCheckingAccess, setIsCheckingAccess] = useState(true);

  const pending = courseData?.chapters.some((c) => c.pending);
  const activeId = courseData?.chapters[index]?.id;
  useEffect(() => {
    if (!activeId) return;
    const controller = new AbortController();
    const refresh = async (event) => {
      if (event && String(event.detail.courseId) !== String(courseId)) return;
      try {
        const data = await courseService.getCourse(courseId, controller.signal);
        if (controller.signal.aborted) return;
        cache.setQueryData(detailQuery(courseId).queryKey, data);
        const chapters = data.videos.map(chapter);
        const next = chapters.findIndex((c) => c.id === activeId);
        if (next < 0) return;
        setIndex(next);
        setCourseData((previous) => ({ ...previous, chapters }));
      } catch {
        /* Keep playback running if the curriculum refresh fails. */
      }
    };
    const timer = pending
      ? setInterval(() => {
          if (!document.hidden) refresh();
        }, 15000)
      : null;
    window.addEventListener('learnspare:course-update', refresh);
    return () => {
      controller.abort();
      clearInterval(timer);
      window.removeEventListener('learnspare:course-update', refresh);
    };
  }, [cache, courseId, activeId, pending]);

  // Fetch course data, check enrollment/ownership, and related courses
  useEffect(() => {
    let isMounted = true;
    let redirectTimer;
    const controller = new AbortController();
    const { signal } = controller;

    const fetchData = async () => {
      if (signal.aborted) return;
      setIsCheckingAccess(true);
      setError(null);

      if (!courseId) {
        if (isMounted) {
          setError('No course ID provided.');
          setIsCheckingAccess(false);
        }
        return;
      }

      // Check enrollment or ownership
      try {
        const [isEnrolled, isOwner] = await Promise.all([
          courseService.isCourseEnrolled(courseId, signal),
          user?.role === 'TEACHER'
            ? courseService.checkCourseOwnership(courseId, signal)
            : false,
        ]);
        if (!isMounted) return;
        if (!isEnrolled && !isOwner) {
          setError('You are not enrolled in or do not own this course.');
          setIsCheckingAccess(false);
          redirectTimer = setTimeout(
            () => navigate(`/courses/${courseId}`, { replace: true }),
            2000,
          );
          return;
        }
      } catch (err) {
        if (signal.aborted || err.sessionExpired) return;
        if (isMounted) {
          setError('Failed to verify course access. Please try again.');
          setIsCheckingAccess(false);
          redirectTimer = setTimeout(
            () => navigate(`/courses/${courseId}`, { replace: true }),
            2000,
          );
        }
        return;
      }

      try {
        const data = await cache.fetchQuery(detailQuery(courseId));
        if (!isMounted) return;

        const transformedData = {
          publication: data.publication,
          title: data.title || data.courseName || 'Untitled Course',
          description: data.description || 'No description available',
          category: data.category || '',
          chapters:
            Array.isArray(data.videos) && data.videos.length > 0
              ? data.videos.map(chapter)
              : [], // Handle no videos
        };
        const chapters = transformedData.chapters;
        const saved = study.get().progress[courseId];
        const requested =
          state?.selectedAt > (saved?.updated || 0) ? state.lesson : null;
        const target = requested ?? saved?.last;
        let initial = Math.max(
          0,
          chapters.findIndex((c) => c.id === target),
        );
        if (
          !requested &&
          saved?.done.includes(target) &&
          !saved.positions[target]
        ) {
          const next = chapters.findIndex((c) => !saved.done.includes(c.id));
          if (next >= 0) initial = next;
        }
        setIndex(initial);
        study.visit(courseId);
        setCourseData(transformedData);
        setIsCheckingAccess(false);

        // Recommendations should never block playback.
        try {
          if (transformedData.category) {
            const category = transformedData.category;
            const [relatedResponse, ids] = await Promise.all([
              cache.fetchQuery({
                queryKey: ['related', category],
                queryFn: () =>
                  courseService.getFilteredCourses({
                    category,
                    page: 0,
                    size: 4,
                  }),
              }),
              cache.fetchQuery({
                queryKey: ['enrolledIds'],
                queryFn: () => courseService.getEnrolledCourseIds(),
              }),
            ]);
            if (!isMounted) return;

            // Handle paginated response
            const relatedCoursesArray = Array.isArray(relatedResponse)
              ? relatedResponse
              : relatedResponse.content || [];

            if (!relatedCoursesArray.length) {
              setRelatedCourses([]);
              setIsCheckingAccess(false);
              return;
            }

            const related = relatedCoursesArray.filter(
              (course) => course.courseId !== Number(courseId),
            );

            setRelatedCourses(
              related.map((course) => ({
                ...course,
                isEnrolled: ids.includes(course.courseId),
              })),
            );
          } else {
            setRelatedCourses([]);
          }
        } catch {
          if (isMounted) setRelatedCourses([]);
        }
      } catch (err) {
        if (isMounted) {
          setError(
            err.message ||
              'Failed to load course data or related courses. Please try again.',
          );
        }
      } finally {
        if (isMounted) {
          setIsCheckingAccess(false);
        }
      }
    };

    if (!waiting) queueMicrotask(fetchData);

    return () => {
      isMounted = false;
      controller.abort();
      clearTimeout(redirectTimer);
    };
  }, [cache, courseId, user, navigate, study, state, waiting]);

  if (isCheckingAccess || !courseData) {
    return (
      <section className="wrap py-8">
        <div className="w-full max-w-8xl mx-auto text-center">
          {isCheckingAccess ? (
            <div
              role="status"
              className="panel aspect-video grid place-items-center text-text-muted"
            >
              Checking course access…
            </div>
          ) : error ? (
            <>
              <div role="alert" className="text-red-400">
                {error}
              </div>
              {error.includes('not enrolled') && (
                <button
                  onClick={() => navigate(`/courses/${courseId}`)}
                  className="mt-4 px-4 py-2 bg-indigo-600 rounded-full text-white text-sm font-medium hover:bg-indigo-700 transition-colors duration-300"
                >
                  View Course Details
                </button>
              )}
              {error.includes('login') && (
                <button
                  onClick={() => navigate('/login')}
                  className="mt-4 px-4 py-2 bg-indigo-600 rounded-full text-white text-sm font-medium hover:bg-indigo-700 transition-colors duration-300"
                >
                  Go to Login
                </button>
              )}
            </>
          ) : (
            <div className="text-gray-400">
              <span role="status">Checking course access…</span>
            </div>
          )}
        </div>
      </section>
    );
  }

  return (
    <Classroom {...{ courseId, courseData, index, setIndex, relatedCourses }} />
  );
}
function Classroom({ courseId, courseData, index, setIndex, relatedCourses }) {
  const [{ progress }] = useStudy();
  const [full, setFull] = useState(false);
  const [auto, setAuto] = useState(() => {
    try {
      return localStorage.getItem('autoPlayEnabled') !== 'false';
    } catch {
      return true;
    }
  });
  const { chapters, title, description } = courseData;
  const done = progress[courseId]?.done || [];
  const count = chapters.filter((c) => done.includes(c.id)).length;
  function go(i) {
    setIndex(i);
    window.scrollTo(0, 0);
  }
  return (
    <div className="wrap py-7">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <Link className="text-brand-400" to={'/courses/' + courseId}>
          ← Course details
        </Link>
        {courseData.publication === 'PUBLISHED' && (
          <Link className="chip" to={'/courses/' + courseId + '#reviews'}>
            <Star size={15} className="text-amber-300" aria-hidden="true" />
            Ratings &amp; reviews
          </Link>
        )}
      </div>
      <h1 className="section-title mt-3 mb-5">{title}</h1>
      {!chapters.length ? (
        <p role="status" className="panel p-10">
          No videos available for this course.
        </p>
      ) : (
        <div
          className={
            'grid items-start gap-5 ' +
            (full ? '' : 'lg:grid-cols-[minmax(0,1fr)_315px]')
          }
        >
          <div className="lg:hidden">
            <button
              className="chip"
              onClick={() =>
                document.getElementById('curriculum').scrollIntoView()
              }
            >
              Choose lesson · {index + 1} / {chapters.length}
            </button>
          </div>
          <Lesson
            key={chapters[index].id}
            {...{ chapters, index, courseId, go, auto, full, setFull }}
          />
          <aside
            id="curriculum"
            className={
              'panel p-5 ' +
              (full
                ? ''
                : 'lg:sticky lg:top-24 lg:max-h-[78vh] overflow-y-auto')
            }
          >
            <h2 className="text-lg font-semibold">Course content</h2>
            <p className="text-text-muted text-sm mt-1 mb-3">
              {count} of {chapters.length} lessons complete
            </p>
            <progress
              className="study-progress"
              aria-label="Course completion"
              value={count}
              max={chapters.length}
            />
            <label className="flex justify-between my-5 text-sm">
              Autoplay next lesson
              <input
                className="accent-brand-400 size-4"
                type="checkbox"
                checked={auto}
                onChange={() => {
                  try {
                    localStorage.setItem('autoPlayEnabled', String(!auto));
                  } catch {
                    /* preference is temporary */
                  }
                  setAuto(!auto);
                }}
              />
            </label>
            {chapters.map((c, i) => (
              <button
                key={c.id}
                aria-current={index === i ? 'step' : undefined}
                className="item text-left text-sm hover:bg-surface-hover aria-[current=step]:bg-brand-100 aria-[current=step]:text-brand-400"
                onClick={() => go(i)}
              >
                {done.includes(c.id) ? (
                  <CheckCircle2 size={16} className="shrink-0 text-brand-400" />
                ) : index === i ? (
                  <Play size={16} className="shrink-0" />
                ) : (
                  <span className="text-text-muted">{i + 1}</span>
                )}
                <span className="flex-1">{c.title}</span>
                <span className="text-xs text-text-muted">{c.duration}</span>
              </button>
            ))}
          </aside>
        </div>
      )}
      <Link className="chip mt-6" to={'/courses/' + courseId}>
        Assessment, certificate & resources →
      </Link>
      <details className="my-6 text-text-secondary">
        <summary className="cursor-pointer font-semibold">
          About this course
        </summary>
        <p className="mt-2">{description}</p>
      </details>
      {!!relatedCourses.length && (
        <section>
          <h2 className="section-title mb-4">Related courses</h2>
          <Grid courses={relatedCourses} />
        </section>
      )}
    </div>
  );
}
export default VideoStreamingPage;
