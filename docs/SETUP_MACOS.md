# Dictly Legal — macOS Setup Guide

> Beginner-friendly, step-by-step setup for **macOS 12 Monterey or later** (Apple Silicon **and** Intel) — from a blank Mac to a fully running Dictly Legal stack.
>
> **Time:** ~30–60 minutes the first time.  
> **Companion:** Windows users → see [`SETUP_WINDOWS.md`](./SETUP_WINDOWS.md).

---

## Table of Contents

1. [What You're Installing](#1-what-youre-installing)
2. [System Requirements](#2-system-requirements)
3. [Architecture at a Glance](#3-architecture-at-a-glance)
4. [Path A — Manual Install (Recommended)](#4-path-a--manual-install-recommended)
   - 4.1 [Install Homebrew](#41-install-homebrew)
   - 4.2 [Install Git](#42-install-git)
   - 4.3 [Install Python 3.11](#43-install-python-311)
   - 4.4 [Install Node.js 20 LTS](#44-install-nodejs-20-lts)
   - 4.5 [Install Yarn (Classic)](#45-install-yarn-classic)
   - 4.6 [Install MongoDB 7](#46-install-mongodb-7)
   - 4.7 [Clone the Repository](#47-clone-the-repository)
   - 4.8 [Configure `backend/.env`](#48-configure-backendenv)
   - 4.9 [Configure `frontend/.env`](#49-configure-frontendenv)
   - 4.10 [Install Backend Dependencies](#410-install-backend-dependencies)
   - 4.11 [Install Frontend Dependencies](#411-install-frontend-dependencies)
   - 4.12 [Run the Backend](#412-run-the-backend)
   - 4.13 [Run the Frontend](#413-run-the-frontend)
5. [Path B — Docker Desktop (One Command)](#5-path-b--docker-desktop-one-command)
6. [Verifying Your Setup](#6-verifying-your-setup)
7. [Default Login Credentials](#7-default-login-credentials)
8. [Troubleshooting (macOS)](#8-troubleshooting-macos)
9. [Uninstall / Clean Reset](#9-uninstall--clean-reset)
10. [Help & Links](#10-help--links)

---

## 1. What You're Installing

Dictly Legal is a full-stack web app. Running it locally means running **three programs** on your Mac:

| # | Program              | Purpose                                     | Default port |
|---|----------------------|---------------------------------------------|--------------|
| 1 | **MongoDB**          | Database (users, cases, files, audit logs)  | `27017`      |
| 2 | **FastAPI (Python)** | Backend REST API — routes prefixed `/api`   | `8001`       |
| 3 | **React (Node)**     | Web UI you open in the browser              | `3000`       |

> 💡 **Tip.** You don't need to be an expert in any of these — just follow every step in order.

---

## 2. System Requirements

| Item              | Minimum                                | Recommended |
|-------------------|----------------------------------------|-------------|
| OS                | macOS 12 Monterey                      | macOS 14 Sonoma+ |
| CPU               | Apple Silicon (M1/M2/M3/M4) or Intel   | Apple Silicon |
| RAM               | 8 GB                                   | 16 GB       |
| Free disk         | 6 GB                                   | 10 GB       |
| Rights            | User with `sudo`                       | —           |
| Internet          | Required                               | Broadband   |

All shell commands below run in **Terminal** (`⌘ + Space` → type "Terminal").

---

## 3. Architecture at a Glance

```
                 ┌────────────────────┐
   Your browser  │  http://localhost  │
   ────────────► │      :3000         │  React 19 + Tailwind + shadcn/ui
                 └─────────┬──────────┘
                           │ HTTP  (calls /api/*)
                           ▼
                 ┌────────────────────┐
                 │  http://localhost  │
                 │      :8001         │  FastAPI + Motor
                 └─────────┬──────────┘
                           │ MongoDB wire
                           ▼
                 ┌────────────────────┐
                 │  mongodb://…:27017 │  MongoDB 7
                 └────────────────────┘
```

- Backend routes are prefixed **`/api/…`** (e.g. `/api/auth/login`).
- Frontend reads the API URL from **`REACT_APP_BACKEND_URL`**.
- Backend reads MongoDB from **`MONGO_URL`** and the LLM key from **`EMERGENT_LLM_KEY`**.

---

## 4. Path A — Manual Install (Recommended)

Do steps **4.1 → 4.13 in order**. Don't skip.

> **Legend**
> - Commands go in **Terminal**.
> - Lines starting with `#` are comments — don't type them.
> - Expected output is shown in a block labelled *Expected*.

---

### 4.1 Install Homebrew

Homebrew is macOS's package manager — it installs everything else in one line.

```bash
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
```

You'll type your Mac password once. When it finishes, Homebrew prints **two `echo` lines** telling you how to add `brew` to your PATH. **Run both of them.** For example, on Apple Silicon:

```bash
echo 'eval "$(/opt/homebrew/bin/brew shellenv)"' >> ~/.zprofile
eval "$(/opt/homebrew/bin/brew shellenv)"
```

On Intel Macs the path is `/usr/local/bin/brew` instead.

Verify:

```bash
brew --version
```

**Expected:**
```
Homebrew 4.x.x
```

---

### 4.2 Install Git

```bash
brew install git
git --version
```

**Expected:**
```
git version 2.46.0
```

> 💡 macOS ships with an older `git`. Homebrew's version stays up-to-date.

---

### 4.3 Install Python 3.11

The backend needs **Python 3.11.x** (do **not** use 3.12 or 3.13 — some libs may not ship wheels yet).

```bash
brew install python@3.11
```

Homebrew installs it as `python3.11`. Verify:

```bash
python3.11 --version
python3.11 -m pip --version
```

**Expected:**
```
Python 3.11.9
pip 24.x from … (python 3.11)
```

> 💡 **Tip.** In all backend commands below, if `python` doesn't work, use `python3.11`. Or add an alias:
>
> ```bash
> echo 'alias python=python3.11' >> ~/.zshrc
> source ~/.zshrc
> ```

---

### 4.4 Install Node.js 20 LTS

The frontend needs **Node 20 LTS** (Node 22 LTS also works).

```bash
brew install node@20
brew link --overwrite node@20
```

Verify:

```bash
node --version
npm --version
```

**Expected:**
```
v20.17.0
10.8.2
```

---

### 4.5 Install Yarn (Classic)

The project uses **Yarn 1.x (Classic)**. **Do not use `npm install`** for the frontend — it produces a different lockfile and breaks the build.

```bash
npm install --global yarn
yarn --version
```

**Expected:**
```
1.22.22
```

---

### 4.6 Install MongoDB 7

Pick **one** option.

#### Option 1 (Easiest) — Homebrew service

```bash
brew tap mongodb/brew
brew install mongodb-community@7.0
brew services start mongodb-community@7.0
```

Verify:

```bash
brew services list | grep mongodb
```

**Expected:**
```
mongodb-community@7.0  started
```

Connection URL your backend will use: `mongodb://localhost:27017`

#### Option 2 — Docker (skip if you did Option 1)

If Docker Desktop is already installed:

```bash
docker run -d --name dictly-mongo -p 27017:27017 -v dictly_mongo_data:/data/db mongo:7
```

---

### 4.7 Clone the Repository

Pick a folder, e.g. `~/Projects/`.

```bash
mkdir -p ~/Projects
cd ~/Projects
git clone https://github.com/<your-org>/dictly-legal.git
cd dictly-legal
```

> 📝 Replace `<your-org>/dictly-legal` with the actual repo URL your team gave you (or use **Save to GitHub** inside Emergent to publish this workspace).

Expected structure:

```
dictly-legal/
├── backend/
├── frontend/
├── infra/
├── docs/
├── tests/
└── README.md
```

---

### 4.8 Configure `backend/.env`

Create `dictly-legal/backend/.env` (any text editor) with:

```dotenv
# --- Database ---
MONGO_URL=mongodb://localhost:27017
DB_NAME=dictly

# --- CORS ---
CORS_ORIGINS=http://localhost:3000

# --- LLM key (Claude Sonnet 4.5 via Emergent Universal Key) ---
# Get it from: Emergent profile → Universal Key → Copy
EMERGENT_LLM_KEY=paste-your-emergent-universal-key-here

# --- JWT ---
# Generate strong values with:
#   python3.11 -c "import secrets; print(secrets.token_urlsafe(64))"
JWT_SECRET=replace-with-a-long-random-string
JWT_REFRESH_SECRET=replace-with-a-different-long-random-string
JWT_ALG=HS256
ACCESS_TOKEN_TTL_MIN=60
REFRESH_TOKEN_TTL_DAYS=14

# --- Uploads ---
UPLOAD_DIR=./uploads
MAX_UPLOAD_MB=25
STORAGE_BACKEND=local

# --- Logging ---
LOG_LEVEL=INFO
APP_ENV=development
```

> ⚠️ Never commit real secrets. `.env` is already in `.gitignore`.  
> 💡 Generate secrets:
> ```bash
> python3.11 -c "import secrets; print(secrets.token_urlsafe(64))"
> ```
> Run twice; paste into `JWT_SECRET` and `JWT_REFRESH_SECRET`.

---

### 4.9 Configure `frontend/.env`

Create `dictly-legal/frontend/.env` with:

```dotenv
REACT_APP_BACKEND_URL=http://localhost:8001
WDS_SOCKET_PORT=0
ENABLE_HEALTH_CHECK=false
```

> ⚠️ In Create React App / CRACO, every browser-visible env var **must** start with `REACT_APP_`. After changing this file, **restart** `yarn start` — the value is baked in at start-up.

---

### 4.10 Install Backend Dependencies

Open a **new Terminal** tab:

```bash
cd ~/Projects/dictly-legal/backend

# 1. Create an isolated Python environment
python3.11 -m venv .venv

# 2. Activate it (prompt should now start with (.venv))
source .venv/bin/activate

# 3. Upgrade pip
python -m pip install --upgrade pip

# 4. Install project libraries
pip install -r requirements.txt

# 5. Install the Emergent LLM library (Claude via Emergent key)
pip install emergentintegrations --extra-index-url https://d33sy5i8bnduwe.cloudfront.net/simple/
```

**Expected (last line):**
```
Successfully installed fastapi-0.110.1 uvicorn-0.25.0 motor-3.3.1 … pypdf-6.14.2 …
```

> 💡 Every new Terminal tab needs the venv reactivated: `source .venv/bin/activate`.

---

### 4.11 Install Frontend Dependencies

Open **another** Terminal tab:

```bash
cd ~/Projects/dictly-legal/frontend
yarn install
```

First run downloads ~1 GB of Node modules → **3–10 minutes**.

**Expected (last line):**
```
Done in 187.42s.
```

> ⚠️ If you accidentally ran `npm install`, delete and redo:
> ```bash
> rm -rf node_modules package-lock.json
> yarn install
> ```

---

### 4.12 Run the Backend

In the **backend Terminal** (with `(.venv)` in the prompt):

```bash
cd ~/Projects/dictly-legal/backend
source .venv/bin/activate     # if not already active
uvicorn server:app --host 0.0.0.0 --port 8001 --reload
```

**Expected:**
```
INFO:     Will watch for changes in these directories: ['…/backend']
INFO:     Uvicorn running on http://0.0.0.0:8001 (Press CTRL+C to quit)
INFO:     Started reloader process
INFO:     Started server process
INFO:     Waiting for application startup.
INFO:     Application startup complete.
{"ts": "…", "level": "INFO", "logger": "server", "msg": "startup_begin", …}
{"ts": "…", "level": "INFO", "logger": "server", "msg": "startup_ready", …}
```

Between `startup_begin` and `startup_ready`, the app seeds:
- **5 subscription plans** (Free, Starter, Professional, Law Firm, Enterprise)
- **10 built-in AI skills** (grammar_fix, rephrase, legal_tone, summary, timeline, facts, client_summary, draft, similar_case, simplify)
- **3 demo users** — see [Section 7](#7-default-login-credentials).

Seeding is **idempotent** — safe to restart at any time; existing users/plans/skills are refreshed, not duplicated.

Check: open **http://localhost:8001/api/health**. You should see something like:

```json
{"status":"ok","time":"2026-07-23T11:48:38.648448+00:00"}
```

Leave this tab running.

---

### 4.13 Run the Frontend

In the **frontend Terminal**:

```bash
cd ~/Projects/dictly-legal/frontend
yarn start
```

**Expected:**
```
Compiled successfully!

You can now view frontend in the browser.

  Local:            http://localhost:3000
  On Your Network:  http://192.168.x.x:3000
```

Your default browser should open automatically. Otherwise go to **http://localhost:3000**.

🎉 **You're in.** You should see the Dictly Legal landing page.

---

## 5. Path B — Docker Desktop (One Command)

If you'd rather run everything in containers.

### 5.1 Install Docker Desktop

- **macOS:** https://www.docker.com/products/docker-desktop/ → **Docker Desktop for Mac** (pick **Apple Silicon** or **Intel** to match your Mac).

Start Docker Desktop, wait until the whale icon is steady.

Verify:

```bash
docker --version
docker compose version
```

**Expected:**
```
Docker version 27.x.x
Docker Compose version v2.29.x
```

### 5.2 Provide Secrets

Create `~/Projects/dictly-legal/.env` (next to `README.md`):

```dotenv
EMERGENT_LLM_KEY=paste-your-emergent-universal-key-here
JWT_SECRET=replace-with-a-long-random-string
JWT_REFRESH_SECRET=replace-with-another-long-random-string
REACT_APP_BACKEND_URL=http://localhost:8001
```

### 5.3 Boot Everything

```bash
cd ~/Projects/dictly-legal/infra/docker
docker compose up --build -d
```

One command:
- pulls MongoDB 7,
- builds backend + frontend images,
- exposes **3000** (UI) and **8001** (API) on your host.

Status:

```bash
docker compose ps
```

**Expected:**
```
NAME               STATUS         PORTS
dictly-mongo       Up (healthy)   0.0.0.0:27017->27017/tcp
dictly-backend     Up             0.0.0.0:8001->8001/tcp
dictly-frontend    Up             0.0.0.0:3000->80/tcp
```

Open **http://localhost:3000**.

Stop:

```bash
docker compose down          # keeps DB data
docker compose down -v       # also wipes the DB volume
```

---

## 6. Verifying Your Setup

| # | Check                | How                                                        | Pass criteria                        |
|---|----------------------|------------------------------------------------------------|--------------------------------------|
| 1 | MongoDB is up        | `brew services list \| grep mongodb` or `docker compose ps` | *started* / *Up*                     |
| 2 | Backend health       | Browse **http://localhost:8001/api/health**                | `{"status":"ok"}`                    |
| 3 | API docs             | Browse **http://localhost:8001/docs**                      | Swagger UI loads with `/api/…` routes|
| 4 | Frontend loads       | Browse **http://localhost:3000**                           | Landing page renders, no console errors |
| 5 | Login works          | Log in with default admin (§7)                             | You land on **Dashboard**            |
| 6 | AI skill works       | Open a workspace → run **Summarise**                       | Claude-generated answer appears      |

All 6 green ✅ → your local Dictly Legal is fully working.

---

## 7. Default Login Credentials

On startup the backend seeds **three demo accounts** (idempotent — passwords are refreshed on every restart):

| Role                 | Email                     | Password        |
|----------------------|---------------------------|-----------------|
| Admin                | `admin@dictly.legal`      | `Admin@12345`   |
| Lawyer (Advocate)    | `lawyer@dictly.legal`     | `Lawyer@12345`  |
| Legal Assistant      | `assistant@dictly.legal`  | `Assist@12345`  |

> ⚠️ Change these passwords **immediately** (Profile → Change Password) before deploying anywhere reachable from the internet.

If they don't work, they've been customised — check `backend/src/seed.py` or ask a teammate.

---

## 8. Troubleshooting (macOS)

Use `⌘F` to search for the exact error message.

<details>
<summary><b><code>command not found: brew</code></b></summary>

Homebrew wasn't added to your PATH. Run the two `echo` lines Homebrew printed at the end of install. If you missed them:

```bash
# Apple Silicon (M1/M2/M3/M4):
echo 'eval "$(/opt/homebrew/bin/brew shellenv)"' >> ~/.zprofile
eval "$(/opt/homebrew/bin/brew shellenv)"

# Intel Mac:
echo 'eval "$(/usr/local/bin/brew shellenv)"' >> ~/.zprofile
eval "$(/usr/local/bin/brew shellenv)"
```
</details>

<details>
<summary><b><code>python: command not found</code> (only <code>python3</code> works)</b></summary>

macOS doesn't create a `python` alias. Use `python3.11` everywhere, or add an alias:

```bash
echo 'alias python=python3.11' >> ~/.zshrc
source ~/.zshrc
```
</details>

<details>
<summary><b>Apple Silicon: <code>pip install</code> fails building wheels (lxml, cryptography, bcrypt)</b></summary>

Install Xcode command-line tools + supporting libs once:

```bash
xcode-select --install
brew install openssl libffi
```

Then retry `pip install -r requirements.txt`.
</details>

<details>
<summary><b>MongoDB port 27017 blocked / won't start</b></summary>

```bash
brew services restart mongodb-community@7.0
# If it still won't start:
tail -n 50 /opt/homebrew/var/log/mongodb/mongo.log   # Apple Silicon
# or
tail -n 50 /usr/local/var/log/mongodb/mongo.log      # Intel
```

Common cause: a previous MongoDB left `mongod.lock`. Remove it (path shown in the log) and retry.
</details>

<details>
<summary><b>Port 8001 or 3000 is already in use</b></summary>

```bash
lsof -i :8001
kill -9 <PID>
```

Relaunch the backend/frontend.
</details>

<details>
<summary><b><code>ModuleNotFoundError: No module named 'pypdf'</code> (or docx / rank_bm25 / motor)</b></summary>

Venv not active or `pip install -r requirements.txt` failed.

```bash
cd backend
source .venv/bin/activate
pip install -r requirements.txt
```
</details>

<details>
<summary><b><code>craco: not found</code> when starting the frontend</b></summary>

Frontend deps didn't install (or `npm` was used instead of `yarn`).

```bash
cd frontend
rm -rf node_modules package-lock.json
yarn install
yarn start
```
</details>

<details>
<summary><b>Frontend loads but every API call fails / CORS error</b></summary>

1. `REACT_APP_BACKEND_URL` in `frontend/.env` must exactly match where the backend is running — e.g. `http://localhost:8001`. **Restart** `yarn start` after editing.
2. `CORS_ORIGINS` in `backend/.env` must include your frontend URL — e.g. `http://localhost:3000`. Restart the backend.
</details>

<details>
<summary><b>Login returns <code>401 Unauthorized</code> even with the seeded admin</b></summary>

The DB was seeded before `JWT_SECRET` was set, or seed didn't run.

```bash
# backend/ with venv active:
python -c "from src.seed import run_all_seeds; import asyncio; asyncio.run(run_all_seeds())"
```
</details>

<details>
<summary><b>AI Skills return "LLM key missing" or 500 errors</b></summary>

`EMERGENT_LLM_KEY` missing/wrong. Grab a fresh key from **Emergent profile → Universal Key → Copy**. Paste into `backend/.env`, restart backend.
</details>

<details>
<summary><b>Upload fails with <code>413 Payload Too Large</code></b></summary>

File exceeds `MAX_UPLOAD_MB` (default 25). Increase in `backend/.env`, restart backend.
</details>

<details>
<summary><b>Docker Desktop is slow / uses too much RAM on Apple Silicon</b></summary>

Open Docker Desktop → **Settings → Resources → Advanced**. Set:
- CPUs: 4
- Memory: 6 GB
- Enable **Use Virtualization framework** and **VirtioFS** for faster file mounts.
</details>

---

## 9. Uninstall / Clean Reset

Wipe DB, `node_modules`, and venv to start fresh:

```bash
cd ~/Projects/dictly-legal
rm -rf backend/.venv backend/uploads frontend/node_modules
mongosh --eval "db.getSiblingDB('dictly').dropDatabase()"
```

Then restart from [§4.10](#410-install-backend-dependencies).

Docker path:

```bash
cd infra/docker
docker compose down -v
docker image prune -f
```

---

## 10. Help & Links

- Homebrew — https://brew.sh
- Python — https://www.python.org/downloads/
- Node.js LTS — https://nodejs.org/en/download
- Yarn Classic — https://classic.yarnpkg.com/en/docs
- MongoDB Community — https://www.mongodb.com/try/download/community
- Docker Desktop — https://www.docker.com/products/docker-desktop/
- FastAPI — https://fastapi.tiangolo.com
- React 19 — https://react.dev

Still stuck? Copy the full terminal output (backend + frontend), your `python3.11 --version`, `node --version`, `yarn --version`, and which path (A/B) you used. Post it in the team channel.

> ✅ **You made it.** Bookmark this file for your next Mac / teammate onboarding.
