import { Link, useParams } from 'react-router-dom';
import { Award, BadgeCheck, Printer, Link2 } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'react-toastify';
import api from '../Services/httpClient';
export default function Verify() {
  const { code } = useParams();
  const { data, error, isPending, refetch } = useQuery({
    queryKey: ['certificate', code],
    queryFn: async ({ signal }) =>
      (
        await api.get('/Public/certificates/' + encodeURIComponent(code), {
          signal,
        })
      ).data,
    staleTime: 0,
  });
  if (isPending)
    return (
      <p role="status" className="wrap py-10">
        Verifying certificate…
      </p>
    );
  if (error)
    return (
      <section className="wrap py-10">
        <p role="alert" className="mb-4">
          {error.response?.status === 404
            ? 'Certificate not found. Check the complete link.'
            : 'Verification is temporarily unavailable.'}
        </p>
        <button className="chip" onClick={() => refetch()}>
          Retry verification
        </button>
      </section>
    );
  return (
    <div className="wrap py-10">
      <article className="credential max-w-3xl mx-auto panel p-4">
        <div className="border border-brand-400/40 rounded-lg p-6 sm:p-12">
          <div className="flex items-center justify-between gap-3 flex-wrap mb-10">
            <strong className="flex gap-2 text-lg items-center">
              <Award className="text-brand-400" />
              LearnSpare
            </strong>
            <span className="flex items-center gap-2 text-brand-400 text-sm">
              <BadgeCheck size={18} />
              Verified record
            </span>
          </div>
          <h1 className="text-xs uppercase font-bold tracking-[.18em] text-text-muted">
            Certificate of completion
          </h1>
          <p className="text-3xl mt-6 font-semibold break-words">
            {data.learner}
          </p>
          <p className="text-text-muted mt-4">completed the course</p>
          <h2 className="text-xl font-semibold mt-1 break-words">
            {data.course}
          </h2>
          <div className="flex gap-8 flex-wrap mt-8 border-t border-border pt-6">
            <p>
              <span className="text-text-muted text-sm block">Issued</span>
              {new Date(data.issued).toLocaleDateString('en-GB', {
                dateStyle: 'long',
                timeZone: 'UTC',
              })}
            </p>
            {data.score != null && (
              <p>
                <span className="text-text-muted text-sm block">
                  Assessment
                </span>
                {data.score}%
              </p>
            )}
          </div>
          <p className="mt-7 text-text-muted text-xs break-all">
            Verify at {window.location.origin}/verify/{data.code}
          </p>
        </div>
      </article>
      <div className="flex gap-3 mt-6 flex-wrap max-w-3xl mx-auto print:hidden">
        <button className="primary" onClick={() => window.print()}>
          <Printer size={16} />
          Print or save PDF
        </button>
        <button
          className="chip"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(window.location.href);
              toast.success('Verification link copied');
            } catch {
              toast.info('Copy the address from your browser.');
            }
          }}
        >
          <Link2 size={16} />
          Copy verification link
        </button>
        <Link className="chip" to="/my-learning">
          My learning
        </Link>
      </div>
    </div>
  );
}
