import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Award,
  BookOpenCheck,
  CheckCircle2,
  FileText,
  Trash2,
} from 'lucide-react';
import { toast } from 'react-toastify';
import api, { backendUri } from '../Services/httpClient';

function failed(e) {
  toast.error(
    e.response?.data?.message ||
      'Could not save. Check your connection and try again.',
  );
}
function blank() {
  return { prompt: '', options: ['', ''], correct: 0 };
}

function Builder({ data, save, busy }) {
  const [questions, set] = useState(() =>
    data.questions.length ? data.questions : [blank()],
  );
  const [mark, setMark] = useState(data.passMark);
  function edit(index, values) {
    set(questions.map((q, i) => (index === i ? { ...q, ...values } : q)));
  }
  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        if (
          data.revision &&
          !window.confirm(
            'Publish a new version? Students will need a new pass. Existing certificates remain verifiable.',
          )
        )
          return;
        save({ questions, revision: data.revision, passMark: Number(mark) });
      }}
    >
      <div className="flex items-center flex-wrap justify-between gap-3">
        <div>
          <h3 className="font-semibold text-base">Final assessment</h3>
          <p className="text-text-muted">
            {data.revision
              ? 'Published version ' + data.revision
              : 'Add a quiz to require a passing score for certification.'}
          </p>
        </div>
        <label>
          Pass mark (%){' '}
          <input
            className="field w-24 ml-1"
            type="number"
            min="1"
            max="100"
            required
            value={mark}
            onChange={(e) => setMark(e.target.value)}
          />
        </label>
      </div>
      {questions.map((q, i) => (
        <fieldset
          key={i}
          className="space-y-3 min-w-0 border-t border-border pt-4"
        >
          <legend className="pr-3 font-semibold">Question {i + 1}</legend>
          <input
            className="field w-full"
            aria-label={'Question ' + (i + 1)}
            placeholder="Write your question"
            required
            maxLength={400}
            value={q.prompt}
            onChange={(e) => edit(i, { prompt: e.target.value })}
          />
          <p className="text-xs text-text-muted">Select the correct answer.</p>
          {q.options.map((option, j) => (
            <div className="flex items-center gap-3" key={j}>
              <input
                className="size-4 accent-brand-400"
                type="radio"
                name={'correct' + i}
                checked={q.correct === j}
                aria-label={'Correct option ' + (j + 1)}
                onChange={() => edit(i, { correct: j })}
              />
              <input
                className="field grow min-w-0"
                required
                maxLength={180}
                value={option}
                aria-label={'Choice ' + (j + 1)}
                placeholder={'Choice ' + (j + 1)}
                onChange={(e) =>
                  edit(i, {
                    options: q.options.map((v, k) =>
                      k === j ? e.target.value : v,
                    ),
                  })
                }
              />
              {q.options.length > 2 && (
                <button
                  type="button"
                  aria-label="Remove choice"
                  onClick={() =>
                    edit(i, {
                      options: q.options.filter((_, k) => k !== j),
                      correct:
                        q.correct === j
                          ? 0
                          : q.correct > j
                            ? q.correct - 1
                            : q.correct,
                    })
                  }
                >
                  <Trash2 size={16} />
                </button>
              )}
            </div>
          ))}
          <div className="flex justify-between gap-4">
            {q.options.length < 5 && (
              <button
                type="button"
                className="text-brand-400"
                onClick={() => edit(i, { options: [...q.options, ''] })}
              >
                + Choice
              </button>
            )}
            {questions.length > 1 && (
              <button
                type="button"
                className="text-red-300"
                onClick={() => set(questions.filter((_, k) => k !== i))}
              >
                Remove question
              </button>
            )}
          </div>
        </fieldset>
      ))}
      <div className="flex flex-wrap justify-between gap-3">
        <button
          className="chip"
          type="button"
          disabled={questions.length >= 20}
          onClick={() => set([...questions, blank()])}
        >
          + Add question
        </button>
        <button className="primary" disabled={busy}>
          {busy ? 'Publishing…' : 'Publish quiz'}
        </button>
      </div>
    </form>
  );
}

function Assessment({ data, id, refresh }) {
  const [answers, set] = useState([]);
  const [result, setResult] = useState(null);
  const exam = useMutation({
    mutationFn: async () =>
      (
        await api.post('/User/academy/' + id + '/attempts', {
          answers,
          revision: data.revision,
        })
      ).data,
    onSuccess: (r) => {
      setResult(r);
      refresh();
    },
    onError: failed,
  });
  const claim = useMutation({
    mutationFn: async () =>
      (await api.post('/User/academy/' + id + '/certificate')).data,
    onSuccess: () => {
      toast.success('Certificate issued');
      refresh();
    },
    onError: failed,
  });
  const passed = !data.revision || (data.best ?? 0) >= data.passMark;
  const cert = data.certificate || claim.data;
  const eligible = data.total > 0 && data.completed === data.total && passed;
  return (
    <div className="space-y-5">
      <div className="flex gap-4 items-start flex-wrap">
        <Award className="text-brand-400" size={26} />
        <div className="grow">
          <h3 className="font-semibold text-base">Certificate of completion</h3>
          <p className="text-text-secondary">
            {data.completed} of {data.total} lessons complete
            {data.revision
              ? ' · Best score ' +
                (data.best === null ? 'pending' : data.best + '%') +
                ' · Pass at ' +
                data.passMark +
                '%'
              : ''}
          </p>
          {!cert && (
            <p className="text-text-muted mt-1">
              {eligible
                ? 'Anyone with your certificate link can verify your name, course and result.'
                : 'Complete all lessons' +
                  (data.revision ? ' and pass the assessment' : '') +
                  ' to earn your certificate.'}
            </p>
          )}
        </div>
        {cert ? (
          <Link className="primary" to={'/verify/' + cert.code}>
            View certificate
          </Link>
        ) : eligible ? (
          <button
            className="primary"
            disabled={claim.isPending}
            onClick={() => claim.mutate()}
          >
            Claim certificate
          </button>
        ) : (
          <button className="chip" onClick={refresh}>
            Refresh progress
          </button>
        )}
      </div>
      {data.revision > 0 && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            exam.mutate();
          }}
          className="space-y-5 border-t border-border pt-5"
        >
          <h3 className="font-semibold text-base">
            Final assessment · {data.questions.length}{' '}
            {data.questions.length === 1 ? 'question' : 'questions'}
          </h3>
          {data.questions.map((q, i) => (
            <fieldset key={i} disabled={!!result || exam.isPending}>
              <legend className="font-semibold mb-3 break-words">
                {i + 1}. {q.prompt}
              </legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {q.options.map((v, j) => (
                  <label
                    key={j}
                    className="cursor-pointer border border-border has-checked:border-brand-400 rounded-lg flex items-center gap-3 p-3"
                  >
                    <input
                      type="radio"
                      className="accent-brand-400"
                      name={'answer' + i}
                      checked={answers[i] === j}
                      onChange={() => {
                        const next = [...answers];
                        next[i] = j;
                        set(next);
                      }}
                      required
                    />
                    <span className="break-words min-w-0">{v}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          ))}
          {result ? (
            <div className="flex items-center gap-4 flex-wrap">
              <p role="status" className="font-semibold">
                {result.passed ? 'Passed' : 'Try again'} · {result.score}% ·{' '}
                {result.correct}/{result.total} correct
              </p>
              <button
                className="chip"
                type="button"
                onClick={() => {
                  setResult(null);
                  set([]);
                }}
              >
                Retake quiz
              </button>
            </div>
          ) : (
            <button className="primary" disabled={exam.isPending}>
              {exam.isPending ? 'Grading…' : 'Submit answers'}
            </button>
          )}
        </form>
      )}
    </div>
  );
}

function Files({ data, id, teacher, videos, refresh }) {
  const [video, set] = useState('');
  const op = useMutation({
    mutationFn: ({ form, vid }) =>
      form
        ? api.put(
            '/Instructor/academy/' + id + '/files/' + vid,
            new FormData(form),
          )
        : api.delete('/Instructor/academy/' + id + '/files/' + vid),
    onSuccess: (_, arg) => {
      arg.form?.reset();
      set('');
      refresh();
      toast.success('Resources updated');
    },
    onError: failed,
  });
  return (
    <div className="space-y-4">
      {teacher && videos.length > 0 && (
        <form
          className="flex flex-wrap items-center gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (
              data.resources.some((x) => String(x.videoId) === video) &&
              !window.confirm('Replace the existing PDF for this lesson?')
            )
              return;
            op.mutate({ form: e.currentTarget, vid: video });
          }}
        >
          <select
            aria-label="Resource lesson"
            required
            className="field max-w-full"
            value={video}
            onChange={(e) => set(e.target.value)}
          >
            <option value="">Choose lesson</option>
            {videos.map((v) => (
              <option value={v.id} key={v.id}>
                {v.title}
              </option>
            ))}
          </select>
          <input
            className="field min-w-0 grow"
            name="label"
            aria-label="Resource title"
            required
            maxLength={160}
            placeholder="Resource title"
          />
          <label className="text-text-secondary">
            PDF · up to 5 MB{' '}
            <input
              className="max-w-full file:text-brand-400 file:mr-2"
              name="file"
              type="file"
              accept="application/pdf"
              required
            />
          </label>
          <button className="primary" disabled={op.isPending}>
            Attach PDF
          </button>
        </form>
      )}
      {!data.resources.length && (
        <p className="text-text-muted">No lesson resources yet.</p>
      )}
      {data.resources.map((r) => (
        <div
          key={r.videoId}
          className="flex justify-between items-center border-t border-border pt-3 gap-3"
        >
          <a
            className="text-brand-400 flex gap-2 items-center break-all"
            href={backendUri + '/User/academy/' + id + '/files/' + r.videoId}
            download
          >
            <FileText size={17} />
            {r.label}
          </a>
          <span className="text-text-muted">
            {videos.find((v) => v.id === r.videoId)?.title}
          </span>
          {teacher && (
            <button
              disabled={op.isPending}
              aria-label={'Remove ' + r.label}
              onClick={() => {
                if (window.confirm('Remove this lesson PDF?'))
                  op.mutate({ vid: r.videoId });
              }}
            >
              <Trash2 size={16} />
            </button>
          )}
        </div>
      ))}
    </div>
  );
}

export default function Academy({ course, teacher, enrolled, refreshCourse }) {
  const id = course.courseId;
  const cache = useQueryClient();
  const [tab, choose] = useState('');
  const member = teacher || enrolled;
  const base = '/Instructor/academy/' + id;
  const query = useQuery({
    queryKey: ['academy', String(id)],
    queryFn: async () => (await api.get('/User/academy/' + id)).data,
    enabled: member && ['quiz', 'files'].includes(tab),
    staleTime: 0,
  });
  const refresh = () => query.refetch();
  const publish = useMutation({
    mutationFn: (exam) => api.put(base + '/exam', exam),
    onSuccess: () => {
      refresh();
      toast.success('Quiz published');
    },
    onError: failed,
  });
  const visibility = useMutation({
    mutationFn: (state) =>
      api.put(base + '/publication', null, { params: { state } }),
    onSuccess: async () => {
      await refreshCourse();
      cache.invalidateQueries({ queryKey: ['discover'] });
      toast.success('Visibility saved');
    },
    onError: failed,
  });
  if (!member) return null;
  function toggle(value) {
    choose(tab === value ? '' : value);
  }
  return (
    <section className="panel p-4 sm:p-5 text-sm" aria-label="Course tools">
      <div className="flex flex-wrap gap-3 items-center">
        {teacher && (
          <label className="mr-auto flex items-center gap-3">
            <CheckCircle2 className="text-brand-400" size={18} />
            Visibility
            <select
              className="field"
              value={course.publication}
              disabled={visibility.isPending}
              onChange={(e) => visibility.mutate(e.target.value)}
            >
              <option value="DRAFT">Draft</option>
              <option value="PUBLISHED">Published</option>
              <option value="ARCHIVED">Archived</option>
            </select>
          </label>
        )}
        {member && (
          <>
            <button
              className="chip"
              aria-expanded={tab === 'quiz'}
              onClick={() => toggle('quiz')}
            >
              <BookOpenCheck size={16} />
              {teacher ? 'Quiz editor' : 'Assessment & certificate'}
            </button>
            <button
              className="chip"
              aria-expanded={tab === 'files'}
              onClick={() => toggle('files')}
            >
              <FileText size={16} />
              Resources
            </button>
          </>
        )}
      </div>
      {tab && (
        <div className="border-t border-border pt-5 mt-4">
          {query.isPending ? (
            <p role="status">Loading course tools…</p>
          ) : query.error ? (
            <button className="chip" onClick={refresh}>
              Retry course tools
            </button>
          ) : tab === 'files' ? (
            <Files
              {...{ teacher, id, refresh }}
              videos={course.videos}
              data={query.data}
            />
          ) : teacher ? (
            <Builder
              key={query.data.revision}
              data={query.data}
              busy={publish.isPending}
              save={publish.mutate}
            />
          ) : (
            <Assessment
              key={query.data.revision}
              data={query.data}
              {...{ id, refresh }}
            />
          )}
        </div>
      )}
    </section>
  );
}
