# LearnSpare API

[Project overview](../README.md) · [Web client](../frontend/README.md)

The Spring Boot API owns enrollment, lesson access, assessment results and course feedback. It uses Spring Data JPA for the course and account models, JDBC for projections and reports, and Flyway to version the MySQL schema.

## Run locally

Install JDK 17 and MySQL 8.4. Create the database and local user using the [SQL in the project guide](../README.md#1-prepare-the-database-and-local-settings). Run these commands in Bash from this directory. The included Maven wrapper downloads Maven on first use.

```bash
cp -n .env.example .env
cp -n src/main/resources/application.properties.example src/main/resources/application.properties
openssl rand -hex 32
```

Edit `.env` using the generated value for `JWT_SECRET`. The file uses shell syntax, so keep the single quotes around values and only source settings you control.

| Setting | Local value |
| --- | --- |
| `SPRING_DATASOURCE_URL` | `jdbc:mysql://localhost:3306/learnspare` |
| `SPRING_DATASOURCE_USERNAME` and `SPRING_DATASOURCE_PASSWORD` | The MySQL account you created and its password |
| `JWT_SECRET` | A persistent random secret of at least 32 bytes. Changing it invalidates existing sessions. |
| `FRONTEND_URI` | `http://localhost:3000` with no trailing slash |
| `APP_ENVIRONMENT` and `PORT` | Use `local` for development. The API defaults to port 8080. |

Start the API in the same terminal. Repeat the export step each time you open a shell or change `.env`.

```bash
set -a
source ./.env
set +a
./mvnw spring-boot:run
```

In a second terminal, check the health endpoint and the first catalog page.

```bash
curl -fsS http://localhost:8080/actuator/health
curl -fsS http://localhost:8080/Public/browse
```

A new database returns an empty course list. Start the [web client](../frontend/README.md#run-locally) to register a teacher and create a course.

## Existing databases

Flyway creates the [initial schema](src/main/resources/db/migration/V1__phase_31.sql) and then applies the [academy migration](src/main/resources/db/migration/V2__academy.sql) on a fresh database. Hibernate schema generation defaults to `none`.

- **Already managed by Flyway** — Leave `BASELINE_EXISTING=false`. Check `flyway_schema_history` to see which versions have run. This review update uses the existing V2 table.
- **Older database without migration history** — Back it up and compare a restored copy with V1. Only for a confirmed V1 match, set `BASELINE_EXISTING=true` for the first migration on that copy. This marks V1 as applied and runs V2. Verify the result and return the setting to `false`. If V2 tables already exist or the schema differs, reconcile the differences first.

Keep an existing working configuration local. The two example files are for new installations. Never commit live credentials.

## External services

**Cloudinary** handles course thumbnails and lesson media. Set `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` and `CLOUDINARY_API_SECRET` together before testing uploads. The [delivery worker](src/main/java/com/jay2121js/learnspare/service/VideoDelivery.java) checks playback readiness on a schedule. An optional signed callback to `POST /webhook/cloudinary` can bring a check forward. Cloudinary needs a publicly reachable HTTPS address to call that endpoint. Local development can use the scheduled checks alone.

**Google sign-in** uses `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`. Put the same public client ID in the frontend setting `VITE_GOOGLE_CLIENT_ID`. Register both local redirects, [login](http://localhost:3000/login) and [signup](http://localhost:3000/signup), using the exact scheme, hostname, port and path. Password registration and login work with the sample provider placeholders.

## How the API enforces course rules

| Request | Behavior |
| --- | --- |
| `GET /Public/browse` | Filters published courses, returns up to 12 cards per page and includes rating summaries. |
| `GET /Public/reviews/{id}` | Returns the average, total, counts for one through five stars and up to ten latest reviews for a published course. |
| `GET /User/academy/{id}/review` | Returns the signed-in learner’s review, or HTTP 204 when they have yet to write one. |
| `PUT /User/academy/{id}/review` | Checks enrollment, excludes the course owner and replaces the learner’s review in one transaction. |
| `POST /User/academy/{id}/attempts` | Validates the submitted quiz revision and scores the answers on the server. |
| `POST /User/academy/{id}/certificate` | Requires a nonempty course, completion of every lesson and a passing score if there is a quiz. |
| `GET /Instructor/teaching/{id}/insights` | Checks course ownership before returning activity, completion, assessment and certificate counts. |

For example, an enrolled learner can submit this JSON to the review endpoint. The session cookie identifies the reviewer. The body accepts an integer from 1 to 5 and a nonblank comment of up to 800 characters.

```json
{
  "stars": 4,
  "feedback": "The booking example helped me understand transaction boundaries."
}
```

The [security configuration](src/main/java/com/jay2121js/learnspare/config/SpringSecurityConfig.java) checks route permissions. The [academy controller](src/main/java/com/jay2121js/learnspare/learning/AcademyController.java) checks access to the individual course. A learner’s public review contains their display name, score, comment and update time.

## Tests and diagnostics

```bash
./mvnw test
./mvnw -Dtest=CourseAccessTests test
```

The [access tests](src/test/java/com/jay2121js/learnspare/CourseAccessTests.java) use H2 in MySQL mode and MockMvc. They cover authentication, enrollment, review edits and certificate eligibility. The separate [MySQL migration test](src/test/java/com/jay2121js/learnspare/MySqlMigrationTest.java) runs when a compatible container runtime is available and skips otherwise.

For an HTTP 403 on a write, check the browser origin against `FRONTEND_URI`, then confirm the signed-in account has access to that course. Use the response’s `X-Request-Id` to correlate logged requests. To inspect OpenAPI locally, set `ENABLE_DOCS=true`, restart and open [Swagger UI](http://localhost:8080/swagger-ui/index.html).
