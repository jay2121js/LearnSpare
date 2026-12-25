import CourseReviews from '../components/CourseReviews';
import api, { backendUri } from '../Services/httpClient';
import Academy from '../components/Academy';
import { useContext } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { detailQuery, StudyContext } from '../lib/study';
import SaveCourse from '../components/SaveCourse';
import { toast } from 'react-toastify';
import { Cover } from '../components/CourseCard';
import { Link } from 'react-router-dom';
import React, { useEffect, useState, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import courseService from '../Services/courseService';
import { useAuth } from '../components/AuthContext';
import {
  Star,
  Clock,
  Video,
  User,
  CheckCircle,
  Edit2,
  Trash2,
  MoreVertical,
} from 'lucide-react';
import CourseEditForm from '../Services/CourseEditForm';

const playable = (video) => video.hslReady ?? !!video.hlsUrl;

const UploadVideo = ({ courseId, onUploadSuccess }) => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [video, setVideo] = useState(null);
  const [message, setMessage] = useState('');
  const [isSuccess, setIsSuccess] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errors, setErrors] = useState({});
  const fileInputRef = useRef(null);

  const validateForm = () => {
    const newErrors = {};
    if (!title.trim()) newErrors.title = 'Title is required.';
    if (!video) newErrors.video = 'Please select a video file.';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    setIsLoading(true);
    setMessage('');
    setIsSuccess(false);

    const formData = new FormData();
    formData.append('title', title);
    formData.append('courseId', courseId);
    formData.append('description', description);
    formData.append('file', video);

    try {
      const response = await courseService.uploadVideo(courseId, formData);
      setMessage(response.message || 'Video uploaded successfully!');
      setIsSuccess(true);
      setTitle('');
      setDescription('');
      setVideo(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      onUploadSuccess();
    } catch (error) {
      setMessage(
        error.response?.data?.message ||
          'Failed to upload video. Please try again.',
      );
      setIsSuccess(false);
      console.error('Video upload error:', error);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="p-4 bg-gray-900/80 backdrop-blur-sm rounded-xl shadow-md border border-gray-700/50 space-y-4">
      <h3 className="text-lg font-semibold text-gray-100">Upload New Video</h3>
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div>
          <label
            htmlFor={`title-${courseId}`}
            className="flex items-center text-sm font-medium text-gray-300 mb-1 space-x-1"
          >
            <Edit2 size={16} className="text-indigo-400" />
            <span>
              Title{' '}
              <span className="text-red-400" aria-hidden="true">
                *
              </span>
            </span>
          </label>
          <input
            id={`title-${courseId}`}
            type="text"
            className={`w-full px-3 py-2 border rounded-lg text-gray-100 bg-gray-700/50 border-gray-600 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition duration-300 ${errors.title ? 'border-red-400' : ''}`}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            aria-required="true"
            aria-describedby={
              errors.title ? `title-error-${courseId}` : undefined
            }
            placeholder="Video Title"
          />
          {errors.title && (
            <p
              id={`title-error-${courseId}`}
              className="text-red-400 text-sm mt-1"
            >
              {errors.title}
            </p>
          )}
        </div>
        <div>
          <label
            htmlFor={`description-${courseId}`}
            className="flex items-center text-sm font-medium text-gray-300 mb-1 space-x-1"
          >
            <Edit2 size={16} className="text-indigo-400" />
            <span>Description</span>
          </label>
          <textarea
            id={`description-${courseId}`}
            className="w-full px-3 py-2 border rounded-lg text-gray-100 bg-gray-700/50 border-gray-600 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition duration-300 resize-none"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={3}
            placeholder="Video description..."
          />
        </div>
        <div>
          <label
            htmlFor={`video-input-${courseId}`}
            className="flex items-center text-sm font-medium text-gray-300 mb-1 space-x-1"
          >
            <Video size={16} className="text-indigo-400" />
            <span>
              Select Video{' '}
              <span className="text-red-400" aria-hidden="true">
                *
              </span>
            </span>
          </label>
          <input
            id={`video-input-${courseId}`}
            type="file"
            accept="video/*"
            ref={fileInputRef}
            className={`w-full px-3 py-2 border rounded-lg text-gray-100 bg-gray-700/50 border-gray-600 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition duration-300 cursor-pointer ${errors.video ? 'border-red-400' : ''}`}
            onChange={(e) => setVideo(e.target.files[0])}
            aria-required="true"
            aria-describedby={
              errors.video ? `video-error-${courseId}` : undefined
            }
          />
          {errors.video && (
            <p
              id={`video-error-${courseId}`}
              className="text-red-400 text-sm mt-1"
            >
              {errors.video}
            </p>
          )}
        </div>
        <button
          type="submit"
          disabled={isLoading}
          className={`w-full px-4 py-2 rounded-lg text-white font-medium primary focus:ring-2 focus:ring-indigo-400 focus:ring-offset-2 focus:ring-offset-gray-800 transition duration-300 flex items-center justify-center space-x-2 ${isLoading ? 'opacity-75 cursor-not-allowed' : ''}`}
          aria-label={isLoading ? 'Uploading video...' : 'Upload video'}
        >
          {isLoading && (
            <svg
              className="animate-spin h-5 w-5 text-white"
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
            >
              <circle
                className="opacity-25"
                cx="12"
                cy="12"
                r="10"
                stroke="currentColor"
                strokeWidth="4"
              />
              <path
                className="opacity-75"
                fill="currentColor"
                d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"
              />
            </svg>
          )}
          <span>{isLoading ? 'Uploading...' : 'Upload Now'}</span>
        </button>
      </form>
      {(Object.keys(errors).length > 0 || message) && (
        <div
          className={`p-3 rounded-lg text-sm ${isSuccess ? 'bg-green-500/20 text-green-200' : 'bg-red-500/20 text-red-200'}`}
          role="alert"
          aria-live="polite"
        >
          {Object.keys(errors).length > 0 ? (
            <ul className="list-disc pl-4">
              {Object.values(errors).map((err, idx) => (
                <li key={idx}>{err}</li>
              ))}
            </ul>
          ) : (
            message
          )}
        </div>
      )}
    </div>
  );
};

const CourseDetail = () => {
  const { courseId } = useParams();
  const navigate = useNavigate();
  const cache = useQueryClient();
  const study = useContext(StudyContext);
  const { isLoggedIn, user, isLoading: authLoading } = useAuth();

  const [course, setCourse] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isInstructor, setIsInstructor] = useState(false);
  const [isEnrolled, setIsEnrolled] = useState(false);
  const [enrolling, setEnrolling] = useState(false);
  const published =
    course?.publication === 'PUBLISHED' && String(course.courseId) === courseId;
  const reviews = useQuery({
    queryKey: ['reviews', courseId],
    enabled: published,
    queryFn: async ({ signal }) =>
      (await api.get('/Public/reviews/' + courseId, { signal })).data,
  });
  const [error, setError] = useState('');
  const [isVideoListOpen, setIsVideoListOpen] = useState(true);
  const [isTeacherToolsOpen, setIsTeacherToolsOpen] = useState(true);
  const [editingVideo, setEditingVideo] = useState(null);
  const [selectedVideo, setSelectedVideo] = useState(null);
  const [editErrors, setEditErrors] = useState({});
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isLoadingEdit, setIsLoadingEdit] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const openEditForm = () => setIsEditOpen(true);
  const closeEditForm = () => setIsEditOpen(false);

  const dropdownRef = useRef(null);
  const videoModalRef = useRef(null);
  const editModalRef = useRef(null);

  // Handle clicks outside dropdown to close it
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Trap focus in modals for accessibility
  useEffect(() => {
    const trapFocus = (modalRef, isOpen) => {
      if (!isOpen || !modalRef.current) return;

      const focusableElements = modalRef.current.querySelectorAll(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
      );
      const firstElement = focusableElements[0];
      const lastElement = focusableElements[focusableElements.length - 1];

      const handleKeyDown = (e) => {
        if (e.key === 'Tab') {
          if (e.shiftKey && document.activeElement === firstElement) {
            e.preventDefault();
            lastElement.focus();
          } else if (!e.shiftKey && document.activeElement === lastElement) {
            e.preventDefault();
            firstElement.focus();
          }
        }
      };

      modalRef.current.addEventListener('keydown', handleKeyDown);
      return () =>
        modalRef.current?.removeEventListener('keydown', handleKeyDown);
    };

    trapFocus(videoModalRef, selectedVideo);
    trapFocus(editModalRef, editingVideo);
  }, [selectedVideo, editingVideo]);

  // Format seconds to "Xm Ys"
  const formatDuration = (seconds = 0) => {
    if (seconds <= 0) return '0m 00s';
    const hours = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = Math.floor(seconds % 60);
    return hours > 0
      ? `${hours}h ${mins}m`
      : `${mins}m ${secs < 10 ? '0' + secs : secs}s`;
  };

  // Format date
  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };
  //Course edit
  const handleCourseEditSuccess = async () => {
    await refreshCourse();
    closeEditForm();
  };

  // Refresh course data
  const refreshCourse = async () => {
    try {
      const fresh = await courseService.getCourse(courseId);
      setCourse(fresh);
      cache.setQueryData(detailQuery(courseId).queryKey, fresh);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          'Failed to refresh course data.',
      );
      console.error('Error refreshing course:', err);
    }
  };

  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (authLoading) return;
    const controller = new AbortController();
    const { signal } = controller;
    setLoading(true);
    setError('');
    setIsInstructor(false);
    setIsEnrolled(false);

    async function load() {
      if (signal.aborted) return;
      try {
        const [data, owner, enrolled] = await Promise.all([
          cache.fetchQuery(detailQuery(courseId)),
          user?.role === 'TEACHER'
            ? courseService.checkCourseOwnership(courseId, signal)
            : false,
          isLoggedIn ? courseService.isCourseEnrolled(courseId, signal) : false,
        ]);
        if (signal.aborted) return;
        setCourse(data);
        if (data) study.visit(String(courseId));
        setIsInstructor(owner);
        setIsEnrolled(enrolled);
      } catch (err) {
        if (!signal.aborted && !err.sessionExpired) {
          setError(
            err.response?.status === 404
              ? 'Course not found.'
              : 'Could not load the course or check enrollment. Please try again.',
          );
        }
      } finally {
        if (!signal.aborted) setLoading(false);
      }
    }
    queueMicrotask(load);
    return () => controller.abort();
  }, [courseId, authLoading, isLoggedIn, user, retry, cache, study]);

  // Refresh the existing view in place. Leave open forms and the scroll position alone.
  const pendingDelivery = course?.videos?.some((v) =>
    ['PROCESSING', 'REPLACING'].includes(v.deliveryState),
  );
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const refresh = async (event) => {
      if (event && String(event.detail.courseId) !== String(courseId)) return;
      try {
        const fresh = await cache.fetchQuery({
          ...detailQuery(courseId),
          staleTime: 0,
        });
        if (!signal.aborted) setCourse(fresh);
        if (event?.detail.kind === 'ADDED') {
          const enrolled = await courseService.isCourseEnrolled(
            courseId,
            signal,
          );
          if (!signal.aborted) setIsEnrolled(enrolled);
        }
      } catch {
        /* Preserve the last successful view during a connection loss. */
      }
    };
    const timer = pendingDelivery
      ? setInterval(() => {
          if (!document.hidden) refresh();
        }, 15000)
      : null;
    window.addEventListener('learnspare:course-update', refresh);
    return () => {
      controller.abort();
      window.removeEventListener('learnspare:course-update', refresh);
      clearInterval(timer);
    };
  }, [cache, courseId, pendingDelivery]);

  // Handle enroll
  const handleEnroll = async () => {
    if (enrolling) return;
    setEnrolling(true);
    try {
      await courseService.enrollCourse(courseId);
      setIsEnrolled(true);
      toast.success('Enrolled successfully');
      await refreshCourse();
    } catch (err) {
      if (err.sessionExpired) {
        navigate('/login');
        return;
      }
      const status = err.response?.status;
      if (status === 403)
        setError(
          'Your account does not have permission to enroll in this course.',
        );
      else if (status === 404) setError('This course is no longer available.');
      else setError('Could not enroll. Check your connection and try again.');
    } finally {
      setEnrolling(false);
    }
  };

  // Handle enrolled button click
  const handleEnrolledClick = () => {
    navigate(`/stream/${courseId}`);
  };

  // Handle video edit
  const handleVideoEdit = async (videoId) => {
    if (!editingVideo) {
      setEditErrors({ general: 'No video selected for editing.' });
      return;
    }

    if (!editingVideo.title?.trim()) {
      setEditErrors({ title: 'Title is required.' });
      return;
    }

    setIsLoadingEdit(true);
    try {
      const form = new FormData();
      form.append('title', editingVideo.title);
      form.append('description', editingVideo.description || '');
      if (editingVideo.newVideoFile) {
        form.append('file', editingVideo.newVideoFile);
        await courseService.updateVideoFile(videoId, form);
      } else {
        await courseService.updateVideo(videoId, form);
      }
      await refreshCourse();
      setEditingVideo(null);
      setEditErrors({});
      setError('');
    } catch (err) {
      setEditErrors({
        general:
          err.response?.data?.message ||
          err.message ||
          'Failed to update video.',
      });
      console.error('Video edit error:', {
        error: err.message,
        status: err.response?.status,
        videoId,
        data: {
          title: editingVideo.title,
          description: editingVideo.description,
        },
      });
    } finally {
      setIsLoadingEdit(false);
    }
  };
  const openLesson = (id) => {
    navigate('/stream/' + courseId, {
      state: { lesson: String(id), selectedAt: Date.now() },
    });
  };

  // Handle video delete
  const handleVideoDelete = async (videoId) => {
    if (!window.confirm('Are you sure you want to delete this video?')) return;
    try {
      await courseService.deleteVideo(videoId);
      await refreshCourse();
      setError('');
    } catch (err) {
      setError(
        err.response?.data?.message || err.message || 'Failed to delete video.',
      );
      console.error('Video delete error:', {
        error: err.message,
        status: err.response?.status,
        videoId,
      });
    }
  };

  // Handle video upload success
  const handleUploadSuccess = async () => {
    try {
      await refreshCourse();
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          'Failed to refresh course data.',
      );
      console.error('Upload success refresh error:', err);
    }
  };

  // Handle course deletion
  const handleCourseDelete = async () => {
    if (
      !window.confirm(
        'Are you sure you want to delete this course? This action cannot be undone.',
      )
    )
      return;
    try {
      await courseService.deleteCourse(courseId);
      navigate('/');
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          'Failed to delete course.',
      );
      console.error('Course delete error:', {
        error: err.message,
        status: err.response?.status,
        courseId,
      });
    }
  };

  const toggleVideoList = () => setIsVideoListOpen(!isVideoListOpen);
  const toggleTeacherTools = () => setIsTeacherToolsOpen(!isTeacherToolsOpen);
  const closeVideoModal = () => setSelectedVideo(null);
  const openEditVideoModal = (video) =>
    setEditingVideo({
      ...video,
      description: video.description || '',
      newVideoFile: null,
    });
  const toggleDropdown = () => setIsDropdownOpen(!isDropdownOpen);

  const handleRetry = () => setRetry((value) => value + 1);

  if (authLoading || loading) {
    return (
      <div role="status" className="wrap py-8">
        <span className="sr-only">Loading course…</span>
        <div className="h-5 mb-5 rounded w-24 bg-surface-muted" />
        <div className="panel h-[390px] md:h-[285px] animate-pulse" />
        <div className="grid lg:grid-cols-3 gap-6 mt-8">
          <div className="panel h-48 lg:col-span-2" />
          <div className="panel h-48" />
        </div>
      </div>
    );
  }
  if (error) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div
          className="text-center text-red-400 bg-red-500/20 p-4 rounded-lg"
          role="alert"
        >
          {error}
          <button
            className="mt-4 bg-indigo-500 hover:bg-indigo-600 text-white px-4 py-2 rounded-lg transition duration-300"
            onClick={handleRetry}
            aria-label="Retry loading course"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  if (!course) {
    return (
      <div className="text-center text-red-400 mt-20">Course not found.</div>
    );
  }

  return (
    <>
      <div className="wrap py-8">
        <div className="space-y-8">
          <div>
            <Link
              className="text-brand-400 text-sm block mb-5"
              to="/CoursePage"
            >
              ← All courses
            </Link>
            <div className="panel grid items-center md:grid-cols-[1fr_38%]">
              <Cover
                image={course.thumbnailUrl}
                title={course.title}
                courseId={courseId}
                className="rounded-xl md:order-last md:mr-5"
              />
              <div className="p-5 sm:p-8">
                <div className="flex justify-between items-center">
                  <h1 className="text-2xl sm:text-3xl font-bold mb-2">
                    {course.title}
                  </h1>
                  {isInstructor && (
                    <div className="relative" ref={dropdownRef}>
                      <button
                        onClick={toggleDropdown}
                        className="text-indigo-400 hover:text-indigo-300 transition duration-300"
                        aria-label="Course options"
                        aria-expanded={isDropdownOpen}
                        aria-controls="course-options-dropdown"
                      >
                        <MoreVertical size={24} />
                      </button>
                      {/* 1️⃣ Dropdown only has its two buttons */}
                      {isDropdownOpen && (
                        <div
                          className="absolute right-0 mt-2 w-48 bg-gray-900/80 backdrop-blur-sm rounded-lg shadow-lg border border-gray-700 z-10"
                          ref={dropdownRef}
                        >
                          <button
                            onClick={() => {
                              openEditForm();
                              setIsDropdownOpen(false);
                            }}
                            className="w-full flex items-center gap-2 px-4 py-2 text-gray-100 hover:bg-gray-700 transition duration-200"
                            aria-label="Edit course details"
                          >
                            <Edit2 size={16} className="text-indigo-400" />
                            Edit Course
                          </button>
                          <button
                            onClick={handleCourseDelete}
                            className="w-full flex items-center gap-2 px-4 py-2 text-red-400 hover:bg-gray-700 transition duration-200"
                            aria-label="Delete course"
                          >
                            <Trash2 size={16} className="text-red-400" />
                            Delete Course
                          </button>
                        </div>
                      )}

                      <CourseEditForm
                        courseId={courseId}
                        isOpen={isEditOpen}
                        onClose={closeEditForm}
                        onSuccess={handleCourseEditSuccess}
                      />
                    </div>
                  )}
                </div>
                <div className="flex items-center flex-wrap gap-x-4 gap-y-1 text-sm mb-4">
                  <p className="text-brand-400">{course.category}</p>
                  {published && (
                    <button
                      type="button"
                      className="inline-flex items-center gap-1.5 text-text-secondary hover:text-white min-h-8"
                      onClick={() => {
                        const section = document.getElementById('reviews');
                        section.focus({ preventScroll: true });
                        section.scrollIntoView({ block: 'start' });
                      }}
                    >
                      <Star
                        size={16}
                        className="text-amber-300"
                        fill={reviews.data?.total ? 'currentColor' : 'none'}
                        aria-hidden="true"
                      />
                      {reviews.data?.total ? (
                        <>
                          <strong className="text-amber-300">
                            {reviews.data.average.toFixed(1)}
                            <span className="sr-only"> out of 5</span>
                          </strong>
                          <span className="underline underline-offset-4 decoration-slate-500">
                            {reviews.data.total}{' '}
                            {reviews.data.total === 1 ? 'review' : 'reviews'}
                          </span>
                        </>
                      ) : reviews.data ? (
                        'No reviews yet'
                      ) : (
                        'Reviews'
                      )}
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap gap-3 text-sm">
                  <span className="bg-gray-700/50 px-3 py-1 rounded-full flex items-center gap-1">
                    <Clock size={16} className="text-indigo-400" />
                    {formatDuration(course.duration)}
                  </span>
                  <span className="bg-surface-hover px-3 py-1 rounded-full flex items-center gap-1">
                    {course.difficultyLevel}
                  </span>
                  <span className="bg-brand-100 px-3 py-1 rounded-full flex items-center gap-1">
                    <Video size={16} className="text-green-400" />
                    {course.videos?.length || 0}{' '}
                    {course.videos?.length === 1 ? 'Lesson' : 'Lessons'}
                  </span>
                  {course.price > 0 && (
                    <span className="bg-surface-hover px-3 py-1 rounded-full flex items-center gap-1">
                      ₹{Number(course.price).toFixed(2)}
                    </span>
                  )}
                </div>
                <div className="mt-4 flex flex-wrap gap-3">
                  {!isInstructor && (
                    <SaveCourse courseId={courseId} title={course.title} />
                  )}
                  {isLoggedIn && !isInstructor && (
                    <>
                      {isEnrolled ? (
                        <button
                          onClick={handleEnrolledClick}
                          className="px-4 py-2 primary rounded-lg text-white font-medium transition duration-300"
                          aria-label="View enrolled course"
                        >
                          Continue learning
                        </button>
                      ) : (
                        <button
                          onClick={handleEnroll}
                          disabled={enrolling}
                          className="px-4 py-2 primary rounded-lg text-white font-medium transition duration-300"
                          aria-label="Enroll in course"
                        >
                          {enrolling ? 'Enrolling…' : 'Enroll Now'}
                        </button>
                      )}
                    </>
                  )}
                  {!isLoggedIn && (
                    <button
                      onClick={() => navigate('/login')}
                      className="px-4 py-2 primary rounded-lg text-white font-medium transition duration-300"
                      aria-label="Log in to enroll"
                    >
                      Log in to Enroll
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
          <Academy
            course={course}
            key={courseId}
            teacher={isInstructor}
            enrolled={isEnrolled}
            refreshCourse={refreshCourse}
          />
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Main Content */}
            <div className="min-w-0 lg:col-span-2 space-y-6">
              {/* Course overview */}
              <div className="panel p-5 sm:p-6">
                <h2 className="text-xl font-semibold mb-4">Course overview</h2>
                <p className="text-text-secondary whitespace-pre-line leading-relaxed">
                  {course.description || 'No overview available yet.'}
                </p>
              </div>

              {/* Course Content */}
              <div className="panel p-5 sm:p-6">
                <div className="flex justify-between items-center mb-4">
                  <h2 className="text-xl font-semibold">Course Content</h2>
                  <button
                    onClick={toggleVideoList}
                    className="text-indigo-400 hover:text-indigo-300 transition duration-300"
                    aria-expanded={isVideoListOpen}
                    aria-controls="video-list"
                  >
                    {isVideoListOpen ? 'Collapse' : 'Expand'}
                  </button>
                </div>
                <div
                  id="video-list"
                  className={`${isVideoListOpen ? 'block' : 'hidden'}`}
                >
                  {course.videos?.length > 0 ? (
                    course.videos.map((video, idx) => (
                      <div
                        key={video.id}
                        className="flex items-center justify-between p-3 hover:bg-gray-700/50 rounded-lg transition duration-300"
                      >
                        <div
                          className="flex items-center gap-3 cursor-pointer"
                          onClick={() =>
                            playable(video) &&
                            openLesson(
                              video.id ?? video.videoId ?? 'index-' + idx,
                            )
                          }
                          role="button"
                          aria-disabled={!playable(video)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              e.currentTarget.click();
                            }
                          }}
                          tabIndex={playable(video) ? 0 : -1}
                          aria-label={`Play video: ${video.title}`}
                        >
                          <span className="text-gray-400 font-medium">
                            {idx + 1}.
                          </span>
                          <div>
                            <p className="font-medium text-gray-100">
                              {video.title}
                            </p>
                            <p className="text-sm text-gray-400">
                              {video.description}
                            </p>
                            <span className="text-sm text-gray-400">
                              {playable(video) ? (
                                <span className="text-green-400 flex items-center gap-1">
                                  <CheckCircle size={16} />
                                  {isInstructor &&
                                  video.deliveryState === 'REPLACING'
                                    ? 'Preparing replacement · current video available'
                                    : isInstructor &&
                                        video.deliveryState ===
                                          'REPLACEMENT_FAILED'
                                      ? 'Replacement delayed · current video available'
                                      : 'Ready to Watch'}
                                </span>
                              ) : video.deliveryState?.endsWith('FAILED') ? (
                                'Playback unavailable · retrying'
                              ) : (
                                'Processing…'
                              )}
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm text-gray-300">
                            {formatDuration(video.duration)}
                          </span>
                          {isInstructor && (
                            <div className="flex gap-2">
                              <button
                                onClick={() => openEditVideoModal(video)}
                                className="text-indigo-400 hover:text-indigo-300"
                                aria-label={`Edit video: ${video.title}`}
                              >
                                <Edit2 size={20} />
                              </button>
                              <button
                                onClick={() => handleVideoDelete(video.id)}
                                className="text-red-400 hover:text-red-300"
                                aria-label={`Delete video: ${video.title}`}
                              >
                                <Trash2 size={20} />
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="text-gray-400">No videos available yet.</p>
                  )}
                </div>
              </div>
              {published && (
                <CourseReviews
                  key={courseId}
                  id={courseId}
                  account={user?.userId ?? user?.id}
                  canWrite={isEnrolled && !isInstructor}
                  list={reviews}
                />
              )}
            </div>

            {/* Sidebar */}
            <div className="lg:self-start space-y-6">
              <div className="panel p-5 sm:p-6">
                <h2 className="text-xl font-semibold mb-4">Course Details</h2>
                <div className="space-y-3 text-gray-300">
                  <p className="flex items-center gap-2">
                    <User size={20} className="text-indigo-400" />
                    Instructor: {course.teacherName || 'Unknown'}
                  </p>
                  <p className="flex items-center gap-2">
                    <Clock size={20} className="text-indigo-400" />
                    Created:{' '}
                    {course.createdAt ? formatDate(course.createdAt) : '—'}
                  </p>
                  <p className="flex items-center gap-2">
                    <CheckCircle size={20} className="text-indigo-400" />
                    Enrollment:{' '}
                    {isLoggedIn
                      ? isEnrolled
                        ? 'Enrolled'
                        : 'Not Enrolled'
                      : 'Login Required'}
                  </p>
                </div>
              </div>

              {isInstructor && (
                <div className="panel p-5 sm:p-6">
                  <div className="flex justify-between items-center mb-4">
                    <h2 className="text-xl font-semibold">Teacher Tools</h2>
                    <button
                      onClick={toggleTeacherTools}
                      className="text-indigo-400 hover:text-indigo-300 transition duration-300"
                      aria-expanded={isTeacherToolsOpen}
                      aria-controls="teacher-tools"
                    >
                      {isTeacherToolsOpen ? 'Collapse' : 'Expand'}
                    </button>
                  </div>
                  <div
                    id="teacher-tools"
                    className={`${isTeacherToolsOpen ? 'block' : 'hidden'}`}
                  >
                    <UploadVideo
                      courseId={courseId}
                      onUploadSuccess={handleUploadSuccess}
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Video Modal */}
          {selectedVideo && (
            <div
              className="fixed inset-0 overflow-y-auto bg-black/80 flex items-center justify-center z-50"
              role="dialog"
              aria-modal="true"
              aria-labelledby="video-modal-title"
              ref={videoModalRef}
            >
              <div className="panel max-h-[90dvh] overflow-auto p-6 w-full max-w-3xl">
                <div className="flex justify-between items-center mb-4">
                  <h3 id="video-modal-title" className="text-xl font-semibold">
                    {selectedVideo.title}
                  </h3>
                  <button
                    onClick={closeVideoModal}
                    className="text-gray-300 hover:text-gray-100 transition duration-300"
                    aria-label="Close video modal"
                  >
                    <svg
                      className="w-6 h-6"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth="2"
                        d="M6 18L18 6M6 6l12 12"
                      />
                    </svg>
                  </button>
                </div>
                {selectedVideo.hlsUrl || selectedVideo.videoUrl ? (
                  <video
                    controls
                    className="w-full rounded-lg"
                    crossOrigin={
                      selectedVideo.videoUrl?.startsWith('/User/media/')
                        ? 'use-credentials'
                        : undefined
                    }
                    src={
                      selectedVideo.hlsUrl ||
                      (selectedVideo.videoUrl?.startsWith('/User/media/')
                        ? backendUri + selectedVideo.videoUrl
                        : selectedVideo.videoUrl)
                    }
                    poster={course.thumbnailUrl}
                  >
                    Your browser does not support the video tag.
                  </video>
                ) : (
                  <p className="text-red-400 text-center">
                    Video source unavailable.
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Edit Video Modal */}
          {editingVideo && isInstructor && (
            <div
              className="fixed inset-0 overflow-y-auto bg-black/80 flex items-center justify-center z-50"
              role="dialog"
              aria-modal="true"
              aria-labelledby="edit-video-modal-title"
              ref={editModalRef}
            >
              <div className="panel max-h-[90dvh] overflow-auto p-6 w-full max-w-md">
                <div className="flex justify-between items-center mb-4">
                  <h3
                    id="edit-video-modal-title"
                    className="text-xl font-semibold"
                  >
                    Edit Video
                  </h3>
                  <button
                    onClick={() => {
                      setEditingVideo(null);
                      setEditErrors({});
                    }}
                    className="text-gray-300 hover:text-gray-100 transition duration-300"
                    aria-label="Close edit video modal"
                  >
                    <svg
                      className="w-6 h-6"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth="2"
                        d="M6 18L18 6M6 6l12 12"
                      />
                    </svg>
                  </button>
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleVideoEdit(editingVideo.id);
                  }}
                  className="space-y-4"
                >
                  <div>
                    <label
                      htmlFor="edit-video-title"
                      className="flex items-center text-sm font-medium text-gray-300 mb-1"
                    >
                      Title{' '}
                      <span className="text-red-400" aria-hidden="true">
                        *
                      </span>
                    </label>
                    <input
                      id="edit-video-title"
                      type="text"
                      className={`w-full px-3 py-2 border rounded-lg text-gray-100 bg-gray-700/50 border-gray-600 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition duration-300 ${editErrors.title ? 'border-red-400' : ''}`}
                      value={editingVideo.title || ''}
                      onChange={(e) =>
                        setEditingVideo({
                          ...editingVideo,
                          title: e.target.value,
                        })
                      }
                      aria-required="true"
                      aria-describedby={
                        editErrors.title ? 'edit-title-error' : undefined
                      }
                      placeholder="Video Title"
                    />
                    {editErrors.title && (
                      <p
                        id="edit-title-error"
                        className="text-red-400 text-sm mt-1"
                      >
                        {editErrors.title}
                      </p>
                    )}
                  </div>
                  <div>
                    <label
                      htmlFor="edit-video-description"
                      className="flex items-center text-sm font-medium text-gray-300 mb-1"
                    >
                      Description
                    </label>
                    <textarea
                      id="edit-video-description"
                      className="w-full px-3 py-2 border rounded-lg text-gray-100 bg-gray-700/50 border-gray-600 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition duration-300 resize-none"
                      value={editingVideo.description || ''}
                      onChange={(e) =>
                        setEditingVideo({
                          ...editingVideo,
                          description: e.target.value,
                        })
                      }
                      rows={3}
                      placeholder="Video description..."
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="edit-video-file"
                      className="flex items-center text-sm font-medium text-gray-300 mb-1"
                    >
                      Upload New Video (Optional)
                    </label>
                    <input
                      id="edit-video-file"
                      type="file"
                      accept="video/*"
                      className="w-full px-3 py-2 border rounded-lg text-gray-100 bg-gray-700/50 border-gray-600 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition duration-300 cursor-pointer"
                      onChange={(e) =>
                        setEditingVideo({
                          ...editingVideo,
                          newVideoFile: e.target.files[0],
                        })
                      }
                    />
                  </div>
                  {editErrors.general && (
                    <div
                      className="bg-red-500/20 text-red-200 p-3 rounded-lg text-sm"
                      role="alert"
                    >
                      {editErrors.general}
                    </div>
                  )}
                  <button
                    type="submit"
                    disabled={isLoadingEdit}
                    className={`w-full px-4 py-2 rounded-lg text-white font-medium primary focus:ring-2 focus:ring-indigo-400 focus:ring-offset-2 focus:ring-offset-gray-800 transition duration-300 flex items-center justify-center space-x-2 ${isLoadingEdit ? 'opacity-75 cursor-not-allowed' : ''}`}
                    aria-label={
                      isLoadingEdit
                        ? 'Saving video changes...'
                        : 'Save video changes'
                    }
                  >
                    {isLoadingEdit && (
                      <svg
                        className="animate-spin h-5 w-5 text-white"
                        xmlns="http://www.w3.org/2000/svg"
                        fill="none"
                        viewBox="0 0 24 24"
                      >
                        <circle
                          className="opacity-25"
                          cx="12"
                          cy="12"
                          r="10"
                          stroke="currentColor"
                          strokeWidth="4"
                        />
                        <path
                          className="opacity-75"
                          fill="currentColor"
                          d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"
                        />
                      </svg>
                    )}
                    <span>{isLoadingEdit ? 'Saving...' : 'Save Changes'}</span>
                  </button>
                </form>
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );
};

export default CourseDetail;
