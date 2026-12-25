import { Bookmark } from 'lucide-react';
import { toast } from 'react-toastify';
import { useStudyValue } from '../lib/study';
import { useAuth } from './AuthContext';
export default function SaveCourse({ courseId, title, compact = false }) {
  const { isLoading } = useAuth();
  const id = String(courseId);
  const [active, store] = useStudyValue((s) => s.saved.includes(id));
  function toggle() {
    store.update((s) => ({
      saved: active ? s.saved.filter((i) => i !== id) : [id, ...s.saved],
    }));
    toast.success(
      active ? 'Removed from wishlist' : 'Saved to My learning · Wishlist',
      { toastId: 'save' + id },
    );
  }
  return (
    <button
      className={compact ? 'save-button' : 'chip'}
      aria-label={
        (active ? 'Remove from wishlist: ' : 'Save to wishlist: ') + title
      }
      aria-pressed={active}
      disabled={isLoading}
      onClick={toggle}
    >
      <Bookmark size={17} fill={active ? 'currentColor' : 'none'} />
      {!compact && (active ? 'Saved' : 'Save course')}
    </button>
  );
}
