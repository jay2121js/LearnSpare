import { Dialog, DialogPanel, DialogTitle } from '@headlessui/react';
import { Search, X, ArrowUpRight } from 'lucide-react';
import { useEffect, useState, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import api from '../Services/courseService';

export default function QuickSearch() {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [choice, setChoice] = useState(-1);
  const input = useRef(null);
  const navigate = useNavigate();
  const [term, setTerm] = useState('');
  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(() => setTerm(text.trim()), 200);
    return () => clearTimeout(timer);
  }, [text, open]);
  const { data, error, isLoading, refetch } = useQuery({
    queryKey: ['suggest', term],
    queryFn: ({ signal }) =>
      api.browse({ suggest: true, search: term }, signal),
    enabled: open && term === text.trim(),
  });
  const results = term === text.trim() ? data?.content || [] : [];
  const close = () => {
    setOpen(false);
    setTerm('');
    setText('');
    setChoice(-1);
  };
  useEffect(() => {
    const key = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);
  const all =
    '/CoursePage' +
    (text.trim() ? '?search=' + encodeURIComponent(text.trim()) : '');
  return (
    <>
      <button
        className="flex items-center gap-2 text-text-secondary hover:text-brand-400 py-2"
        onClick={() => setOpen(true)}
        aria-label="Quick search"
        aria-keyshortcuts="Control+k Meta+k"
      >
        <Search size={19} />
        <kbd className="hidden xl:block border border-border px-1.5 rounded text-xs">
          ⌘ K
        </kbd>
      </button>
      <Dialog
        open={open}
        onClose={close}
        initialFocus={input}
        className="relative z-[60]"
      >
        <div className="fixed inset-0 bg-black/65 overflow-auto pt-[10vh] px-4 pb-8">
          <DialogPanel className="panel mx-auto max-w-xl p-3 shadow-lg">
            <DialogTitle className="sr-only">Search courses</DialogTitle>
            <form
              className="flex items-center gap-3 px-3 py-3 border-b border-border"
              onSubmit={(e) => {
                e.preventDefault();
                navigate(
                  results[choice]
                    ? '/courses/' + results[choice].courseId
                    : all,
                );
                close();
              }}
            >
              <Search size={20} />
              <input
                ref={input}
                aria-label="Find courses and topics"
                className="grow min-w-0"
                placeholder="Search courses and topics"
                value={text}
                onChange={(e) => {
                  setText(e.target.value);
                  setChoice(-1);
                }}
                onKeyDown={(e) => {
                  if (['ArrowDown', 'ArrowUp'].includes(e.key)) {
                    e.preventDefault();
                    setChoice(
                      Math.max(
                        -1,
                        Math.min(
                          results.length - 1,
                          choice + (e.key === 'ArrowDown' ? 1 : -1),
                        ),
                      ),
                    );
                  }
                }}
              />
              <button type="button" aria-label="Close search" onClick={close}>
                <X size={18} />
              </button>
            </form>
            <div className="text-sm mt-2">
              <span className="sr-only" role="status">
                {results[choice]?.title || results.length + ' suggestions'}
              </span>
              {isLoading || term !== text.trim() ? (
                <p role="status" className="p-3">
                  Loading courses…
                </p>
              ) : error ? (
                <button className="item" onClick={() => refetch()}>
                  Couldn’t load suggestions. Try again
                </button>
              ) : !results.length ? (
                <p role="status" className="p-3">
                  No matching courses
                </p>
              ) : (
                results.map((c, i) => (
                  <Link
                    className={
                      'item hover:bg-surface-hover ' +
                      (choice === i ? 'bg-brand-100' : '')
                    }
                    key={c.courseId}
                    to={'/courses/' + c.courseId}
                    onClick={close}
                  >
                    <span className="flex-1">{c.title || c.courseName}</span>
                    <span className="text-xs text-text-muted">
                      {c.category}
                    </span>
                  </Link>
                ))
              )}
              <Link className="item text-brand-400" to={all} onClick={close}>
                Browse all results <ArrowUpRight size={16} />
              </Link>
            </div>
          </DialogPanel>
        </div>
      </Dialog>
    </>
  );
}
