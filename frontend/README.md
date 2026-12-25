# LearnSpare web

[Project overview](../README.md) · [Spring Boot API](../backend/README.md)

The React client supports two connected workflows. Teachers publish lessons and see where learners stop. Students browse courses, resume videos, take notes and share feedback. The dark interface uses Tailwind CSS, React Router and TanStack Query.

## Run locally

Start the [backend](../backend/README.md#run-locally) first. Use Node.js 22.12+ and npm. From this directory, run the following commands.

```bash
cp -n .env.example .env
npm ci
npm run dev
```

Open [LearnSpare](http://localhost:3000). Vite uses port 3000 and exits if it is already in use. The [development proxy](vite.config.js) forwards browser requests from `/api/` to the API and strips the prefix. For example, `/api/Public/browse` reaches `http://localhost:8080/Public/browse`.

| Variable | Local setting |
| --- | --- |
| `VITE_BACKEND_URI` | `http://localhost:8080` |
| `VITE_GOOGLE_REDIRECT_URI` | `http://localhost:3000` without a trailing slash |
| `VITE_GOOGLE_CLIENT_ID` | Leave empty for password sign-in or supply the public Google client ID configured on the API. |

Restart Vite after changing `.env`. The browser can read every `VITE_` variable. Keep database credentials, signing keys and provider secrets in the backend.

## Follow a learner through the code

| User action | Where it happens |
| --- | --- |
| Move between pages | [App.jsx](src/App.jsx) defines the routes. [Layout.jsx](src/components/Layout.jsx) keeps navigation mounted and gives each signed-in identity a separate query cache. |
| Refresh the page | [AuthProvider.jsx](src/components/AuthProvider.jsx) uses a local hint to decide when to check the session cookie with the API. |
| Compare courses | [CourseCard.jsx](src/components/CourseCard.jsx) renders the price, lesson metadata and available rating summary from the catalog response. |
| Open a course | [CourseDetail.jsx](src/Pages/CourseDetail.jsx) loads details and checks enrollment. [Academy.jsx](src/components/Academy.jsx) provides assessment and resource controls. |
| Resume a lesson | [VideoStreaming.jsx](src/Pages/VideoStreaming.jsx) selects a chapter. [Lesson.jsx](src/components/Lesson.jsx) handles playback and notes. [cloudStudy.js](src/lib/cloudStudy.js) sends changed items to the API. |
| Receive updates | [NotificationDropdown.jsx](src/Services/NotificationDropdown.jsx) listens for server-sent events and fetches inbox pages when the learner opens the bell. |

## Course reviews

Select the rating beside a course title or **Ratings & reviews** in the lesson player. The [review panel](src/components/CourseReviews.jsx) shows the average, distribution and most recent comments. Courses without feedback display an empty state.

An enrolled learner can choose **Rate this course**, select one to five stars with a pointer or arrow keys, and write up to 800 characters. The form starts without a selected rating. **Edit your review** restores the saved rating and text. A failed request keeps the draft open for retry.

After a save, the client refreshes the reviews and marks the relevant course lists as stale. Catalog cards receive their scores in the list response, so rendering twelve cards requires no extra review requests.

## Checks and builds

| Command | Purpose |
| --- | --- |
| `npm run lint` | Run ESLint. |
| `npm run build` | Build the production client in `dist/`. |
| `npm run preview` | Serve the built client locally. |
| `npm run analyze` | Build a bundle report in `reports/stats.html`. |

For a local preview, stop the dev server and run `npm run preview -- --port 3000 --strictPort` so the browser origin matches the backend setting. Preview uses the API address embedded at build time.

For deployment, set the public API address before building. Configure the API’s `FRONTEND_URI` to match the web origin. Configure the static host to return `index.html` for client routes so a direct visit to a course works after a reload. [vercel.json](vercel.json) includes the rewrite.

## Troubleshooting

- **Catalog fails to load** — Check [API health](http://localhost:8080/actuator/health) and [the Vite proxy](http://localhost:3000/api/Public/browse) while the dev server is running.
- **Sign-in disappears on refresh** — Use the same hostname throughout. Check the session request and the browser’s cookie settings.
- **Review controls are missing** — Open a published course with an enrolled learner account. Visitors and the course owner can read reviews. Deploy the matching API and web builds together.
