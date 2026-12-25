import { useEffect, useRef, useState } from 'react';
import { Popover, PopoverButton, PopoverPanel } from '@headlessui/react';
import {
  useInfiniteQuery,
  useQuery,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query';
import {
  Bell,
  BellRing,
  Check,
  CheckCheck,
  CircleAlert,
  GraduationCap,
  Megaphone,
  Play,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import client, { backendUri } from './httpClient';

const types = {
  ENROLLMENT: ['New enrollment', UserPlus],
  ADDED: ['Course enrollment', UserPlus],
  COMPLETED: ['Course completed', GraduationCap],
  STUDENT_COMPLETED: ['Student milestone', GraduationCap],
  ANNOUNCEMENT: ['Announcement', Megaphone],
  LESSON_NEW: ['New lesson', Play],
  LESSON_UPDATED: ['Lesson updated', Play],
  VIDEO_READY: ['Video ready', CheckCheck],
  VIDEO_FAILED: ['Video needs attention', CircleAlert],
};

function relativeTime(time) {
  const minutes = Math.floor((Date.now() - time) / 60000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return minutes + 'm ago';
  if (minutes < 1440) return Math.floor(minutes / 60) + 'h ago';
  if (minutes < 10080) return Math.floor(minutes / 1440) + 'd ago';
  return new Date(time).toLocaleDateString();
}

export default function NotificationDropdown({ account }) {
  return (
    <Popover className="relative">
      {({ open }) => <Inbox account={account} open={open} />}
    </Popover>
  );
}

function Inbox({ account, open }) {
  const cache = useQueryClient();
  const navigate = useNavigate();
  const [unreadOnly, setFilter] = useState(false);
  const path = '/User/notifications/' + account;
  const inbox = useInfiniteQuery({
    queryKey: ['inbox', account, unreadOnly],
    queryFn: async ({ pageParam, signal }) =>
      (
        await client.get(path, {
          signal,
          params: { unread: unreadOnly, before: pageParam },
        })
      ).data,
    initialPageParam: null,
    getNextPageParam: (page) => page.next ?? undefined,
    enabled: open,
    staleTime: 0,
    gcTime: 30000,
    refetchOnWindowFocus: true,
  });
  const latest = useRef();
  const [connected, setConnected] = useState(window.EventSource ? null : false);
  const summary = useQuery({
    queryKey: ['inbox', account, 'summary'],
    queryFn: async ({ signal }) =>
      (
        await client.get(path + '/summary', {
          signal,
          params: { after: latest.current },
        })
      ).data,
    enabled: connected !== null || open,
    staleTime: 10000,
    refetchInterval: connected ? false : 60000,
    refetchOnWindowFocus: true,
  });
  const head = summary.data;
  const count = head?.unread ?? inbox.data?.pages[0]?.unread ?? 0;
  const items = inbox.data?.pages.flatMap((p) => p.items) ?? [];
  const refreshTimer = useRef();
  const schedule = () => {
    clearTimeout(refreshTimer.current);
    refreshTimer.current = setTimeout(
      () => cache.invalidateQueries({ queryKey: ['inbox', account] }),
      100,
    );
  };
  const scheduleRef = useRef(schedule);
  useEffect(() => {
    if (!window.EventSource) return;
    const stream = new EventSource(backendUri + path + '/stream', {
      withCredentials: true,
    });
    let watchdog = setTimeout(() => setConnected(false), 1200);
    function alive() {
      clearTimeout(watchdog);
      setConnected(true);
      watchdog = setTimeout(() => setConnected(false), 50000);
    }
    const refresh = scheduleRef.current;
    stream.addEventListener('changed', refresh);
    stream.addEventListener('connected', () => {
      alive();
      // Close the gap between reading the initial cursor and subscribing.
      if (latest.current !== undefined) refresh();
    });
    stream.addEventListener('ping', alive);
    stream.onerror = () => setConnected(false);
    return () => {
      clearTimeout(refreshTimer.current);
      clearTimeout(watchdog);
      stream.close();
    };
  }, [path]);

  useEffect(() => {
    if (!head) return;
    const previous = latest.current;
    latest.current = Math.max(previous ?? 0, head.changes[0]?.id ?? 0);
    if (previous === undefined) return;
    const affected = new Set();
    const updates = new Map();
    for (const item of head.changes) {
      if (item.id <= previous) break;
      if (item.kind === 'ANNOUNCEMENT' || item.kind === 'COMPLETED') continue;
      const keys = ['details'];
      if (['LESSON_NEW', 'LESSON_UPDATED', 'VIDEO_READY'].includes(item.kind))
        keys.push(
          'learning',
          'discover',
          'teaching',
          'filtered',
          'related',
          'cards',
          'suggest',
        );
      if (item.kind === 'ADDED')
        keys.push('learning', 'discover', 'enrolledIds');
      if (
        ['STUDENT_COMPLETED', 'ENROLLMENT', 'VIDEO_READY'].includes(item.kind)
      )
        keys.push('teaching-summary', 'roster','insights');
      for (const key of keys)
        affected.add(key === 'details' ? 'details/' + item.courseId : key);
      if (!updates.has(item.courseId) || item.kind === 'ADDED')
        updates.set(item.courseId, item);
    }
    if (affected.size)
      cache.invalidateQueries({
        predicate: ({ queryKey: [key, id] }) =>
          affected.has(key === 'details' ? 'details/' + id : key),
      });
    for (const detail of updates.values())
      window.dispatchEvent(
        new CustomEvent('learnspare:course-update', { detail }),
      );
  }, [head, cache]);

  const change = useMutation({
    mutationFn: ({ id, remove }) =>
      remove
        ? client.delete(path + '/' + id)
        : client.put(path + (id ? '/' + id : '') + '/read'),
    onSuccess: schedule,
    onError: () =>
      toast.error('Could not update notifications. Please try again.'),
  });

  function follow(item, close) {
    if (!item.seen) change.mutate({ id: item.id });
    close();
    cache.invalidateQueries({ queryKey: ['details', String(item.courseId)] });
    if (item.videoId)
      navigate('/stream/' + item.courseId, {
        state: { lesson: String(item.videoId), selectedAt: Date.now() },
      });
    else navigate('/courses/' + item.courseId);
  }

  return (
    <>
      <PopoverButton
        aria-label={'Notifications' + (count ? ', ' + count + ' unread' : '')}
        className="relative rounded-full p-2 text-text-secondary hover:text-brand-400 hover:bg-surface-hover"
      >
        <Bell size={22} />
        <span className="sr-only" aria-live="polite">
          {count} unread notifications
        </span>
        {count > 0 && (
          <span
            aria-hidden="true"
            className="absolute -top-0.5 -right-1 min-w-5 rounded-full px-1 text-[11px] font-bold leading-5 bg-brand-400 text-text-inverse ring-2 ring-surface"
          >
            {count > 99 ? '99+' : count}
          </span>
        )}
      </PopoverButton>
      <PopoverPanel
        aria-label="Notifications"
        role="region"
        className="fixed inset-x-3 top-[68px] sm:absolute sm:top-full sm:left-auto sm:right-0 sm:mt-3 sm:w-[400px] z-50 panel shadow-2xl overflow-hidden text-sm"
      >
        {({ close }) => (
          <>
            <div className="flex items-center px-4 pt-4 pb-3 gap-2">
              <h2 className="grow font-semibold text-lg">Notifications</h2>
              <button
                className="inline-flex items-center gap-1 text-brand-400 text-xs disabled:text-text-muted"
                disabled={!count || change.isPending}
                onClick={() => change.mutate({})}
              >
                <CheckCheck size={16} />
                Mark all as read
              </button>
              <button
                aria-label="Close notifications"
                className="p-1 text-text-muted hover:text-text-primary"
                onClick={() => close()}
              >
                <X size={18} />
              </button>
            </div>
            <div className="flex gap-5 px-4 border-b border-border">
              {['All', 'Unread'].map((label, i) => (
                <button
                  key={label}
                  aria-pressed={unreadOnly === !!i}
                  className="pb-2 px-1 text-text-muted font-semibold border-b-2 border-transparent aria-pressed:text-brand-400 aria-pressed:border-brand-400"
                  onClick={() => setFilter(!!i)}
                >
                  {label}
                  {i && count ? ' (' + count + ')' : ''}
                </button>
              ))}
            </div>
            <div
              className="overflow-y-auto max-h-[min(58dvh,460px)] overscroll-contain"
              key={String(unreadOnly)}
            >
              {inbox.isError && (
                <div
                  role="alert"
                  className="p-4 text-center text-text-secondary"
                >
                  Couldn’t refresh notifications.{' '}
                  <button className="text-brand-400">Retry</button>
                </div>
              )}
              {inbox.isPending ? (
                <p role="status" className="p-8 text-center text-text-muted">
                  Loading notifications…
                </p>
              ) : !items.length && !inbox.isError ? (
                <div role="status" className="p-8 text-center text-text-muted">
                  <BellRing size={23} className="mb-3 mx-auto" />
                  {unreadOnly
                    ? 'You’re all caught up.'
                    : 'No notifications yet.'}
                </div>
              ) : null}
              <ul className="divide-y divide-border">
                {items.map((item) => {
                  const [label, Icon] = types[item.kind] ?? [
                    'Course update',
                    Bell,
                  ];
                  return (
                    <li
                      key={item.id}
                      className={
                        'flex items-start gap-1 px-3 hover:bg-surface-hover ' +
                        (!item.seen ? 'bg-brand-100/35' : '')
                      }
                    >
                      <button
                        className="flex gap-3 text-left flex-1 min-w-0 py-4 pl-1"
                        onClick={() => follow(item, close)}
                      >
                        <span
                          className={
                            'size-8 grid shrink-0 place-items-center rounded-full ' +
                            (item.kind === 'VIDEO_FAILED'
                              ? 'bg-red-400/10 text-red-300'
                              : 'bg-brand-100 text-brand-400')
                          }
                        >
                          <Icon size={16} />
                        </span>
                        <span className="min-w-0">
                          <span className="font-semibold flex items-center gap-2">
                            {label}
                            {!item.seen && (
                              <span className="size-2 rounded-full bg-brand-400">
                                <span className="sr-only">Unread</span>
                              </span>
                            )}
                          </span>
                          <span className="block text-text-secondary my-1 whitespace-pre-wrap [overflow-wrap:anywhere]">
                            {item.message}
                          </span>
                          <time
                            className="text-xs text-text-muted"
                            title={new Date(item.created).toLocaleString()}
                            dateTime={new Date(item.created).toISOString()}
                          >
                            {relativeTime(item.created)}
                          </time>
                        </span>
                      </button>
                      <div className="flex flex-col pt-2 text-text-muted">
                        {!item.seen && (
                          <button
                            disabled={change.isPending}
                            className="p-2 hover:text-brand-400"
                            aria-label={'Mark as read · ' + label}
                            title="Mark as read"
                            onClick={() => change.mutate({ id: item.id })}
                          >
                            <Check size={16} />
                          </button>
                        )}
                        <button
                          disabled={change.isPending}
                          className="p-2 hover:text-red-300"
                          aria-label={'Delete notification · ' + label}
                          title="Delete"
                          onClick={() =>
                            change.mutate({ id: item.id, remove: true })
                          }
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
              {inbox.hasNextPage && (
                <button
                  className="w-full py-3 text-brand-400"
                  disabled={inbox.isFetching}
                  onClick={() => inbox.fetchNextPage()}
                >
                  {inbox.isFetchingNextPage
                    ? 'Loading…'
                    : 'Show older notifications'}
                </button>
              )}
            </div>
          </>
        )}
      </PopoverPanel>
    </>
  );
}
