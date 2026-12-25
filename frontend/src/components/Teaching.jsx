import Insights from './Insights';
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Users,
  GraduationCap,
  BookOpen,
  CheckCircle2,
  RefreshCw,
  UserPlus,
  Megaphone,
} from 'lucide-react';
import { toast } from 'react-toastify';
import client from '../Services/httpClient';

const endpoint = '/Instructor/teaching';
function Announcement({ course }) {
  const [text, setText] = useState('');
  const send = useMutation({
    mutationFn: async () =>
      (
        await client.post(endpoint + '/' + course.courseId + '/announcements', {
          message: text.trim(),
        })
      ).data,
    onSuccess: (count) => {
      if (count) setText('');
      toast.info(
        count
          ? 'Sent to ' + count + ' student' + (count === 1 ? '' : 's')
          : 'No students enrolled yet.',
      );
    },
    onError: () =>
      toast.error(
        'Could not send this announcement. Your draft is still here.',
      ),
  });
  return (
    <details className="border-t border-border py-4">
      <summary className="cursor-pointer text-brand-400 font-semibold">
        <Megaphone className="inline mx-1" size={16} /> Announce to students
      </summary>
      <form
        className="mt-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (text.trim() && course.enrolled && !send.isPending) send.mutate();
        }}
      >
        <label className="text-text-secondary">
          Send an in-app notification to everyone enrolled in {course.title}.
          <textarea
            rows={3}
            className="field mt-2 w-full"
            aria-label="Course announcement"
            value={text}
            onChange={(e) => setText(e.target.value)}
            required
            maxLength={500}
            disabled={send.isPending}
            placeholder="Share an update with your students…"
          />
        </label>
        <div className="flex flex-wrap gap-2 justify-between items-center mt-2">
          <span className="text-text-muted text-xs">{text.length} / 500</span>
          <button
            disabled={!text.trim() || !course.enrolled || send.isPending}
            className="primary"
          >
            {send.isPending
              ? 'Sending…'
              : course.enrolled
                ? 'Send to ' +
                  course.enrolled +
                  (course.enrolled === 1 ? ' student' : ' students')
                : 'No students enrolled'}
          </button>
        </div>
      </form>
    </details>
  );
}
function Roster({ course }) {
  const [name, setName] = useState('');
  const [search, setSearch] = useState('');
  const path = endpoint + '/' + course.courseId + '/students';
  const {
    data = [],
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ['roster', course.courseId],
    queryFn: async () => (await client.get(path)).data,
    staleTime: 0,
  });
  const edit = useMutation({
    mutationFn: (student) =>
      student
        ? client.delete(path + '/' + student.studentId)
        : client.post(path, { username: name.trim() }),
    onSuccess: (_, student) => {
      if (!student) setName('');
      toast.success(student ? 'Enrollment removed' : 'Student enrolled');
    },
    onError: (e) =>
      toast.error(
        {
          404: 'No student found with that username.',
          409: 'This student is already enrolled.',
          403: 'You cannot manage this course.',
        }[e.response?.status] || 'Could not update enrollment. Try again.',
      ),
  });
  const rows = data.filter((s) =>
    (s.username + ' ' + (s.name || ''))
      .toLowerCase()
      .includes(search.trim().toLowerCase()),
  );
  return (
    <div>
      <div className="flex flex-wrap gap-3 py-4 border-t border-border">
        <input
          type="search"
          placeholder="Search students"
          aria-label="Search students"
          className="field min-w-0 grow"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <form
          className="flex flex-wrap gap-2 grow"
          onSubmit={(e) => {
            e.preventDefault();
            if (name.trim()) edit.mutate(null);
          }}
        >
          <input
            aria-label="Student username"
            className="field min-w-0 grow"
            placeholder="Existing student username"
            required
            maxLength={255}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <button className="primary" disabled={!name.trim() || edit.isPending}>
            <UserPlus size={16} />
            Enroll student
          </button>
        </form>
      </div>
      {isLoading ? (
        <p role="status">Loading students…</p>
      ) : error ? (
        <button className="chip" onClick={() => refetch()}>
          Retry student list
        </button>
      ) : !rows.length ? (
        <p role="status" className="text-text-muted py-4">
          {data.length ? 'No matching students.' : 'No students enrolled yet.'}
        </p>
      ) : (
        <ul className="divide-y divide-border max-h-[400px] overflow-auto">
          {rows.map((s) => (
            <li
              key={s.studentId}
              className="py-4 flex flex-wrap items-center gap-4"
            >
              <div className="flex-1 min-w-32">
                <strong>{s.name || s.username}</strong>
                <p className="text-text-muted">@{s.username}</p>
              </div>
              <div className="w-36">
                <span>
                  {s.completed} / {course.lessons} completed
                </span>
                <progress
                  className="study-progress mt-2"
                  aria-label={'Completed lessons for ' + s.username}
                  max={course.lessons || 1}
                  value={s.completed}
                />
              </div>
              <div className="min-w-32 sm:ml-6 text-text-muted">
                {s.lastActivity
                  ? 'Last active ' +
                    new Date(s.lastActivity).toLocaleDateString()
                  : 'Not started'}
              </div>
              <button
                disabled={edit.isPending}
                className="text-red-300 hover:underline px-2 py-2"
                aria-label={'Remove ' + s.username}
                onClick={() => {
                  if (
                    window.confirm(
                      'Remove @' +
                        s.username +
                        ' from ' +
                        course.title +
                        '? Their account and progress will be kept. They can enroll again.',
                    )
                  )
                    edit.mutate(s);
                }}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function Teaching() {
  const [id, setId] = useState('');
  const cache = useQueryClient();
  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ['teaching-summary'],
    queryFn: async () => (await client.get(endpoint)).data,
    staleTime: 0,
  });
  if (isLoading)
    return (
      <div role="status" className="panel p-6 mb-6">
        Loading teaching overview…
      </div>
    );
  if (error || !data)
    return (
      <div role="alert" className="panel p-5 mb-6">
        Teaching data unavailable.{' '}
        <button className="text-brand-400" onClick={() => refetch()}>
          Try again
        </button>
      </div>
    );
  const course =
    data.courses.find((c) => String(c.courseId) === id) || data.courses[0];
  if (!course) return null;
  const sum = (key) => data.courses.reduce((total, c) => total + c[key], 0);
  const enrolled = sum('enrolled');
  const rate = enrolled
    ? Math.round((100 * sum('completed')) / enrolled) + '%'
    : '—';
  return (
    <section className="mb-8">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
        {[
          [<Users />, data.students, 'Unique students'],
          [<BookOpen />, enrolled, 'Enrollments'],
          [<GraduationCap />, sum('completed'), 'Completions'],
          [<CheckCircle2 />, rate, 'Completion rate'],
        ].map(([icon, value, label]) => (
          <div className="panel p-4" key={label}>
            <div className="text-brand-400 mb-3">{icon}</div>
            <div className="text-2xl font-bold">{value}</div>
            <div className="text-text-muted text-sm">{label}</div>
          </div>
        ))}
      </div>
      <div className="panel p-4 sm:p-6 text-sm">
        <div className="flex gap-3 items-center flex-wrap">
          <h2 className="text-lg font-semibold mr-auto">Student management</h2>
          <select
            aria-label="Manage course"
            className="field max-w-full min-w-0 sm:max-w-[50%]"
            value={course.courseId}
            onChange={(e) => setId(e.target.value)}
          >
            {data.courses.map((c) => (
              <option key={c.courseId} value={c.courseId}>
                {c.title || 'Course ' + c.courseId}
              </option>
            ))}
          </select>
          <button
            aria-label="Refresh teaching overview"
            disabled={isFetching}
            onClick={() => {
              refetch();
              cache.invalidateQueries({ queryKey: ['roster'] });
            }}
          >
            <RefreshCw size={16} />
          </button>
        </div>
        <div className="flex gap-4 flex-wrap mt-5 mb-2">
          <span>{course.enrolled} enrolled</span>
          <span className="text-sky-300">
            {course.started - course.completed} in progress
          </span>
          <span className="text-brand-400">{course.completed} completed</span>
          <span className="text-text-muted">
            {course.enrolled - course.started} not started
          </span>
        </div>
        <div
          className="flex rounded-full mb-5 bg-surface-hover overflow-hidden h-2"
          aria-hidden="true"
        >
          <div
            className="bg-brand-400"
            style={{
              width: (100 * course.completed) / (course.enrolled || 1) + '%',
            }}
          />
          <div
            className="bg-sky-400"
            style={{
              width:
                (100 * (course.started - course.completed)) /
                  (course.enrolled || 1) +
                '%',
            }}
          />
        </div>
        <Insights key={'analytics' + course.courseId} id={course.courseId} />
        <Announcement key={'notice' + course.courseId} course={course} />
        <Roster course={course} key={course.courseId} />
      </div>
    </section>
  );
}
