# Putting IICT Classroom online

There are two ways. **Free** (Render + TiDB Cloud) is described first. **Paid** (Railway, about $5 a month) is at the end; it is a little simpler and never sleeps.

Either way the whole app runs as **one service** (the API also serves the website) plus **one MySQL database**. The host builds it straight from your GitHub repository with the `Dockerfile`.

You need: the project on GitHub with `client/`, `server/`, `Dockerfile` and `render.yaml` at the **top** of the repository (not inside a subfolder).

---

# Free: Render (app) + TiDB Cloud (database)

What "free" means here:

- **Render's free web service sleeps after 15 minutes without visitors.** The first visit after that takes about a minute while it wakes up; after that it is normal speed.
- **Render's free disk is wiped** whenever the app restarts, sleeps or redeploys. The app is set up for this (`FILES_IN_DB=true`): uploaded files and routine PDFs are also kept in the database and come back by themselves.
- **TiDB Cloud Starter** is a free, MySQL-compatible database with a generous monthly allowance, far more than this app needs. (Aiven's free MySQL is being retired on 21 December 2026, so it is not used here.)

## 1. Create the free database (TiDB Cloud)

1. Go to **tidbcloud.com** and sign up (Google or GitHub sign-in works).
2. It offers to create a cluster: pick **Starter** (the free one), cloud **AWS**, region **Singapore** (ap-southeast-1), keep the name, click **Create**. The region matters: `render.yaml` puts the app in Singapore too, and the app and database must be in the same place or every page waits for the distance. Wait until it shows **Available**.
3. Click **Connect** (top right of the cluster page).
   - **Connection type:** Public. **Connect with:** General.
   - Click **Generate Password** and **copy it now** (it is shown only once).
   - Note the **Host**, **Port** (4000) and **Username** (looks like `2AbCdEf.root`).
4. That's all. You don't need to create a database: the app creates `iict_classroom` on its first start.

## 2. Create the app on Render

1. Go to **render.com** and sign up with **GitHub**.
2. Click **New** → **Blueprint**.
3. Connect your GitHub account if asked, then pick your repository and click **Connect**.
4. Render reads `render.yaml` and asks for the values it can't know. Fill in:
   - `DB_HOST`: the Host from TiDB (step 1.3)
   - `DB_USER`: the Username from TiDB
   - `DB_PASSWORD`: the password you generated
   - `ADMIN_PASSWORD`: the password the IICT office will sign in with (8+ characters)
5. Click **Apply** (or **Deploy Blueprint**). Render builds the app; the first build takes about 5–10 minutes.
6. When the service shows **Live**, click its name. The address is at the top (like `https://iict-classroom.onrender.com`). Open it.

Everything else (`JWT_SECRET`, TLS to the database, keeping files in the database, health check at `/api/health`) is already set by `render.yaml`.

## 3. First sign-in

1. With the demo on (the default in `render.yaml`), use the **Admin**, **Teacher** or **Student** button. Without it, sign in as `admin@iict.edu` with your `ADMIN_PASSWORD`: the database then has only the office account, the rooms and the 65 courses.
2. For real use, in the app:
   - **Semesters** → start the first semester (e.g. *Spring 2027*).
   - **Batches** → **Add batch** with each batch's student list (CSV or PDF).
   - **Teachers** → add the teachers; **Routine** → assign teachers, adjust and **Publish**.
   - Students activate their own accounts with their university email.

## Speed: same region, and the wake-up

- **The app and the database must be in the same region.** Every page asks the database a few dozen small questions; between Singapore and the USA each one takes about 0.2 seconds, which turns a 1-second page into 5–10 seconds.
  - Check: Render service → top of the page shows the **region**; TiDB cluster page shows its **region**. Both should say Singapore.
  - Render can't move a service to another region. If yours says Oregon (the default before this update): Render service → **Settings** → **Delete Web Service**, then **New** → **Blueprint** → your repo again (`render.yaml` now says Singapore). Fill in the same values. The database and all data stay as they are.
  - If your TiDB cluster isn't in Singapore: create a new free Starter cluster in **AWS Singapore**, copy its Host, Username and a new password into Render → **Environment**, and redeploy. With `DEMO_DATA=true` the demo loads into it by itself.
- **The first visit after 15 quiet minutes takes about a minute** (Render's free plan sleeps). The site now shows *"The server is waking up"* and retries by itself instead of showing errors. To avoid the wait, set up the free keep-awake monitor below; it does not make pages faster once awake, only removes the wake-up.

## Updating later

Push to the same GitHub branch. Render rebuilds and redeploys by itself. The database (and every uploaded file in it) is kept.

## Optional: keep it awake

If the one-minute wake-up bothers you during a demo, open the address a minute before. Or create a free monitor on **uptimerobot.com** (HTTP, every 10 minutes) for `https://<your-address>/api/health`; that keeps it awake, and Render's free hours are enough for one app running all month.

## If something goes wrong (Render)

- Service → **Logs**. The app prints a plain message for the usual problems:
  - *Set ADMIN_PASSWORD…*: fill it in under **Environment**, then **Manual Deploy** → **Deploy latest commit**.
  - *Check the database settings* or *Access denied*: `DB_HOST`, `DB_USER` or `DB_PASSWORD` is wrong. Copy them again from TiDB's **Connect** dialog (you can generate a new password there).
  - *The database was made by an older version*: you pointed it at an old database; see `UPDATE.md` of the matching update.
- `https://<your-address>/api/health` answers `{"ok":true}` when the app and the database are both up.
- **Repository has the project in a subfolder?** Render only finds `render.yaml` at the top. Either move the files up, or skip the Blueprint: **New** → **Web Service** → your repo → **Root Directory** = the subfolder, **Language** Docker, **Instance type** Free, and add the variables from `render.yaml` by hand under **Environment** (plus a `JWT_SECRET` of 24+ random characters).

---

# Paid: Railway (about $5 a month)

Simpler, never sleeps, and keeps files on a volume. A new account gets a short free trial.

### R1. Create the project from GitHub

1. Go to **railway.com** and sign in with **GitHub**.
2. Click **New Project** → **Deploy from GitHub repo**.
3. If asked, click **Configure GitHub App** and give Railway access to your repository, then pick it from the list.
4. If `client/` and `server/` are inside a subfolder of your repository (for example `iict-classroom-fullstack/`), open the service → **Settings** → **Root Directory** and type that folder's name.
5. Railway starts a first build. It will **fail or keep restarting** until steps 2 and 3 are done. That's expected.

### R2. Add the MySQL database

1. In the project (the canvas with your service on it), click **+ Create** (or **New**) → **Database** → **MySQL**.
2. Wait until the MySQL box turns green. You don't need to open it.

### R3. Set the app's variables

1. Click your **app service** (the one named after your repository) → **Variables** tab → **Raw Editor**.
2. Paste this, fill in the two blanks, and click **Update Variables**:

```
NODE_ENV=production
DATABASE_URL=${{MySQL.MYSQL_URL}}
JWT_SECRET=
ADMIN_EMAIL=admin@iict.edu
ADMIN_PASSWORD=
STUDENT_EMAIL_DOMAIN=student.iict.edu
```

- `JWT_SECRET`: any long random text, at least 24 characters (mash the keyboard, or use a password generator).
- `ADMIN_PASSWORD`: the password the IICT office will sign in with (8+ characters). You can change it later in the app.
- `${{MySQL.MYSQL_URL}}` links to the database from step 2. If your database box has another name than **MySQL**, use that name instead.

The full list of settings, with explanations, is in `server/.env.production.example`.

### R4. Keep uploaded files (volume)

Uploaded course files, assignment submissions and routine PDFs are saved on disk. Without a volume they disappear on every redeploy.

1. Right-click your **app service** on the canvas → **Attach Volume** (or open the command palette with Ctrl/⌘ + K and type *volume*).
2. Set **Mount path** to `/app/server/uploads` and confirm.

### R5. Get a web address

1. App service → **Settings** → **Networking** → **Generate Domain**.
2. If it asks for a port, leave the one it suggests (the app listens on the port Railway gives it).
3. Railway redeploys with all the settings. When the deployment shows **Active** (green), open the address.

### R6. First sign-in

1. Sign in with `ADMIN_EMAIL` and `ADMIN_PASSWORD` from step 3.
2. On the first start the database got its tables, the office account, the room list and the programme's 65 courses. There are **no demo accounts** and no students yet.
3. Then, in the app:
   - **Semesters** → start the first semester (e.g. *Spring 2027*).
   - **Batches** → **Add batch** with each batch's student list (CSV or PDF).
   - **Teachers** → add the teachers; **Routine** → assign teachers, adjust and **Publish**.
   - Students activate their own accounts with their university email.

### Updating later

Push to the same GitHub branch. Railway rebuilds and redeploys by itself; the database and the volume are kept.

### If something goes wrong

- App service → **Deployments** → the latest one → **View logs**. The app prints a plain message for the usual problems:
  - *Set JWT_SECRET…* or *Set ADMIN_PASSWORD…*: fill in that variable (step 3).
  - *Check the database settings*: `DATABASE_URL` is missing or the MySQL box has another name.
  - *The database was made by an older version*: you pointed it at an old database; see `UPDATE.md` of the matching update.
- `https://<your-address>/api/health` answers `{"ok":true}` when the app and the database are both up. Railway uses this as its health check.

---

## Demo data and the quick sign-in buttons

`render.yaml` has `DEMO_DATA=true`, so the free setup starts **with the demo**: the five batches, 95 students, teachers, marks and attendance, plus the **Admin / Teacher / Student** buttons on the sign-in page. With the demo on, the admin password is always `Admin@123` (your `ADMIN_PASSWORD` is not used), so anyone with the link can look around.

- **Already deployed without the demo?** Push this update. Render picks up `DEMO_DATA=true` from `render.yaml` and redeploys. If it doesn't, open the service → **Environment** → **Add Environment Variable** → `DEMO_DATA` = `true` → **Save, rebuild and deploy**. On start the app loads the demo **only if the database has no semesters, batches or students yet**, so real records are never wiped. The first start with the demo takes a minute or two; the site says *starting up* until it's ready.
- **Going live for real later:** set `DEMO_DATA` to `false` (in `render.yaml` or **Environment**), point it at a fresh database, and the app starts with only the office account and the course list. On Railway or elsewhere, add `DEMO_DATA=true` to the variables in the same way.

## Other hosts

The `Dockerfile` works on any host that runs containers (Fly.io, Koyeb, a VPS with Docker …). Give it a MySQL 8 or TiDB database through `DATABASE_URL` (or `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, plus `DB_SSL=true` for hosted databases), the variables in `server/.env.production.example`, and either a persistent disk at `/app/server/uploads` or `FILES_IN_DB=true`.
