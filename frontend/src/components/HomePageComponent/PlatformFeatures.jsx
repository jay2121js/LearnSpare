import React, { useMemo } from 'react';
import { Search, BookOpen, Video, Clock, Smartphone } from 'lucide-react';

const features = [
  { id: '1', title: 'Course Search', description: 'Find a course by subject and difficulty.', icon: Search },
  { id: '2', title: 'My Learning', description: 'Return to the courses you enrol in.', icon: BookOpen },
  { id: '3', title: 'Video Lessons', description: 'Pick a lesson from the chapter list.', icon: Video },
  { id: '4', title: 'Learn at Your Pace', description: 'Study on your schedule, at your speed.', icon: Clock },
  { id: '5', title: 'Mobile Friendly', description: 'Access courses on any device, anywhere.', icon: Smartphone },
];

const PlatformFeatures = () => {
  const memoizedFeatures = useMemo(() => features, []);

  return (
    <section className="bg-surface-muted text-text-primary py-16 border-y border-border" role="region" aria-labelledby="platform-features-heading">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <h2 id="platform-features-heading" className="text-3xl font-bold text-text-primary mb-12 text-center tracking-tight">
          Why Learn With Us
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
          {memoizedFeatures.map((feature) => {
            const Icon = feature.icon;
            return (
              <div
                key={feature.id}
                className="rounded-xl p-6 border border-border bg-surface hover:bg-surface-hover transition-colors"
                role="article"
                aria-label={`Feature: ${feature.title}`}
              >
                <div className="w-10 h-10 rounded-lg bg-brand-500/10 flex items-center justify-center text-brand-400 mb-4">
                  <Icon className="w-5 h-5" aria-hidden="true" />
                </div>
                <h3 className="text-lg font-semibold text-text-primary mb-2">{feature.title}</h3>
                <p className="text-sm text-text-muted leading-relaxed">{feature.description}</p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export default PlatformFeatures;
