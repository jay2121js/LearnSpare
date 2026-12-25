import { useQueryClient } from '@tanstack/react-query';
import { detailQuery, useStudyValue, timeLabel } from '../lib/study';
import SaveCourse from './SaveCourse';
import { Link } from 'react-router-dom';
import {
  Star,
  Clock,
  BookOpen,
  ArrowUpRight,
  ChartNoAxesColumn,
  CodeXml,
  Database,
  PenTool,
  Boxes,
  Terminal,
  Layers,
} from 'lucide-react';
import { useState, useRef, useEffect } from 'react';

const symbols = [CodeXml, Database, PenTool, Boxes, Terminal, Layers];
const palettes = [
  '#335278',
  '#604381',
  '#9c5035',
  '#21675f',
  '#7a394e',
  '#384787',
];
export function Cover({ image, courseId, title = '', className = '' }) {
  const [failed, setFailed] = useState(null);
  const n =
    Array.from(String(courseId ?? title)).reduce(
      (sum, char) => sum + char.charCodeAt(0),
      0,
    ) % 6;
  const Icon = symbols[n];
  return (
    <div
      aria-hidden="true"
      className={'cover ' + className}
      style={{ backgroundColor: palettes[n] }}
    >
      {image && failed !== image ? (
        <img
          loading="lazy"
          decoding="async"
          className="size-full object-cover"
          src={image}
          alt=""
          onError={() => setFailed(image)}
        />
      ) : (
        <>
          <svg
            viewBox="0 0 320 170"
            preserveAspectRatio="none"
            className="absolute inset-0 size-full"
          >
            {Array.from({ length: 27 }, (_, i) => (
              <ellipse
                key={i}
                cx="160"
                cy="85"
                rx={40 + i * 6}
                ry={31 + i * 2}
                transform={'rotate(' + (n * 30 + i * 4) + ' 160 85)'}
                fill="none"
                stroke="#fff"
                opacity=".2"
              />
            ))}
          </svg>
          <Icon size={43} strokeWidth={1.6} />
        </>
      )}
    </div>
  );
}
export default function CourseCard({
  courseId,
  title,
  image,
  lessons,
  duration,
  level,
  price,
  rating,
  ratingCount,
  isEnrolled,
  isOwned,
}) {
  const [stats] = useStudyValue((s) => s.progress[courseId]);
  const cache = useQueryClient();
  const timer = useRef();
  const cancel = () => clearTimeout(timer.current);
  useEffect(() => cancel, []);
  const warm = () => {
    cancel();
    if (!navigator.connection?.saveData && !isEnrolled)
      timer.current = setTimeout(
        () => cache.prefetchQuery(detailQuery(courseId)),
        180,
      );
  };
  const minutes = duration > 0 ? Math.max(1, Math.floor(duration / 60)) : 0;
  return (
    <article
      className="relative min-w-0"
      onMouseEnter={warm}
      onFocus={warm}
      onBlur={cancel}
      onMouseLeave={cancel}
    >
      <Link
        className="course panel group"
        to={(isEnrolled && !isOwned ? '/stream/' : '/courses/') + courseId}
      >
        <div className="relative">
          <Cover {...{ image, courseId, title }} />
          <span className="absolute left-3 top-3 inline-flex items-center gap-1 bg-[#10151bec] rounded-md px-2 py-1 text-xs font-medium">
            <ChartNoAxesColumn className="text-brand-400" size={14} />
            {level || 'All levels'}
          </span>
        </div>
        <div className="p-4">
          <h3 className="text-[17px] font-semibold leading-[1.35] h-[46px] line-clamp-2 tracking-tight group-hover:text-brand-400">
            {title}
          </h3>
          <div className="flex flex-wrap items-center gap-1.5 text-[13px] text-text-muted my-3 min-h-5">
            {ratingCount > 0 && (
              <span className="mr-1 inline-flex items-center gap-1">
                <Star
                  size={14}
                  className="text-amber-300"
                  fill="currentColor"
                  aria-hidden="true"
                />
                <strong className="text-amber-300">
                  {rating.toFixed(1)}
                  <span className="sr-only"> out of 5</span>
                </strong>
                <span>
                  ({ratingCount.toLocaleString()}
                  <span className="sr-only">
                    {ratingCount === 1 ? ' review' : ' reviews'}
                  </span>
                  )
                </span>
              </span>
            )}
            <span className="inline-flex items-center gap-1">
              <BookOpen size={15} />
              {lessons || 0} {lessons === 1 ? 'lesson' : 'lessons'}
            </span>
            {minutes > 0 && (
              <span className="inline-flex items-center gap-1">
                <Clock size={14} className="ml-2" />
                {minutes >= 60 ? Math.floor(minutes / 60) + 'h ' : ''}
                {minutes % 60}m
              </span>
            )}
          </div>
          {stats?.total > 0 && (
            <div className="mb-3">
              <div className="flex justify-between text-xs mb-1.5 text-text-secondary">
                <span>
                  {stats.done.length} of {stats.total} complete
                </span>
                {stats.positions[stats.last] > 0 && (
                  <span>
                    Resume at {timeLabel(stats.positions[stats.last])}
                  </span>
                )}
              </div>
              <progress
                className="study-progress"
                aria-label="Course progress"
                value={stats.done.length}
                max={stats.total}
              />
            </div>
          )}
          <div className="flex items-center justify-between pt-3 border-t border-border text-sm font-semibold">
            <span className="text-brand-400">
              {isOwned
                ? 'Teaching'
                : isEnrolled
                  ? 'Enrolled'
                  : price > 0
                    ? '₹' + Number(price).toLocaleString('en-IN')
                    : 'Free'}
            </span>
            <span className="flex items-center gap-1.5 text-[13px]">
              {isOwned ? 'Manage' : isEnrolled ? 'Continue' : 'View course'}
              <ArrowUpRight size={16} />
            </span>
          </div>
        </div>
      </Link>
      <SaveCourse compact {...{ courseId, title }} />
    </article>
  );
}
