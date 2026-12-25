import { useNavigate, Link } from 'react-router-dom';
import { Search, ArrowRight } from 'lucide-react';
import ListCourses from '../Services/ListCourses';
import { courseCategories } from '../courseCategories';
export default function HomePage() {
  const navigate = useNavigate();
  return (
    <div className="wrap py-6 md:py-8">
      <section className="landscape panel">
        <div className="relative">
          <h1 className="text-[clamp(1.65rem,3vw,2.38rem)] leading-tight tracking-[-.04em] font-bold">
            What will you learn today?
          </h1>
          <p className="mt-2 mb-6 text-[#c6d6d6]">
            Explore video courses and learn at your own pace.
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              navigate(
                '/CoursePage?search=' +
                  encodeURIComponent(
                    e.currentTarget.elements.namedItem('search').value.trim(),
                  ),
              );
            }}
            role="search"
            className="flex items-center gap-3 p-1.5 pl-4 rounded-xl bg-[#0b161b] border border-white/20 max-w-[480px] focus-within:border-brand-400"
          >
            <Search size={19} className="text-text-muted" />
            <input
              name="search"
              type="search"
              required
              aria-label="Search courses"
              placeholder="Search courses"
              className="flex-1 min-w-0 text-base sm:text-sm focus-visible:ring-0 outline-none"
            />
            <button className="primary" aria-label="Search">
              <span className="hidden sm:block">Search</span>
              <ArrowRight size={17} />
            </button>
          </form>
        </div>
      </section>
      <ListCourses />
      <section className="my-10">
        <h2 className="section-title mb-5">Browse by topic</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {courseCategories.map((topic) => (
            <Link
              key={topic}
              className="panel p-4 flex justify-between items-center text-sm hover:border-brand-400"
              to={'/CoursePage?category=' + encodeURIComponent(topic)}
            >
              {topic}
              <ArrowRight size={16} />
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
