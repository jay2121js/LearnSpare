# LearnSpare

**A video course platform for independent instructors and their students.**

Students can pick up a lesson where they left off, revisit a timestamped note and see when a recording changes. Instructors can follow progress lesson by lesson, review quiz results and decide which topics need another explanation.

[Backend guide](backend/README.md) · [Frontend guide](frontend/README.md) · [Architecture](#architecture) · [Run locally](#run-locally)

![LearnSpare course discovery on desktop and the lesson player on mobile](docs/screenshots/learnspare-overview.png)

*Screenshots use sample courses, learner accounts and activity data.*

| Learning a lesson | Teaching a course |
| --- | --- |
| ![Lesson player with a Spring Boot lesson and curriculum progress](docs/screenshots/player.png) | ![Instructor dashboard showing enrollments, completions and lesson progress](docs/screenshots/instructor.png) |

<details>
<summary>Explore courses and track progress</summary>

### Discover a course

![Home screen with search and difficulty filters](docs/screenshots/home.png)

![Course catalog with category, level and duration filters](docs/screenshots/catalog.png)

### Preview the curriculum

![Booking API course overview, reviews and lessons](docs/screenshots/course.png)

### Return to a lesson

![Enrolled courses with completion bars and resume timestamps](docs/screenshots/learning.png)

![Notifications for new lessons and announcements](docs/screenshots/notifications.png)

</details>

<details>
<summary>Take an assessment and review a course</summary>

![Final assessment with pass requirements and multiple-choice answers](docs/screenshots/quiz.png)

<img src="docs/screenshots/reviews.png" alt="Course rating distribution, review form and learner comments" width="580">

</details>

<details>
<summary>View the mobile experience</summary>

| Home | Course details |
| --- | --- |
| <img src="docs/screenshots/mobile-home.png" alt="Mobile search and course discovery" width="290"> | <img src="docs/screenshots/mobile-course.png" alt="Course overview on a phone" width="290"> |

| Lesson player | Notifications |
| --- | --- |
| <img src="docs/screenshots/mobile-player.png" alt="Video lesson with chapter selection on a phone" width="290"> | <img src="docs/screenshots/mobile-notifications.png" alt="New lesson notifications on a phone" width="290"> |

</details>

## How instructors and learners use LearnSpare

| Stage | Instructor | Learner |
| --- | --- | --- |
| Publish | Prepare lessons, attach PDF resources and publish a draft. | Browse the catalog, compare reviews and enroll. |
| Teach | Replace a recording or announce an update. | Open the notification, resume playback and save timestamped notes. |
| Improve | Check lesson completion, quiz outcomes and written feedback. | Rate the course and update the review as the course evolves. |
| Assess | Set a pass mark and revise questions. | Complete the lessons, pass any required quiz and share a verifiable certificate. |

## Engineering decisions

I built the React client, Spring Boot API and MySQL data model. The following decisions cover video updates, offline saves and review accuracy.

- **Keep a lesson playable during updates.** The [delivery worker](backend/src/main/java/com/jay2121js/learnspare/service/VideoDelivery.java) checks a replacement before switching the active recording and notifying learners. The lesson keeps its ID, so notes stay attached. If the instructor cuts a section, saved timestamps may no longer match the original moment.
- **Keep queued work with its author.** The [study client](frontend/src/lib/cloudStudy.js) queues changes during a connection loss. The [API](backend/src/main/java/com/jay2121js/learnspare/learning/StudyController.java) checks the expected account before accepting a write, including after someone else signs in on a shared computer.
- **Give each learner one vote.** A [database key](backend/src/main/resources/db/migration/V2__academy.sql) ties each review to one course and one account. An edit changes the score without increasing the number of reviews. The breakdown covers every rating even when the page only shows the ten most recent comments.

## Architecture

The React application and Spring Boot API run as separate processes. MySQL stores course records and learning history. Cloudinary handles media storage and processing.

```mermaid
flowchart LR
    Web["React + Vite"] -->|REST| API["Spring Boot"]
    API -->|Live notifications| Web
    API -->|JPA and JDBC| DB[(MySQL)]
    API -->|Uploads and playback checks| Media["Cloudinary"]
    Media -.->|Optional webhook| API
```

The [catalog](backend/src/main/java/com/jay2121js/learnspare/controller/BrowseController.java) returns up to 12 courses per browse page. The same response includes each course’s average rating and review count, saving a separate request for every card. The distribution and latest comments load on the course page.

## Run locally

Use JDK 17, MySQL 8.4 and Node.js 22.12+ with npm. The Maven wrapper is included. Run the commands below in Bash from the repository root. The first run needs internet access to download dependencies.

**Already running LearnSpare?** Keep your local configuration and database. See [existing databases](backend/README.md#existing-databases) before connecting an older installation.

### 1. Prepare the database and local settings

For a fresh install, open a MySQL administrator session and run the following SQL. Replace the password placeholder with a unique local password.

```sql
CREATE DATABASE learnspare CHARACTER SET utf8mb4;
CREATE USER 'learnspare'@'localhost' IDENTIFIED BY 'replace-with-your-local-password';
GRANT ALL PRIVILEGES ON learnspare.* TO 'learnspare'@'localhost';
```

```bash
cp -n backend/.env.example backend/.env
cp -n backend/src/main/resources/application.properties.example backend/src/main/resources/application.properties
cp -n frontend/.env.example frontend/.env
openssl rand -hex 32
```

In `backend/.env`, set `SPRING_DATASOURCE_PASSWORD` to the password you chose and paste the random output into `JWT_SECRET`. Keep the quotes. The sample provider values let you start the API and use password sign-in. Configure [Cloudinary and Google](backend/README.md#external-services) to use uploads and Google sign-in.

### 2. Start the API in terminal one

```bash
cd backend
set -a
source ./.env
set +a
./mvnw spring-boot:run
```

Check [API health](http://localhost:8080/actuator/health). Flyway applies the schema migrations on startup.

### 3. Start the web app in terminal two

```bash
cd frontend
npm ci
npm run dev
```

Open [LearnSpare](http://localhost:3000). A fresh database starts with an empty catalog. After configuring media uploads, create an instructor account, publish a course and open a separate browser profile to enroll as a student.

## Run checks

From the repository root, run the backend tests and the frontend checks.

```bash
(cd backend && ./mvnw test)
(cd frontend && npm run lint && npm run build)
```

For a quick check across both apps, post a four-star review as an enrolled student. Reload the course, edit it to five stars and reopen the catalog. On a course with just that one reviewer, the score should change to 5.0 and the count should stay at one.

Built by [Jay Soni](https://github.com/jay2121js).
# LearnSpare
