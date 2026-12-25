import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { PencilLine, Star } from 'lucide-react';
import { toast } from 'react-toastify';
import api from '../Services/httpClient';

const scores = [1, 2, 3, 4, 5];
const labels = [
  'Choose a rating',
  'Poor',
  'Fair',
  'Good',
  'Very good',
  'Excellent',
];
const dateFormat = new Intl.DateTimeFormat(undefined, {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
});

function Stars({ value, size = 15 }) {
  return (
    <span
      className="inline-flex gap-0.5 text-amber-300"
      role="img"
      aria-label={value + ' out of 5 stars'}
    >
      {scores.map((n) => (
        <span key={n} className="relative">
          <Star
            size={size}
            className="text-slate-600"
            fill="currentColor"
            aria-hidden="true"
          />
          <span
            className="absolute inset-y-0 left-0 overflow-hidden"
            style={{
              width: Math.min(1, Math.max(0, value - n + 1)) * 100 + '%',
            }}
          >
            <Star size={size} fill="currentColor" aria-hidden="true" />
          </span>
        </span>
      ))}
    </span>
  );
}

function Summary({ data }) {
  const average = data.average.toFixed(1);
  return (
    <div className="grid items-center gap-5 grid-cols-[auto_minmax(0,1fr)] sm:gap-10 rounded-xl border border-border bg-surface px-3 py-5 sm:px-7">
      <div className="flex flex-col items-center gap-2">
        <strong className="text-4xl sm:text-5xl tracking-tight">
          {average}
        </strong>
        <Stars value={Number(average)} size={17} />
        <span className="text-xs sm:text-sm text-text-muted">
          {data.total.toLocaleString()}{' '}
          {data.total === 1 ? 'review' : 'reviews'}
        </span>
      </div>
      <div className="space-y-1.5 text-xs text-text-secondary tabular-nums">
        {[5, 4, 3, 2, 1].map((n) => {
          const count = data.distribution[n - 1];
          const percent = (100 * count) / data.total;
          return (
            <div key={n} className="flex items-center gap-1.5 sm:gap-3">
              <span className="sr-only">
                {n} stars, {count} of {data.total} reviews
              </span>
              <span aria-hidden="true" className="flex items-center gap-1">
                {n}
                <Star
                  size={12}
                  className="text-amber-300"
                  fill="currentColor"
                />
              </span>
              <span className="flex-1 bg-surface-hover h-2 rounded-full overflow-hidden">
                <span
                  className="block bg-amber-300 h-full rounded-full"
                  style={{ width: percent + '%' }}
                />
              </span>
              <span
                className="w-9 text-right text-text-muted"
                aria-hidden="true"
              >
                {Math.round(percent)}%
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Editor({ initial, close, save, pending, error }) {
  const [rating, setRating] = useState(initial?.stars ?? 0);
  const [hover, setHover] = useState(0);
  const [feedback, setFeedback] = useState(initial?.feedback ?? '');
  const valid =
    rating > 0 &&
    feedback.trim() &&
    (rating !== initial?.stars || feedback.trim() !== initial?.feedback);
  return (
    <form
      className="rounded-xl bg-surface border border-border p-4 sm:p-5"
      onSubmit={(e) => {
        e.preventDefault();
        if (valid && !pending)
          save({ stars: rating, feedback: feedback.trim() });
      }}
    >
      <fieldset disabled={pending}>
        <legend className="font-semibold">
          {initial ? 'Edit your rating' : 'How would you rate this course?'}
        </legend>
        <div className="flex flex-wrap gap-x-4 items-center mt-2 mb-4">
          <div className="flex -ml-1.5" onMouseLeave={() => setHover(0)}>
            {scores.map((n) => (
              <label
                className="cursor-pointer"
                key={n}
                onMouseMove={() => setHover(n)}
              >
                <input
                  type="radio"
                  name="stars"
                  value={n}
                  autoFocus={n === (initial?.stars || 1)}
                  checked={rating === n}
                  onChange={() => {
                    setRating(n);
                    setHover(0);
                  }}
                  onKeyDown={() => setHover(0)}
                  aria-label={
                    n + (n === 1 ? ' star' : ' stars') + ' — ' + labels[n]
                  }
                  className="sr-only peer"
                  required
                />
                <span className="flex size-11 items-center justify-center rounded-lg peer-focus-visible:outline-2 peer-focus-visible:outline-brand-400">
                  <Star
                    size={31}
                    strokeWidth={1.5}
                    aria-hidden="true"
                    className={
                      'transition-colors ' +
                      (n <= (hover || rating)
                        ? 'text-amber-300 fill-current'
                        : 'text-slate-400')
                    }
                  />
                </span>
              </label>
            ))}
          </div>
          <span className="text-sm text-text-secondary">
            {labels[hover || rating]}
          </span>
        </div>
        <div className="flex justify-between items-center mb-2">
          <label htmlFor="review-text" className="text-sm font-medium">
            Your review
          </label>
          <span
            className="text-xs text-text-muted tabular-nums"
            id="review-count"
          >
            {feedback.length} / 800
          </span>
        </div>
        <textarea
          id="review-text"
          onFocus={() => setHover(0)}
          className="field w-full block min-h-28 py-3 resize-y text-sm"
          value={feedback}
          onChange={(e) => setFeedback(e.target.value)}
          maxLength={800}
          required
          aria-describedby="review-count public-review"
          placeholder="Which lesson helped you most? What could be clearer?"
        />
        <p id="public-review" className="text-xs text-text-muted mt-2">
          Your name and review will be public.
        </p>
        {error && (
          <p role="alert" className="text-sm text-red-300 mt-3">
            We couldn’t save your review. Please try again.
          </p>
        )}
        <div className="flex justify-end items-center gap-4 mt-4">
          <button
            type="button"
            className="text-sm text-text-secondary hover:text-white min-h-10"
            onClick={close}
          >
            Cancel
          </button>
          <button className="primary" disabled={!valid || pending}>
            {pending ? 'Saving…' : initial ? 'Save changes' : 'Post review'}
          </button>
        </div>
      </fieldset>
    </form>
  );
}

function ReviewAction({ id, account }) {
  const [editing, setEditing] = useState(false);
  const cache = useQueryClient();
  const action = useRef(null);
  const restoreFocus = useRef(false);
  useEffect(() => {
    if (!editing && restoreFocus.current) {
      action.current?.focus({ preventScroll: true });
      restoreFocus.current = false;
    }
  }, [editing]);
  const path = '/User/academy/' + id + '/review';
  const queryKey = ['myReview', id, account];
  const mine = useQuery({
    queryKey,
    queryFn: async ({ signal }) =>
      (await api.get(path, { signal })).data || null,
    refetchOnWindowFocus: false,
  });
  const save = useMutation({
    mutationFn: (values) => api.put(path, values),
    onSuccess: (_, values) => {
      cache.setQueryData(queryKey, values);
      cache.invalidateQueries({ queryKey: ['reviews', id] });
      cache.invalidateQueries({
        predicate: ({ queryKey: [key] }) =>
          ['discover', 'filtered', 'cards', 'related', 'suggest'].includes(key),
      });
      setEditing(false);
      toast.success(mine.data ? 'Review updated' : 'Review posted');
    },
  });
  if (mine.isPending)
    return (
      <p className="text-sm text-text-muted" role="status">
        Checking your review…
      </p>
    );
  if (mine.isError && !editing)
    return (
      <button className="chip" onClick={() => mine.refetch()}>
        Retry loading your review
      </button>
    );
  if (editing)
    return (
      <Editor
        initial={mine.data}
        close={() => setEditing(false)}
        save={save.mutate}
        pending={save.isPending}
        error={save.isError}
      />
    );
  return (
    <button
      ref={action}
      className={mine.data ? 'chip' : 'primary'}
      onClick={() => {
        restoreFocus.current = true;
        save.reset();
        setEditing(true);
      }}
    >
      <PencilLine size={16} aria-hidden="true" />
      {mine.data ? 'Edit your review' : 'Rate this course'}
    </button>
  );
}

export default function CourseReviews({ id, account, canWrite, list }) {
  const section = useRef(null);
  const { data } = list;
  useEffect(() => {
    if (window.location.hash === '#reviews') {
      section.current.focus({ preventScroll: true });
      section.current.scrollIntoView({ block: 'start' });
    }
  }, []);
  return (
    <section
      id="reviews"
      ref={section}
      tabIndex={-1}
      aria-labelledby="review-heading"
      className="panel p-4 sm:p-6 space-y-5 scroll-mt-24"
    >
      <h2 id="review-heading" className="text-xl font-semibold">
        Ratings &amp; reviews
      </h2>
      {list.isPending ? (
        <p className="text-text-muted py-8" role="status">
          Loading reviews…
        </p>
      ) : !data ? (
        <div role="alert" className="flex gap-3 items-center text-sm">
          Couldn’t load reviews.{' '}
          <button className="chip" onClick={() => list.refetch()}>
            Try again
          </button>
        </div>
      ) : (
        <>
          {data.total > 0 ? (
            <Summary data={data} />
          ) : (
            <div className="rounded-xl border border-border p-5 bg-surface text-center">
              <Star
                aria-hidden="true"
                className="mx-auto text-amber-300 mb-2"
                size={26}
              />
              <p className="font-medium">No reviews yet</p>
              <p className="mt-1 text-sm text-text-muted">
                {canWrite
                  ? 'Be the first to share what you learned.'
                  : 'Reviews from enrolled learners will appear here.'}
              </p>
            </div>
          )}
          {canWrite && <ReviewAction id={id} account={account} />}
          {list.isError && (
            <button onClick={() => list.refetch()} className="chip">
              Couldn’t refresh reviews. Retry
            </button>
          )}
          {data.entries.length > 0 && (
            <div>
              <h3 className="font-semibold">
                {data.total > data.entries.length
                  ? 'Latest ' + data.entries.length + ' reviews'
                  : 'Learner reviews'}
              </h3>
              <ul className="divide-y divide-border">
                {data.entries.map((entry, i) => {
                  const date = new Date(entry.updatedMs);
                  return (
                    <li key={i} className="py-5 last:pb-0">
                      <div className="flex items-center gap-3">
                        <span
                          className="grid place-items-center size-10 rounded-full bg-brand-100 text-brand-400 font-semibold shrink-0"
                          aria-hidden="true"
                        >
                          {entry.name
                            .split(/\s+/)
                            .slice(0, 2)
                            .map((part) => Array.from(part)[0])
                            .join('')
                            .toUpperCase()}
                        </span>
                        <div className="flex-1 min-w-0">
                          <p className="font-semibold text-sm break-words">
                            {entry.name}
                          </p>
                          <div className="flex flex-wrap gap-x-3 items-center mt-1">
                            <Stars value={entry.stars} />
                            <time
                              className="text-text-muted text-xs"
                              dateTime={date.toISOString()}
                            >
                              {dateFormat.format(date)}
                            </time>
                          </div>
                        </div>
                      </div>
                      <p className="mt-3 break-words whitespace-pre-line text-text-secondary leading-relaxed text-sm sm:text-base">
                        {entry.feedback}
                      </p>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </>
      )}
    </section>
  );
}
