import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Search, ChevronRight, ChevronLeft } from 'lucide-react';
import { courseCategories } from '../courseCategories';
import Grid from '../components/Grid';
import api from '../Services/courseService';
export default function CoursesPage() {
  const [params, setParams] = useSearchParams();
  const page = Math.max(0, parseInt(params.get('page'), 10) || 0);
  const search = params.get('search') || '';
  const category = params.get('category') || '';
  const difficulty = params.get('difficulty') || '';
  const length = params.get('length') || '';
  const cost = params.get('cost') || '';
  const sort = params.get('sort') || '';
  const advanced = !!(length || cost || sort);
  const filters = { page, category, difficulty, search, length, cost, sort };
  const { data, error, isLoading, refetch } = useQuery({
    queryKey: ['filtered', filters],
    queryFn: ({ signal }) => api.browse(filters, signal),
  });
  const start = Math.max(0, Math.min(page - 2, (data?.totalPages || 0) - 5));
  function change(name, value) {
    const next = new URLSearchParams(params);
    next.delete('page');
    if (value) next.set(name, value);
    else next.delete(name);
    setParams(next);
    if (name === 'page') window.scrollTo(0, 0);
  }
  return (
    <div className="wrap py-9">
      <h1 className="section-title mb-6">
        {search ? 'Results for “' + search + '”' : 'All courses'}
      </h1>
      <div className="flex flex-wrap gap-3 mb-6 text-sm">
        <form
          role="search"
          className="field flex items-center grow basis-64"
          onSubmit={(e) => {
            e.preventDefault();
            change(
              'search',
              e.currentTarget.elements.namedItem('search').value.trim(),
            );
          }}
        >
          <input
            type="search"
            key={search}
            name="search"
            defaultValue={search}
            className="min-w-0 grow"
            placeholder="Search courses"
            aria-label="Search courses"
          />
          <button aria-label="Search">
            <Search size={19} />
          </button>
        </form>
        {[
          ['category', category, 'All categories', courseCategories],
          [
            'difficulty',
            difficulty,
            'All levels',
            ['Beginner', 'Intermediate', 'Advanced'],
          ],
          ['cost', cost, 'All prices', ['Free', 'Paid']],
          [
            'length',
            length,
            'All durations',
            ['Under 1 hour', '1–3 hours', 'Over 3 hours'],
          ],
          ['sort', sort, 'Default order', ['Newest', 'Shortest', 'Title A–Z']],
        ].map(([name, value, label, options]) => (
          <select
            key={name}
            aria-label={'Filter by ' + name}
            value={value}
            onChange={(e) => change(name, e.target.value)}
            className="field grow sm:grow-0"
          >
            <option value="">{label}</option>
            {options.map((o) => (
              <option key={o}>{o}</option>
            ))}
          </select>
        ))}
        {(advanced || category || difficulty || search || page > 0) && (
          <button className="text-brand-400 p-2" onClick={() => setParams({})}>
            Reset
          </button>
        )}
      </div>
      <Grid
        courses={data?.content}
        loading={isLoading}
        error={error}
        retry={() => refetch()}
        count={12}
      >
        <button className="primary" onClick={() => setParams({})}>
          Clear filters
        </button>
      </Grid>
      {data?.totalPages > 1 && (
        <nav
          aria-label="Course pages"
          className="my-8 flex justify-center items-center gap-2 flex-wrap"
        >
          <button
            aria-label="Previous page"
            disabled={!page}
            onClick={() => change('page', page - 1)}
          >
            <ChevronLeft />
          </button>
          {Array.from(
            { length: Math.min(5, data.totalPages) },
            (_, i) => start + i,
          ).map((i) => (
            <button
              key={i}
              className="chip"
              aria-current={page === i ? 'page' : undefined}
              onClick={() => change('page', i)}
            >
              {i + 1}
            </button>
          ))}
          <button
            aria-label="Next page"
            disabled={page + 1 >= data.totalPages}
            onClick={() => change('page', page + 1)}
          >
            <ChevronRight />
          </button>
        </nav>
      )}
    </div>
  );
}
