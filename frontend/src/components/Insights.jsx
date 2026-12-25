import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { ChartNoAxesColumn, RefreshCw } from 'lucide-react';
import api from '../Services/httpClient';
import { useState } from 'react';
export default function Insights({ id }) {
  const [open, setOpen] = useState(false);
  const { data, isPending, error, refetch, isFetching } = useQuery({
    queryKey: ['insights', id],
    queryFn: async ({ signal }) =>
      (await api.get('/Instructor/teaching/' + id + '/insights', { signal }))
        .data,
    enabled: open,
    staleTime: 15000,
  });
  return (
    <section className="border-t border-border py-4">
      <div className="flex justify-between gap-2 flex-wrap">
        <button
          className="inline-flex items-center text-brand-400 gap-2 font-semibold"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          <ChartNoAxesColumn size={18} />
          Learning analytics
        </button>
        <Link
          className="text-text-secondary hover:text-brand-400"
          to={'/courses/' + id}
        >
          Manage course & quiz →
        </Link>
      </div>
      {open &&
        (isPending ? (
          <p className="pt-4" role="status">
            Calculating activity…
          </p>
        ) : error ? (
          <button className="chip mt-4" onClick={() => refetch()}>
            Retry analytics
          </button>
        ) : (
          <div className="mt-4">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {[
                ['Active in 7 days', data.activity.active],
                ['Inactive over 7 days', data.activity.inactive],
                ['Yet to start', data.activity.unstarted],
                ['Certificates issued', data.certificates],
              ].map(([label, n]) => (
                <div className="rounded-lg p-4 bg-surface" key={label}>
                  <strong className="text-xl">{n}</strong>
                  <p className="text-text-muted mt-1">{label}</p>
                </div>
              ))}
            </div>
            <div className="flex justify-between items-center mt-5 mb-2">
              <h3 className="font-semibold">Lesson progress</h3>
              <button
                disabled={isFetching}
                aria-label="Refresh analytics"
                onClick={() => refetch()}
              >
                <RefreshCw size={16} />
              </button>
            </div>
            {data.lessons.length === 0 ? (
              <p>Add lessons to measure progress.</p>
            ) : (
              <div className="max-h-80 overflow-auto space-y-4 py-3">
                {data.lessons.map((l) => (
                  <div key={l.id}>
                    <div className="flex justify-between gap-2 flex-wrap">
                      <span>{l.title}</span>
                      <span className="text-text-muted">
                        {l.started} started · {l.completed} completed ·{' '}
                        {l.started - l.completed} unfinished
                      </span>
                    </div>
                    <div
                      className="bg-surface-hover rounded-full overflow-hidden mt-2 h-2 flex"
                      aria-hidden="true"
                    >
                      <div
                        className="bg-brand-400"
                        style={{
                          width:
                            (100 * l.completed) /
                              (data.activity.enrolled || 1) +
                            '%',
                        }}
                      />
                      <div
                        className="bg-sky-400"
                        style={{
                          width:
                            (100 * (l.started - l.completed)) /
                              (data.activity.enrolled || 1) +
                            '%',
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
            <p className="text-xs text-text-muted">
              Green shows completed lessons. Blue shows unfinished lessons.
              Activity uses each enrolled student’s latest progress save.
            </p>
            <h3 className="font-semibold mt-5 mb-2">Current assessment</h3>
            {data.assessment.attempts ? (
              <p>
                {data.assessment.passed} of {data.assessment.participants}{' '}
                students passed · {data.assessment.attempts} attempts ·{' '}
                {Math.round(data.assessment.average)}% average across attempts
              </p>
            ) : (
              <p className="text-text-muted">No attempts yet.</p>
            )}
          </div>
        ))}
    </section>
  );
}
