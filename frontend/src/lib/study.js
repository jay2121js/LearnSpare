import { cloudStudy, changes } from './cloudStudy';
import { createContext, useContext, useSyncExternalStore } from 'react';
import { toast } from 'react-toastify';
import api from '../Services/courseService';

export const StudyContext = createContext(null);
export function createStudy(user) {
  const identity = user?.userId ?? user?.id ?? user?.email ?? user?.username;
  const cloudId = user?.userId;
  const legacyKey = 'learnspare:v1:member:' + (user?.email || user?.username);
  const key = cloudId
    ? 'learnspare:v2:member:' + cloudId
    : user
      ? identity == null
        ? null
        : 'learnspare:v1:member:' + identity
      : 'learnspare:v1:guest';
  const listeners = new Set();
  const empty = { saved: [], recent: [], progress: {}, notes: {} };
  function read(source = key) {
    try {
      const data = source && JSON.parse(localStorage.getItem(source));
      if (
        Array.isArray(data?.saved) &&
        Array.isArray(data.recent) &&
        data.notes &&
        data.progress
      )
        return data;
    } catch {
      /* Keep playback available when browser storage is blocked. */
    }
    return empty;
  }
  const cached = read();
  const legacy = cloudId ? read(legacyKey) : empty;
  let state = {
    ...cached,
    pending: cached.pending || [],
    sync: cloudId ? 'loading' : 'local',
    canImport:
      !cached.imported &&
      !!(
        legacy.saved.length ||
        Object.keys(legacy.notes).length ||
        Object.keys(legacy.progress).length
      ),
  };
  const notify = () => listeners.forEach((fn) => fn());
  const remote = cloudId ? cloudStudy(cloudId, () => state, patch) : null;
  const sync = (e) => {
    if (e.key === key || e.key === null) {
      const fresh = read();
      if (!state.pending.length && !fresh.pending?.length) {
        state = { ...state, ...fresh, pending: [], sync: state.sync };
        notify();
      }
    }
  };
  function patch(values) {
    if (Object.keys(values).every((key) => values[key] === state[key])) return;
    state = { ...state, ...values };
    if (Object.keys(values).every((name) => name === 'sync')) {
      notify();
      return;
    }
    try {
      if (!key) throw new Error();
      localStorage.setItem(key, JSON.stringify(state));
    } catch {
      toast.warning(
        'Browser storage unavailable. Changes will only last for this visit.',
        { toastId: 'local-only' },
      );
    }
    notify();
  }
  function queue(values, ops) {
    if (!remote || !ops.length) {
      patch(values);
      return;
    }
    const pending = [...state.pending];
    for (const op of ops) {
      if (op.kind === 'POSITION' && op.completed == null) {
        const i = pending.findIndex(
          (x, i) =>
            i > 0 &&
            x.kind === 'POSITION' &&
            x.videoId === op.videoId &&
            x.completed == null,
        );
        if (i > 0) pending.splice(i, 1);
      }
      pending.push(op);
    }
    patch({
      ...values,
      pending,
      sync: state.sync === 'paused' ? 'paused' : 'saving',
    });
    remote.send();
  }
  function update(fn) {
    const values = fn(state);
    queue(values, remote ? changes(state, { ...state, ...values }) : []);
  }
  return {
    start: () => remote?.start(),
    retry: () => remote?.retry(),
    importLegacy: () => {
      queue({ imported: true, canImport: false }, changes(empty, legacy, true));
      remote.retry();
    },
    get: () => state,
    subscribe(fn) {
      if (!listeners.size) window.addEventListener('storage', sync);
      listeners.add(fn);
      return () => {
        listeners.delete(fn);
        if (!listeners.size) window.removeEventListener('storage', sync);
      };
    },
    update,
    visit(id) {
      if (state.recent[0] === id) return;
      update((s) => ({
        recent: [id, ...s.recent.filter((i) => i !== id)].slice(0, 12),
      }));
    },
    record(id, lesson, seconds, ids, complete = false) {
      update((s) => {
        const prev = s.progress[id];
        const completed = new Set(prev?.done);
        const done = ids.filter(
          (i) => completed.has(i) || (complete && i === lesson),
        );
        return {
          progress: {
            ...s.progress,
            [id]: {
              last: lesson,
              updated: Date.now(),
              total: ids.length,
              done,
              positions: {
                ...prev?.positions,
                [lesson]: complete ? 0 : seconds,
              },
            },
          },
        };
      });
    },
  };
}
export function useStudy() {
  const store = useContext(StudyContext);
  return [useSyncExternalStore(store.subscribe, store.get), store];
}
// Cards only subscribe to the individual value they display.
export function useStudyValue(select) {
  const store = useContext(StudyContext);
  return [
    useSyncExternalStore(store.subscribe, () => select(store.get())),
    store,
  ];
}
export function detailQuery(id) {
  return {
    queryKey: ['details', String(id)],
    queryFn: ({ signal }) => api.getCourse(id, signal),
    staleTime: 15000,
  };
}
export function timeLabel(t = 0) {
  const seconds = Math.max(0, Math.floor(t));
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
}
