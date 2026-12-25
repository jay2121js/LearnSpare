import { lazy, Suspense, useState, useRef, useEffect, useMemo } from 'react';
import { Trash2, NotebookPen, Clock3, CheckCircle2 } from 'lucide-react';
import SyncStatus from './SyncStatus';
import { toast } from 'react-toastify';
import { useStudy, timeLabel } from '../lib/study';
const VideoPlayer = lazy(() => import('../Pages/videoPlayer'));

export default function Lesson({
  courseId,
  chapters,
  index,
  go,
  auto,
  full,
  setFull,
}) {
  const [{ progress, notes }, store] = useStudy();
  const lesson = chapters[index];
  const id = lesson.id;
  const ids = useMemo(() => chapters.map((c) => c.id), [chapters]);
  const player = useRef(null);
  const next = useRef(null);
  next.current = () => {
    if (auto && index + 1 < chapters.length) go(index + 1);
  };
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  const [draft, setDraft] = useState('');
  const [stamp, setStamp] = useState(null);
  const [start] = useState(() => progress[courseId]?.positions[id] || 0);
  const options = useMemo(
    () => ({
      controls: true,
      crossOrigin: lesson.url.includes('/User/media/')
        ? 'use-credentials'
        : undefined,
      responsive: true,
      autoplay: true,
      playsinline: true,
      playbackRates: [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2],
      sources: [{ src: lesson.url, type: lesson.mime }],
    }),
    [lesson.url, lesson.mime],
  );
  const entries = (notes[courseId] || [])
    .filter((n) => n.lesson === id)
    .sort((a, b) => a.at - b.at);
  function onReady(p) {
    player.current = p;
    let previous = -1;
    let loaded = false;
    const save = (force = false) => {
      if (!loaded || p.isDisposed() || p.ended() || p.error()) return;
      const at = Math.floor(p.currentTime());
      if (
        !Number.isFinite(at) ||
        at < 1 ||
        at === previous ||
        (!force && Math.abs(at - previous) < 12)
      )
        return;
      previous = at;
      store.record(courseId, id, at, ids);
    };
    const flush = () => save(true);
    function resume() {
      if (loaded || p.isDisposed()) return;
      loaded = true;
      const initial = start > 0 && start < p.duration() - 1 ? start : 0;
      if (initial) p.currentTime(initial);
      previous = initial;
      store.record(courseId, id, initial, ids);
      setReady(true);
    }
    p.one('loadedmetadata', resume);
    if (p.readyState() >= 1) resume();
    p.on('timeupdate', () => save());
    p.on('pause', flush);
    p.on('seeked', flush);
    p.on('ended', () => {
      store.record(courseId, id, 0, ids, true);
      next.current?.();
    });
    p.on('error', () => {
      setFailed(true);
      setReady(false);
    });
    window.addEventListener('pagehide', flush);
    p.one('dispose', () => {
      flush();
      window.removeEventListener('pagehide', flush);
    });
  }
  useEffect(() => {
    function shortcut(e) {
      const p = player.current;
      if (
        !p ||
        p.isDisposed() ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        e.target.closest(
          'input,textarea,select,button,a,[contenteditable],.video-js,[role=dialog]',
        )
      )
        return;
      const key = e.key.toLowerCase();
      if (!['k', 'j', 'l', 't'].includes(key)) return;
      e.preventDefault();
      if (key === 'k') {
        if (p.paused()) p.play()?.catch(() => {});
        else p.pause();
      } else if (key === 't') setFull((v) => !v);
      else
        p.currentTime(Math.max(0, p.currentTime() + (key === 'j' ? -10 : 10)));
    }
    window.addEventListener('keydown', shortcut);
    return () => window.removeEventListener('keydown', shortcut);
  }, [setFull]);
  function changeNotes(fn) {
    store.update((s) => ({
      notes: { ...s.notes, [courseId]: fn(s.notes[courseId] || []) },
    }));
  }
  function add(e) {
    e.preventDefault();
    if (!draft.trim() || !ready) return;
    const note = {
      id: crypto.randomUUID?.() ?? Date.now().toString(),
      lesson: id,
      at: stamp ?? Math.floor(player.current.currentTime()),
      text: draft.trim(),
    };
    changeNotes((list) => [...list, note]);
    setDraft('');
    setStamp(null);
    toast.success('Note saved at ' + timeLabel(note.at));
  }
  return (
    <div className="min-w-0">
      <div className="panel overflow-hidden">
        <div className="aspect-video bg-black grid place-items-center">
          {!lesson.url ? (
            <p role="status">
              {lesson.unavailable
                ? 'Playback unavailable. We’re checking again.'
                : 'This lesson is still processing.'}
            </p>
          ) : failed ? (
            <div role="alert" className="text-center">
              Video unavailable.
              <br />
              <button className="chip mt-3" onClick={() => setFailed(false)}>
                Retry video
              </button>
            </div>
          ) : (
            <Suspense fallback={<p role="status">Loading player…</p>}>
              <VideoPlayer options={options} onReady={onReady} />
            </Suspense>
          )}
        </div>
        <div className="p-4 sm:p-6">
          <div className="flex gap-3 justify-between flex-wrap items-center text-sm text-text-muted">
            <span className="flex items-center gap-2">
              <Clock3 size={15} />
              {lesson.duration} · Lesson {index + 1} of {chapters.length}
            </span>
            <button
              className="hidden lg:block hover:text-brand-400"
              onClick={() => setFull(!full)}
              aria-pressed={full}
            >
              {full ? 'Show curriculum' : 'Theatre mode'}
            </button>
          </div>
          <h2 className="section-title my-3">{lesson.title}</h2>
          {lesson.description && (
            <p className="text-text-secondary text-sm mb-4">
              {lesson.description}
            </p>
          )}
          <div className="flex gap-2 flex-wrap items-center">
            <button
              className="chip"
              onClick={() => go(index - 1)}
              disabled={!index}
            >
              Previous
            </button>
            {index + 1 < chapters.length && (
              <button className="primary" onClick={() => go(index + 1)}>
                Next lesson
              </button>
            )}
            <button
              className="inline-flex gap-2 items-center text-brand-400 text-sm ml-auto py-2"
              disabled={!ready}
              aria-pressed={progress[courseId]?.done.includes(id) || false}
              onClick={() =>
                store.update((s) => {
                  const prev = s.progress[courseId] || {
                    total: ids.length,
                    done: [],
                    positions: {},
                    last: id,
                  };
                  const done = ids.filter((i) =>
                    i === id ? !prev.done.includes(i) : prev.done.includes(i),
                  );
                  return {
                    progress: {
                      ...s.progress,
                      [courseId]: {
                        ...prev,
                        done,
                        total: ids.length,
                        updated: Date.now(),
                      },
                    },
                  };
                })
              }
            >
              <CheckCircle2 size={17} />
              {progress[courseId]?.done.includes(id)
                ? 'Completed'
                : 'Mark complete'}
            </button>
          </div>
          <p className="hidden lg:block text-xs text-text-muted mt-4">
            J / L · Skip 10s · K · Play or pause · T · Theatre
          </p>
        </div>
      </div>
      <section className="panel p-4 sm:p-6 mt-5">
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <NotebookPen size={19} /> Lesson notes
        </h2>
        <p className="text-sm text-text-muted my-2">
          Select a timestamp to replay that moment.
        </p>
        <SyncStatus />
        <form onSubmit={add}>
          <textarea
            className="field w-full resize-y mt-2 py-3 text-sm"
            style={{ height: '6rem' }}
            aria-label="Lesson note"
            placeholder="Write a note about this moment…"
            maxLength={2000}
            value={draft}
            disabled={!ready}
            onFocus={() => {
              if (stamp === null)
                setStamp(Math.floor(player.current.currentTime()));
            }}
            onChange={(e) => {
              setDraft(e.target.value);
              if (!e.target.value) setStamp(null);
              else if (stamp === null)
                setStamp(Math.floor(player.current.currentTime()));
            }}
          />
          <div className="flex items-center justify-between mt-2">
            <span className="text-sm text-brand-400">
              {stamp !== null && timeLabel(stamp)}
            </span>
            <button className="primary" disabled={!ready || !draft.trim()}>
              Save note
            </button>
          </div>
        </form>
        {entries.map((n) => (
          <div
            className="flex items-start gap-3 pt-4 mt-4 border-t border-border text-sm"
            key={n.id}
          >
            <button
              disabled={!ready}
              className="text-brand-400 font-semibold"
              onClick={() => {
                player.current.currentTime(n.at);
                player.current.el().scrollIntoView({ block: 'center' });
                player.current.play()?.catch(() => {});
              }}
            >
              {timeLabel(n.at)}
            </button>
            <p className="flex-1 whitespace-pre-wrap">{n.text}</p>
            <button
              aria-label={'Delete note at ' + timeLabel(n.at)}
              className="text-text-muted hover:text-red-400"
              onClick={() => {
                changeNotes((list) => list.filter((item) => item.id !== n.id));
                toast(
                  <button onClick={() => changeNotes((list) => [...list, n])}>
                    Note removed · Undo
                  </button>,
                );
              }}
            >
              <Trash2 size={16} />
            </button>
          </div>
        ))}
      </section>
    </div>
  );
}
