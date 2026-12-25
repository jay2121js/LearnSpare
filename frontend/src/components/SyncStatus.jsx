import { Cloud, CloudOff } from 'lucide-react';
import { useStudy } from '../lib/study';
export default function SyncStatus() {
  const [{ sync, canImport, rejected }, study] = useStudy();
  const paused = sync === 'paused';
  return (
    <div className="flex flex-wrap items-center gap-2 text-xs mb-4 text-text-muted">
      {paused ? <CloudOff size={15} /> : <Cloud size={15} />}
      <span>
        {
          {
            local: 'Saved in this browser',
            current: 'Synced with your account',
            saving: 'Saving changes…',
            loading: 'Checking for updates…',
            paused: 'Sync paused. Changes are queued on this browser.',
          }[sync]
        }
      </span>
      {paused && (
        <button className="underline text-brand-400" onClick={study.retry}>
          Retry sync
        </button>
      )}
      {canImport && (
        <button
          className="text-brand-400 underline"
          onClick={study.importLegacy}
        >
          Import Phase 1 bookmarks, progress and notes
        </button>
      )}
      {rejected && (
        <span role="alert">
          Some changes could not be saved. Check course availability and
          enrollment.
        </span>
      )}
    </div>
  );
}
