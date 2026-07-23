# Dictly Legal — Windows Setup Guide

> Beginner-friendly, step-by-step setup for **Windows 10 (2004+) / Windows 11** — from a blank laptop to a fully running Dictly Legal stack.
>
> **Time:** ~30–60 minutes the first time.  
> **Companion:** macOS users → see [`SETUP_MACOS.md`](./SETUP_MACOS.md).

---

## Table of Contents

1. [What You're Installing](#1-what-youre-installing)
2. [System Requirements](#2-system-requirements)
3. [Architecture at a Glance](#3-architecture-at-a-glance)
4. [Path A — Manual Install (Recommended)](#4-path-a--manual-install-recommended)
   - 4.1 [Install Git](#41-install-git)
   - 4.2 [Install Python 3.11](#42-install-python-311)
   - 4.3 [Install Node.js 20 LTS](#43-install-nodejs-20-lts)
   - 4.4 [Install Yarn (Classic)](#44-install-yarn-classic)
   - 4.5 [Install MongoDB 7](#45-install-mongodb-7)
   - 4.6 [Clone the Repository](#46-clone-the-repository)
   - 4.7 [Configure `backend/.env`](#47-configure-backendenv)
   - 4.8 [Configure `frontend/.env`](#48-configure-frontendenv)
   - 4.9 [Install Backend Dependencies](#49-install-backend-dependencies)
   - 4.10 [Install Frontend Dependencies](#410-install-frontend-dependencies)
   - 4.11 [Run the Backend](#411-run-the-backend)
   - 4.12 [Run the Frontend](#412-run-the-frontend)
5. [Path B — Docker Desktop (One Command)](#5-path-b--docker-desktop-one-command)
6. [Verifying Your Setup](#6-verifying-your-setup)
7. [Default Login Credentials](#7-default-login-credentials)
8. [Troubleshooting (Windows)](#8-troubleshooting-windows)
9. [Uninstall / Clean Reset](#9-uninstall--clean-reset)
10. [Help & Links](#10-help--links)

---

## 1. What You're Installing

Dictly Legal is a full-stack web app. Running it locally means running **three programs** on your PC:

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
| OS                | Windows 10 (2004) / Windows 11, 64-bit | Windows 11  |
| CPU               | 2 cores                                | 4+ cores    |
| RAM               | 8 GB                                   | 16 GB       |
| Free disk         | 6 GB                                   | 10 GB       |
| Rights            | Local admin (for installers)           | —           |
| Internet          | Required                               | Broadband   |

All shell commands below use **PowerShell** (right-click Start → **Windows PowerShell**). *Windows Terminal* with a PowerShell 5.1 or 7+ profile also works.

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

Do steps **4.1 → 4.12 in order**. Don't skip.

> **Legend**
> - Commands go in **PowerShell**.
> - Lines starting with `#` are comments — don't type them.
> - Expected output is shown in a block labelled *Expected*.

---

### 4.1 Install Git

Git lets you download (clone) the source code.

1. Go to **https://git-scm.com/download/win** — the download starts automatically.
2. Double-click the `.exe`.
3. Accept all defaults. On the **"Adjusting your PATH environment"** screen, keep the middle option (*"Git from the command line…"*).
4. Finish.

Verify (open a **new** PowerShell window):

```powershell
git --version
```

**Expected:**
```
git version 2.46.0.windows.1     (any 2.4x or newer is fine)
```

---

### 4.2 Install Python 3.11

The backend needs **Python 3.11.x** (do **not** use 3.12 or 3.13 — some libraries may not ship wheels yet).

1. Go to **https://www.python.org/downloads/windows/**.
2. Under **Python 3.11.x**, click **Windows installer (64-bit)**.
3. Run the installer.
4. ⚠️ **CRITICAL:** On the very first screen, tick **"Add python.exe to PATH"** *before* clicking **Install Now**.
5. Wait for completion → **Close**.

Verify (in a **new** PowerShell window):

```powershell
python --version
pip --version
```

**Expected:**
```
Python 3.11.9
pip 24.x from … (python 3.11)
```

> ⚠️ **Warning.** If `python` opens the *Microsoft Store*, PATH wasn't set. Uninstall Python from **Add or Remove Programs** and reinstall with the checkbox ticked.

---

### 4.3 Install Node.js 20 LTS

The frontend needs **Node 20 LTS** (Node 22 LTS also works).

1. Go to **https://nodejs.org/en/download**.
2. Click **Windows Installer (.msi) — LTS**.
3. Run it. Accept defaults. Leave *"Automatically install the necessary tools"* **unchecked** (not needed).
4. Finish.

Verify (new PowerShell window):

```powershell
node --version
npm --version
```

**Expected:**
```
v20.17.0        (any v20.x)
10.8.2
```

---

### 4.4 Install Yarn (Classic)

The project uses **Yarn 1.x (Classic)**. **Do not use `npm install`** for the frontend — it produces a different lockfile and breaks the build.

```powershell
npm install --global yarn
yarn --version
```

**Expected:**
```
1.22.22
```

> ⚠️ **PowerShell may block scripts.** If `yarn` fails with *"running scripts is disabled on this system"*, open PowerShell **as Administrator** and run:
>
> ```powershell
> Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned
> ```
>
> Answer `Y`. Close and reopen PowerShell.

---

### 4.5 Install MongoDB 7

Pick **one** option.

#### Option 1 (Easiest) — MongoDB as a Windows Service

1. Go to **https://www.mongodb.com/try/download/community**.
2. Version = **7.0.x (current)**, Platform = **Windows x64**, Package = **msi** → **Download**.
3. Run the `.msi`.
4. Accept defaults. On **Service Configuration**, leave **"Install MongoDB as a Service"** ticked (auto-starts on boot).
5. On **Install MongoDB Compass**, leave ticked (nice GUI for the DB).
6. Finish.

Verify:

```powershell
Get-Service MongoDB
```

**Expected:**
```
Status   Name     DisplayName
------   ----     -----------
Running  MongoDB  MongoDB Server (MongoDB)
```

Connection URL your backend will use: `mongodb://localhost:27017`

#### Option 2 — Docker (skip if you did Option 1)

If Docker Desktop is already installed:

```powershell
docker run -d --name dictly-mongo -p 27017:27017 -v dictly_mongo_data:/data/db mongo:7
```

---

### 4.6 Clone the Repository

Pick a folder, e.g. `C:\Users\<you>\Projects\`.

```powershell
mkdir $HOME\Projects -Force
cd $HOME\Projects
git clone https://github.com/<your-org>/dictly-legal.git
cd dictly-legal
```

> 📝 Replace `<your-org>/dictly-legal` with the actual repo URL from your team (or use **Save to GitHub** inside Emergent to publish this workspace).

Expected structure:

```
dictly-legal\
├── backend\
├── frontend\
├── infra\
├── docs\
├── tests\
└── README.md
```

---

### 4.7 Configure `backend/.env`

Create `dictly-legal\backend\.env` (Notepad or VS Code) with:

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
#   python -c "import secrets; print(secrets.token_urlsafe(64))"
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
> ```powershell
> python -c "import secrets; print(secrets.token_urlsafe(64))"
> ```
> Run twice; paste into `JWT_SECRET` and `JWT_REFRESH_SECRET`.

---

### 4.8 Configure `frontend/.env`

Create `dictly-legal\frontend\.env` with:

```dotenv
REACT_APP_BACKEND_URL=http://localhost:8001
WDS_SOCKET_PORT=0
ENABLE_HEALTH_CHECK=false
```

> ⚠️ In Create React App / CRACO, every browser-visible env var **must** start with `REACT_APP_`. After changing this file, **restart** `yarn start` — the value is baked in at start-up.

---

### 4.9 Install Backend Dependencies

Open a **new PowerShell** window:

```powershell
cd $HOME\Projects\dictly-legal\backend

# 1. Create an isolated Python environment
python -m venv .venv

# 2. Activate it (prompt should now start with (.venv))
.\.venv\Scripts\Activate.ps1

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

> 💡 Every new PowerShell window needs the venv reactivated: `.\.venv\Scripts\Activate.ps1`.

---

### 4.10 Install Frontend Dependencies

Open **another** PowerShell (leave the backend one aside):

```powershell
cd $HOME\Projects\dictly-legal\frontend
yarn install
```

First run downloads ~1 GB of Node modules → **3–10 minutes**.

**Expected (last line):**
```
Done in 187.42s.
```

> ⚠️ If you accidentally ran `npm install`, delete `node_modules\` and `package-lock.json`, then re-run `yarn install`:
> ```powershell
> Remove-Item -Recurse -Force node_modules, package-lock.json
> yarn install
> ```

---

### 4.11 Run the Backend

In the **backend PowerShell** (with `(.venv)` in the prompt):

```powershell
cd $HOME\Projects\dictly-legal\backend
.\.venv\Scripts\Activate.ps1     # if not already active
uvicorn server:app --host 0.0.0.0 --port 8001 --reload
```

**Expected:**
```
INFO:     Will watch for changes in these directories: ['…\backend']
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

Check: open **http://localhost:8001/api/health** in your browser. You should see something like:

```json
{"status":"ok","time":"2026-07-23T11:48:38.648448+00:00"}
```

Leave this window running.

---

### 4.12 Run the Frontend

In the **frontend PowerShell**:

```powershell
cd $HOME\Projects\dictly-legal\frontend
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

- **Windows:** https://www.docker.com/products/docker-desktop/ → **Docker Desktop for Windows** (installer sets up WSL 2 for you).

Start Docker Desktop, wait for the whale icon to stop animating.

Verify:

```powershell
docker --version
docker compose version
```

**Expected:**
```
Docker version 27.x.x
Docker Compose version v2.29.x
```

### 5.2 Provide Secrets

Create `dictly-legal\.env` (next to `README.md`):

```dotenv
EMERGENT_LLM_KEY=paste-your-emergent-universal-key-here
JWT_SECRET=replace-with-a-long-random-string
JWT_REFRESH_SECRET=replace-with-another-long-random-string
REACT_APP_BACKEND_URL=http://localhost:8001
```

### 5.3 Boot Everything

```powershell
cd $HOME\Projects\dictly-legal\infra\docker
docker compose up --build -d
```

One command:
- pulls MongoDB 7,
- builds backend + frontend images,
- exposes **3000** (UI) and **8001** (API) on your host.

Status:

```powershell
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

```powershell
docker compose down          # keeps DB data
docker compose down -v       # also wipes the DB volume
```

---

## 6. Verifying Your Setup

| # | Check                | How                                                        | Pass criteria                        |
|---|----------------------|------------------------------------------------------------|--------------------------------------|
| 1 | MongoDB is up        | `Get-Service MongoDB` or `docker compose ps`               | *Running* / *Up*                     |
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

If they don't work, they've been customised — check `backend\src\seed.py` or ask a teammate.

---

## 8. Troubleshooting (Windows)

Use `Ctrl+F` to search for the exact error message.

<details>
<summary><b><code>python</code> is not recognised as a command</b></summary>

Python isn't on PATH.

- Reinstall Python and tick **"Add python.exe to PATH"** on the first screen, or
- Rerun the installer → **Modify → Advanced Options** → enable **Add Python to environment variables**.
</details>

<details>
<summary><b><code>running scripts is disabled on this system</code> when activating the venv or running <code>yarn</code></b></summary>

PowerShell blocks unsigned scripts by default.

```powershell
# PowerShell as Administrator:
Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned
```

Answer `Y`. Close PowerShell, reopen, retry.
</details>

<details>
<summary><b>MongoDB won't start / service missing</b></summary>

Open **Services** (`Win+R` → `services.msc`), find **MongoDB Server**, right-click → **Start**. If missing, rerun the MongoDB installer with **"Complete"** and **"Install MongoDB as a Service"** ticked.
</details>

<details>
<summary><b>Long-path errors during <code>yarn install</code></b></summary>

Enable Windows long-path support:

```powershell
# PowerShell as Administrator
New-ItemProperty -Path "HKLM:\SYSTEM\CurrentControlSet\Control\FileSystem" `
  -Name "LongPathsEnabled" -Value 1 -PropertyType DWORD -Force
```

Reboot, retry.
</details>

<details>
<summary><b>Port 8001 or 3000 is already in use</b></summary>

```powershell
netstat -ano | Select-String ":8001"
# note the PID in the last column, then:
Stop-Process -Id <PID> -Force
```

Relaunch the backend/frontend.
</details>

<details>
<summary><b><code>ModuleNotFoundError: No module named 'pypdf'</code> (or docx / rank_bm25 / motor)</b></summary>

Venv not active or `pip install -r requirements.txt` failed.

```powershell
cd backend
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```
</details>

<details>
<summary><b><code>craco: not found</code> when starting the frontend</b></summary>

Frontend deps didn't install (or `npm` was used instead of `yarn`).

```powershell
cd frontend
Remove-Item -Recurse -Force node_modules, package-lock.json
yarn install
yarn start
```
</details>

<details>
<summary><b>Frontend loads but every API call fails / CORS error</b></summary>

1. `REACT_APP_BACKEND_URL` in `frontend\.env` must exactly match where the backend is running — e.g. `http://localhost:8001`. **Restart** `yarn start` after editing.
2. `CORS_ORIGINS` in `backend\.env` must include your frontend URL — e.g. `http://localhost:3000`. Restart the backend.
</details>

<details>
<summary><b>Login returns <code>401 Unauthorized</code> even with the seeded admin</b></summary>

The DB was seeded before `JWT_SECRET` was set, or seed didn't run.

```powershell
# backend\ with venv active:
python -c "from src.seed import run_all_seeds; import asyncio; asyncio.run(run_all_seeds())"
```
</details>

<details>
<summary><b>AI Skills return "LLM key missing" or 500 errors</b></summary>

`EMERGENT_LLM_KEY` missing/wrong. Grab a fresh key from **Emergent profile → Universal Key → Copy**. Paste into `backend\.env`, restart backend.
</details>

<details>
<summary><b>Upload fails with <code>413 Payload Too Large</code></b></summary>

File exceeds `MAX_UPLOAD_MB` (default 25). Increase in `backend\.env`, restart backend.
</details>

<details>
<summary><b>Docker Desktop fails to start / WSL 2 errors</b></summary>

Open PowerShell as Administrator:

```powershell
wsl --install
wsl --update
wsl --set-default-version 2
```

Reboot, then relaunch Docker Desktop.
</details>

---

## 9. Uninstall / Clean Reset

Wipe DB, `node_modules`, and venv to start fresh:

```powershell
cd $HOME\Projects\dictly-legal
Remove-Item -Recurse -Force backend\.venv, backend\uploads, frontend\node_modules
mongosh --eval "db.getSiblingDB('dictly').dropDatabase()"
```

Then restart from [§4.9](#49-install-backend-dependencies).

Docker path:

```powershell
cd infra\docker
docker compose down -v
docker image prune -f
```

---

## 10. Help & Links

- Python — https://www.python.org/downloads/windows/
- Node.js LTS — https://nodejs.org/en/download
- Yarn Classic — https://classic.yarnpkg.com/en/docs
- MongoDB Community — https://www.mongodb.com/try/download/community
- Docker Desktop — https://www.docker.com/products/docker-desktop/
- FastAPI — https://fastapi.tiangolo.com
- React 19 — https://react.dev

Still stuck? Copy the full terminal output (backend + frontend), your `python --version`, `node --version`, `yarn --version`, and which path (A/B) you used. Post it in the team channel.

> ✅ **You made it.** Bookmark this file for your next laptop / teammate onboarding.
