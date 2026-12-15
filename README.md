# IICT Classroom

Classroom management for one institute, the Institute of Information & Communication Technology (Project 350).

- **Backend:** Node.js, Express, Sequelize (an ORM) and MySQL.
- **Frontend:** React, built with Vite.

## What's inside

```
iict-classroom/
├── server/                 REST API (Express + Sequelize + MySQL)
│   ├── src/
│   │   ├── config/         env-driven settings
│   │   ├── db/             Sequelize connection + sync script
│   │   ├── models/         22 models + associations (index.js)
│   │   ├── middleware/     JWT auth, role checks, zod validation, uploads, errors
│   │   ├── utils/          attendance scale, clash rules, levels, midterm methods,
│   │   │                   routine template + PDF, CSV/PDF student import, JWT
│   │   ├── modules/        one folder per feature: routes → controller → service (+ schemas)
│   │   │   ├── auth/  teachers/  students/  semesters/  catalog/  rooms/  courses/  enrollments/
│   │   │   ├── routine/  announcements/  assignments/  attendance/  grades/
│   │   │   └── shared/     access rules shared by modules
│   │   ├── seed/           demo data + seeder, admin bootstrap
│   │   ├── routes.js       mounts every module under /api
│   │   ├── app.js          Express app
│   │   └── server.js       starts the HTTP server
│   └── tests/              API tests (node:test + supertest) against a real MySQL test DB
└── client/                 React app (Vite)
    └── src/
        ├── api/            fetch client (JWT, uploads, downloads) + one function per endpoint
        ├── auth/           AuthContext, sign-in, student activation, change password
        ├── data/           DataContext: loads what the signed-in role may see, `act()` for changes
        ├── components/     UI kit + layout (sidebar, account menu)
        ├── features/       one folder per page (home, courses, routine, grades, admin/…)
        ├── lib/            constants and helpers (attendance rule, reports, CSV)
        └── theme/          design tokens
```

## Sign-in

**The IICT office (admin)**
- The account is created on first start from `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `server/.env`.

**Teachers**
- The admin opens the account under **Teachers → Open teacher account**. The server always generates the password; there is no option to type one.
- The password is shown once, so the admin can share it.
- At first sign-in the teacher has to replace it before anything else works. The API refuses every other request until they do.
- For a teacher who forgot their password, the admin uses **Generate new password** in the teacher's menu. The teacher then has to change it again.
- Suspending a teacher blocks sign-in at once, including sessions that are already open.

**Students**
- Students open their own account with **Activate your account**, using their university email (`<10-digit reg>@student.iict.edu`) and a password they choose.
- The registration number is read from the email. Students already in a batch list get their name from it.
- A student who isn't in any batch yet can still sign up (they're asked for a name) and send join requests.

**Sessions**
- Passwords are hashed with bcrypt.
- Sessions are JWTs, 7 days by default (`JWT_EXPIRES_IN`).

## How the institute is modelled

- **Levels.** A programme has 8 levels (1st to 8th semester). The 8th semester is the 18-credit Internship (SWE0613-4220) plus the Comprehensive Viva Voce (SWE0610-4160), and its card is locked.
- **Course list.** The office keeps a teacher-free list of courses per level (**Courses**: one compact card per level; open a card to see, add, edit or remove its courses and who teaches them this term). Adding a course to a level offers it right away to every running batch at that level. The list ships with the programme's 65 courses (`server/src/seed/catalog.js`), codes as the office gave them. A code may repeat with a different title (`SWE06**` Option and Option Lab).
- **Course types.** *Theory* gets 90-minute classes, *Lab* (every course with "Lab" in its title) gets 3-hour blocks in a lab room, *Project* (Project Work I–III, Thesis/Project, Viva Voce) is graded like any course but gets no weekly classes, and the *Internship* gets neither classes nor marks here.
- **Terms.** A *semester* in the sidebar is an academic term (Spring 2026, Fall 2026 …). In each term every batch has one level, and every batch gets one *offering* of each course at its level. Teachers are assigned per offering.
- **Batches.** **Batches** lists every batch, searchable by batch name. Adding a batch sets the next session (e.g. 2025-26), starts it at the 1st semester, imports its students from a CSV or PDF (any line with a 10-digit reg and a name; `samples/swe-2025-students.csv` is an example), creates its course offerings and adds its classes to the routine draft. Adding is two steps: **Review** shows the parsed student list (skipped lines and problems included) and the courses it will get, and nothing is saved until the office types the batch name. Students can also be added or imported later inside the batch; they can only be removed, not renamed or marked inactive.
- **Removing a batch** (batch page → **Remove batch**) is for one added by mistake. It is refused once the batch has earlier-term records, signed-up students, attendance, assignments, contents or marks; otherwise it shows what will be deleted and needs the exact batch name.
- **Automatic enrolment.** Every student in a batch is enrolled in the running term's courses of that batch, so a newly added or imported student sees their courses, grades, attendance and deadlines on first sign-in. Missing enrolments are backfilled when the server starts.
- **Rooms.** The office keeps a fixed list of classrooms and labs under **Routine → Rooms** and can add or remove rooms. A new database starts with Room 101–107, Room 201–203 and Lab 1–3. Every class takes its room from this list; removing a room keeps the classes already booked in it.
- **Semesters page.** One compact card per term (name, status, dates, batches, students, courses). Open a card for the per-batch details, results and the *Start next semester* action.
- **Starting a new term** is a two-step action on the running semester's page: a review of what happens to each batch (new level, graduation, courses it gets, results still open), then a confirmation where the office types the name of the semester that ends. The API refuses a start without that name. Until anything happens in the new term (routine published, joins, attendance, assignments, marks, notices, extra classes or a new batch), **Undo start** puts every batch back and reopens the previous term.
- Starting a new term moves every running batch up one level. A batch that finished the 8th semester is marked graduated and gets no new courses.

## Rules the API enforces

**Visibility**

| | Admin (IICT office) | Teacher | Student |
|---|---|---|---|
| Courses | every offering, all terms | their own offerings, all terms | joined courses, all terms |
| Routine | the generalized routine (all batches) | their own courses' classes, once published | their batch's classes plus other courses they joined, once published |
| Notices | the office's own notices (for everybody, teachers or students) | their own posts plus office notices for everybody or teachers | office notices for everybody or students plus their courses' posts |

**Routine**
- Starting a term (or adding a batch) generates a routine template automatically from the room list: Sunday to Thursday, 90-minute theory classes in the batch's home classroom, labs as one 3-hour block per 1.5 credits (at least one) in a lab, no classes for project work, thesis, viva and the internship, with no batch, teacher or room clashes (teachers' extra sessions are worked around).
- **Regenerate template** shuffles days, times and rooms, so each click gives a different clash-free layout. It asks for confirmation because it replaces manual edits.
- Classes can start and end at any time. The routine page and the PDF draw every class from its real start to its real end, so a 9:00–1:00 class spans four hours; overlapping classes are stacked.
- The office edits it per batch, assigns teachers per course under **Routine → Teacher assignment**, and can regenerate the draft.
- **Preview PDF** downloads the routine as it stands, before publishing. The PDF fits the week on one A4 landscape page where it can.
- **Publish routine** makes it visible to teachers and students, saves a PDF of the whole routine and posts it as an office notice (category *Routine*). Later edits mark it "changed since publish" until it is published again.
- A new or edited session is checked for room, teacher and batch clashes and refused with `409` unless saved with `force: true` ("Save anyway").

**Joining a course**
- A student's own batch courses come automatically. To take another batch's course (a retake), students search the running term's courses by title and press **Ask to join**. The request goes to the teacher of that course, who approves or declines it inside **My courses**. The office is not involved, and there is no roster or class code.

**Results**
- Marks are Midterm 1 and Midterm 2 (out of 20 each), evaluation (out of 10) and attendance.
- The teacher picks how the midterms count: best of two, average of two, or own weights (the best midterm gets the heavier weight, 50–100%).
- The report moves through draft → published to students → submitted to the office → approved, or it is returned to the teacher with a note.
- The office sees only the combined midterm mark: never Midterm 1 and 2, nor how they were combined, and never queries.
- Grades, attendance and assignments of earlier terms stay visible and editable. A report that was already sent or approved has to be reopened first, which puts it back to draft and logs it.

**Attendance**
- Below 50% means not eligible for the exam (mark 0).
- From 50%, each 5% step is one mark: 60% → 3 … 95%+ → 10.
- Marks and attendance lock once the report is sent, until it is reopened.

**Semesters**
- The next term can start while results are still pending. The old term moves to *grading* and archives itself when its last report is approved.
- Earlier term cards show, per batch: its level that term, students, courses and credits, teachers, results approved, average attendance, and whether it graduated after that term.

**Uploads**
- Course contents, notice attachments, assignment specs, submissions and routine PDFs are stored under `server/uploads/`, up to 20 MB each.
- Downloads check the same access rules.

## Run it locally

**You need:** Node.js 18 or later, and MySQL 8 (or MariaDB 10.6 or later).

### 1. Database

To use your own MySQL, run this once as root:

```bash
mysql -u root -p < server/db-init.sql
```

Or use Docker instead: `docker compose up -d` starts MySQL with the same databases and user.

### 2. API

```bash
cd server
cp .env.example .env        # then set JWT_SECRET (and DB_* if yours differ)
npm install
npm run db:seed             # creates the tables and loads the demo data
npm run dev                 # http://localhost:4000/api
```

- `npm run db:sync` creates or updates the tables without demo data.
- `npm run db:setup` prepares an empty database for real use: tables, the office account from `ADMIN_EMAIL` / `ADMIN_PASSWORD`, rooms and the course list, no demo accounts. The server also does this by itself on its first start.
- `npm run catalog:load` loads the programme's course list into an existing database without wiping it. It first shows what it would add, update and remove; `npm run catalog:load -- --apply` makes the changes (and updates the tables it needs). Removed courses keep any running offering that is already in use; regenerate the routine afterwards.
- `npm run db:sync -- --force` recreates them empty.

### 3. Web app

```bash
cd client
npm install
npm run dev                 # http://localhost:5173 (proxies /api to :4000)
```

### Demo accounts (after `db:seed`)

| Role | Email | Password |
|---|---|---|
| IICT office | admin@iict.edu | Admin@123 |
| Teacher | kamal.ahmed@iict.edu | Teacher@123 |
| Teacher | nadia.sultana@iict.edu | Teacher@123 |
| Teacher (must change password) | mahmudul.hasan@iict.edu | Teacher@123 |
| Student | 2022831001@student.iict.edu | Student@123 |
| Student | 2022831002@student.iict.edu, 2022831005@student.iict.edu | Student@123 |
| Student (SWE 2023, 3rd semester) | 2023831001@student.iict.edu | Student@123 |

The demo has five batches of 16–22 students each: SWE 2020 (graduated), 2021 (7th), 2022 (5th), 2023 (3rd) and 2024 (1st). Fall 2026 is the running term with a published routine; Spring 2026 is completed. Other students in the batch lists can try activation, for example `2022831003@student.iict.edu`.

## Tests

```bash
cd server
npm test
```

- The tests reseed the `iict_classroom_test` database. Set `DB_NAME_TEST` to use a different one.
- They cover sign-in and forced password change, generated teacher passwords, suspension, student activation, role visibility, the clash check, notices scoping, course search and teacher-approved join requests, automatic enrolment and its backfill, the programme course list and loading it into an existing database, batch review and removal, notice audiences, the course list per level, adding a batch from a CSV, routine generation, shuffled regeneration and publishing (PDF notice), the room list, free start and end times, teacher assignment, midterm methods, reopening past reports, file submissions, the attendance scale, the full results flow, starting a term with level advance and graduation, the typed confirmation and undoing a start, the routine template and the CSV/PDF parser.

## API overview

All routes are under `/api`. Everything except `auth/login`, `auth/activate` and `health` needs `Authorization: Bearer <token>`.

| Module | Routes |
|---|---|
| auth | `POST login`, `POST activate`, `POST change-password`, `GET me` |
| teachers (admin) | `GET /`, `POST /` (password always generated), `PATCH /:id`, `POST /:id/password` (new generated password), `DELETE /:id` |
| students (admin) | `GET /students?batchId=`, `POST /students`, `DELETE /students/:reg` (new students are enrolled in their batch's courses) |
| batches (admin) | `GET /batches`, `POST /batches/preview` (multipart: name, session, file; saves nothing), `POST /batches` (multipart: name, session, file, confirm = batch name), `GET /batches/:id/removal`, `DELETE /batches/:id` (body confirm = exact batch name), `POST /batches/:id/students/import` (multipart file) |
| semesters | `GET /`, admin `GET /start-next/preview`, `POST /start-next` (name, closing = name of the semester that ends), `POST /:id/undo-start` |
| catalog (admin) | `GET /`, `POST /`, `PATCH /:id`, `DELETE /:id` |
| rooms | `GET /` (admin, teacher), admin `POST /` (name, kind classroom\|lab), `DELETE /:id` |
| courses | `GET /`, `GET /search?q=` (student), `GET /:id`, admin `PUT /:id/teacher`, teacher `POST /:id/contents`, `POST /:id/contents/publish`, `PATCH /contents/:id`, `GET /contents/:id/file` |
| enrollments | `POST /requests` (student), `GET /requests`, `POST /requests/:id/decision` (course teacher) |
| routine | `GET /`, admin `GET /pdf` (draft PDF), `POST /generate` (shuffled; optional `seed`), `POST /publish`, `POST /check`, `POST /sessions`, `PUT/DELETE /sessions/:id`, `POST /sessions/:id/cancel`, `POST /sessions/:id/reinstate`, `PUT/DELETE /sessions/:id/hide` |
| announcements | `GET /`, `POST /` (multipart; office: audience all\|teachers\|students), `DELETE /:id`, `GET /:id/file` |
| assignments | `GET /`, `POST /` (multipart), `PATCH /:id`, `POST /:id/submission` (multipart), `PATCH /:id/submissions/:reg`, `GET /:id/file`, `GET /submissions/:id/file` |
| attendance | `GET /`, `POST /:courseId/dates`, `DELETE /:courseId/dates/:dateId`, `PUT /:courseId/marks` |
| grades | `GET /`, teacher `PUT /:courseId/marks`, `PUT /:courseId/method`, `POST /:courseId/reopen`, `POST /:courseId/publish\|draft\|send`, `POST /:courseId/queries/:reg/answer`; student `POST /:courseId/query`; admin `POST /:courseId/approve\|return` |

## Before going live

**To put it online, follow [DEPLOY.md](DEPLOY.md)**: free on Render + TiDB Cloud (`render.yaml`), or paid on Railway. Both build the `Dockerfile` into one service plus a MySQL-compatible database.

- Set a long random `JWT_SECRET`. The server refuses to start in production with the default.
- Change the admin password after first sign-in.
- The schema changed in this version (course list, batch levels, midterms, notice audience, project course type). On a database from an older version the API refuses to start and says so; run `npm run db:seed` (or `npm run db:sync -- --force`), which drops every old table first, foreign keys included.
- Replace `sequelize.sync` with migrations (for example `sequelize-cli`) once the schema settles.
- Add email verification (a one-time code to the university email) to student activation, so nobody can claim someone else's reg number.
