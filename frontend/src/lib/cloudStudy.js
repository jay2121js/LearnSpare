import client from '../Services/httpClient';

// Send only the changed item. A playback heartbeat must never replace notes,
// unrelated lessons or a completion flag set on another device.
export function changes(before, after, importing = false) {
  const ops = [];
  if (before.saved !== after.saved) {
    const previous = new Set(before.saved),
      next = new Set(after.saved);
    for (const id of before.saved)
      if (!next.has(id)) ops.push({ kind: 'UNSAVE', courseId: +id });
    for (const id of [...after.saved].reverse())
      if (!previous.has(id)) ops.push({ kind: 'SAVE', courseId: +id });
  }
  if (before.notes !== after.notes)
    for (const [courseId, notes] of Object.entries(after.notes)) {
      const old = before.notes[courseId] || [];
      if (notes === old) continue;
      const previous = new Set(old.map((n) => n.id)),
        next = new Set(notes.map((n) => n.id));
      for (const n of old)
        if (!next.has(n.id))
          ops.push({
            kind: 'REMOVE_NOTE',
            courseId: +courseId,
            videoId: +n.lesson,
            noteId: n.id,
          });
      for (const n of notes)
        if (!previous.has(n.id))
          ops.push({
            kind: 'NOTE',
            courseId: +courseId,
            videoId: +n.lesson,
            noteId: n.id,
            seconds: n.at,
            text: n.text,
          });
    }
  if (before.progress !== after.progress)
    for (const [courseId, p] of Object.entries(after.progress)) {
      const prev = before.progress[courseId];
      if (prev === p) continue;
      const completedIds = new Set(p.done),
        oldIds = new Set(prev?.done);
      const ids = new Set([...Object.keys(p.positions), ...p.done]);
      ids.delete(p.last);
      ids.add(p.last);
      for (const id of ids) {
        const seconds = p.positions[id] || 0;
        const completed = completedIds.has(id);
        const changed = completed !== oldIds.has(id);
        if (
          !changed &&
          prev?.positions[id] === seconds &&
          (id !== p.last || prev.last === p.last)
        )
          continue;
        ops.push({
          kind: 'POSITION',
          courseId: +courseId,
          videoId: +id,
          seconds,
          completed: changed ? completed : null,
          importing,
        });
      }
    }
  return ops.filter(
    (op) => op.courseId > 0 && (op.videoId === undefined || op.videoId > 0),
  );
}

function decode(data) {
  const progress = {},
    notes = {};
  for (const row of data.progress) {
    const id = String(row.videoId);
    const p = (progress[row.courseId] ??= { done: [], positions: {} });
    p.total = row.total;
    p.last = id;
    p.updated = row.updated;
    p.positions[id] = row.seconds;
    if (row.completed) p.done.push(id);
  }
  for (const n of data.notes)
    (notes[n.courseId] ??= []).push({
      id: n.id,
      lesson: String(n.videoId),
      at: n.at,
      text: n.text,
    });
  return { progress, notes, saved: data.saved.map(String) };
}

export function cloudStudy(uid, get, patch) {
  let active = false,
    running = false,
    timer,
    refresh = true;
  const timeout = 12000;
  async function run() {
    if (!active || running) return;
    clearTimeout(timer);
    running = true;
    try {
      if (!navigator.onLine) throw new Error('offline');
      while (active) {
        const op = get().pending[0];
        if (op) {
          try {
            await client.put('/User/study/' + uid, op, { timeout });
          } catch (e) {
            if (
              e.sessionExpired ||
              ![400, 403, 404].includes(e.response?.status)
            )
              throw e;
            patch({ rejected: true });
            refresh = true;
          }
          if (!active) return;
          patch({ pending: get().pending.filter((x) => x !== op) });
          continue;
        }
        if (!refresh) break;
        const { data } = await client.get('/User/study', { timeout });
        if (!active) return;
        if (data.userId !== uid) throw new Error('Session changed');
        if (get().pending.length) continue;
        refresh = false;
        patch(decode(data));
      }
      if (active) patch({ sync: 'current' });
    } catch {
      if (active) {
        patch({ sync: 'paused' });
        timer = setTimeout(retry, 30000);
      }
    } finally {
      running = false;
    }
  }
  function retry() {
    refresh = true;
    run();
  }
  function focus() {
    if (document.visibilityState === 'visible') retry();
  }
  return {
    start() {
      active = true;
      window.addEventListener('online', retry);
      document.addEventListener('visibilitychange', focus);
      queueMicrotask(retry);
      return () => {
        active = false;
        clearTimeout(timer);
        window.removeEventListener('online', retry);
        document.removeEventListener('visibilitychange', focus);
      };
    },
    retry,
    send() {
      clearTimeout(timer);
      timer = setTimeout(run, 150);
    },
  };
}
