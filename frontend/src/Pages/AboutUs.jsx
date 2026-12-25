import { Link } from 'react-router-dom';

export default function AboutUsPage() {
  return (
    <section className="wrap py-12 text-gray-100">
      <div className="mx-auto max-w-3xl">
        <p className="text-sm font-semibold uppercase tracking-widest text-teal-400">
          About LearnSpare
        </p>
        <h1 className="mt-4 text-3xl font-bold">
          One place for a course and its video lessons
        </h1>
        <p className="mt-6 text-lg leading-relaxed text-gray-300">
          Instructors can add and update lessons in one place. Students return
          to the same course whenever a new video is ready.
        </p>
        <div className="my-10 grid gap-6 sm:grid-cols-2">
          <article className="panel p-6">
            <h2 className="mb-3 text-xl font-semibold">For students</h2>
            <p>
              Filter courses by topic and difficulty, enrol, then return to My
              Learning to watch lessons.
            </p>
          </article>
          <article className="panel p-6">
            <h2 className="mb-3 text-xl font-semibold">For instructors</h2>
            <p>
              Create a course, upload a thumbnail and add or replace individual
              video lessons.
            </p>
          </article>
        </div>
        <Link to="/CoursePage" className="primary">
          Browse courses
        </Link>
        <p className="mt-10 text-sm text-gray-400">
          A portfolio project by{' '}
          <a
            className="text-teal-400 underline"
            href="https://github.com/jay2121js"
          >
            Jay Soni
          </a>
        </p>
      </div>
    </section>
  );
}
