import { motion as Motion, useInView } from 'framer-motion';
import { useState, useEffect, useRef } from 'react';
import { MagnifyingGlassIcon } from '@heroicons/react/24/outline';
import { useHero } from './HeroContext';

function Hero() {
  const { setHeroVisible } = useHero();
  const [searchQuery, setSearchQuery] = useState('');
  const heroRef = useRef(null);
  const isInView = useInView(heroRef, { margin: '-400px 0px -50% 0px' });

  useEffect(() => {
    setHeroVisible(isInView);
  }, [isInView, setHeroVisible]);

  const handleSearch = (e) => {
    e.preventDefault();
    const trimmedQuery = searchQuery.trim();
    if (trimmedQuery) {
      window.location.href = `/CoursePage?search=${encodeURIComponent(trimmedQuery)}`;
    }
  };

  const fadeInUp = {
    initial: { opacity: 0, y: 30 },
    animate: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.6, ease: 'easeOut', when: 'beforeChildren', staggerChildren: 0.15 },
    },
  };

  const itemFade = {
    initial: { opacity: 0, scale: 0.8 },
    animate: { opacity: 1, scale: 1, transition: { duration: 0.4, ease: 'easeOut' } },
  };

  const categories = [
    { name: 'Web Development', link: '/CoursePage?category=Web%20Development' },
    { name: 'Data & AI', link: '/CoursePage?category=Data%20%26%20AI' },
    { name: 'Mobile Development', link: '/CoursePage?category=Mobile%20Development' },
    { name: 'Design', link: '/CoursePage?category=Design' },
    { name: 'Cloud & DevOps', link: '/CoursePage?category=Cloud%20%26%20DevOps' },
    { name: 'Programming', link: '/CoursePage?category=Programming' },
    { name: 'Cybersecurity', link: '/CoursePage?category=Cybersecurity' },
    { name: 'Marketing', link: '/CoursePage?category=Marketing' },
  ];

  return (
    <section
      ref={heroRef}
      className="bg-surface text-text-primary min-h-fit flex items-center justify-center pt-24 pb-16 text-center px-4 sm:px-6 lg:px-8"
      aria-label="Hero Section for E-Learning Platform"
      role="banner"
    >
      <div className="relative max-w-7xl mx-auto w-full">
        <Motion.h2
          variants={fadeInUp}
          initial="initial"
          animate="animate"
          className="text-3xl sm:text-4xl md:text-5xl font-bold mb-4 tracking-tight text-center text-text-primary leading-tight"
        >
          Find your next course<br className="sm:hidden" />
          <span className="block text-brand-400 text-2xl sm:text-3xl md:text-4xl font-semibold">
            Learn one lesson at a time.
          </span>
        </Motion.h2>

        <Motion.p
          variants={fadeInUp}
          initial="initial"
          animate="animate"
          transition={{ duration: 0.6, delay: 0.2 }}
          className="text-base sm:text-lg mb-8 max-w-2xl mx-auto leading-relaxed text-text-secondary"
        >
          Search by topic or browse courses by category and difficulty.
        </Motion.p>
        <Motion.div
          variants={fadeInUp}
          initial="initial"
          animate="animate"
          transition={{ duration: 0.6, delay: 0.4 }}
          className="flex flex-col sm:flex-row justify-center gap-3 mb-10"
        >
          <a href="#courses" aria-label="Start learning now">
            <button className="inline-flex items-center justify-center rounded-lg px-5 py-2.5 text-sm font-medium text-white bg-brand-600 hover:bg-brand-700 focus-visible:ring-2 focus-visible:ring-brand-500 transition-colors shadow-sm">
              Start Learning
            </button>
          </a>
          <a href="/CoursePage" aria-label="Browse course categories">
            <button className="inline-flex items-center justify-center rounded-lg px-5 py-2.5 text-sm font-medium text-text-primary border border-border bg-surface-hover hover:bg-surface focus-visible:ring-2 focus-visible:ring-brand-500 transition-colors">
              Browse Categories
            </button>
          </a>
        </Motion.div>
        <Motion.form
          variants={fadeInUp}
          initial="initial"
          animate="animate"
          transition={{ duration: 0.6, delay: 0.6 }}
          onSubmit={handleSearch}
          className="mt-6 max-w-md w-full mx-auto"
          role="search"
        >
          <div className="flex w-full rounded-lg overflow-hidden border border-border bg-surface focus-within:ring-2 focus-within:ring-brand-500 transition-colors">
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search courses..."
              className="flex-1 px-4 py-3 text-text-primary bg-transparent outline-none placeholder:text-text-muted"
              aria-label="Search for courses"
              required
            />
            <button
              type="submit"
              className="flex items-center justify-center px-4 py-3 bg-surface-hover hover:bg-surface border-l border-border text-text-muted transition-colors"
              aria-label="Submit course search"
            >
              <MagnifyingGlassIcon className="w-5 sm:w-6 h-5 sm:h-6 text-text-muted" aria-hidden="true" />
            </button>
          </div>
        </Motion.form>
        <Motion.div
          variants={fadeInUp}
          initial="initial"
          animate="animate"
          className="mt-12 w-full"
        >
          <h3 className="text-lg font-semibold text-text-secondary mb-4">
            Explore Popular Categories
          </h3>
          <div className="flex flex-wrap justify-center gap-x-3 gap-y-2 max-w-xl mx-auto p-2">
            {categories.map((category) => (
              <Motion.a
                key={category.name}
                variants={itemFade}
                href={category.link}
                className="rounded-full border border-border bg-surface-muted px-4 py-2 text-sm font-medium text-text-secondary hover:bg-brand-50 hover:text-brand-600 hover:border-brand-500/30 transition-colors"
                aria-label={`Explore ${category.name} courses`}
                title={`Explore ${category.name} courses`}
              >
                {category.name}
              </Motion.a>
            ))}
          </div>
        </Motion.div>
      </div>
    </section>
  );
}

export default Hero;
