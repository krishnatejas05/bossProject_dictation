# Dictly Legal — Local Setup Guide (Windows & macOS)

> **Read me first.** This guide walks you from a **blank laptop** to a **fully running Dictly Legal** stack on your own machine. It assumes **zero prior experience** with terminals, Node, Python, or MongoDB.
>
> Estimated time: **30–60 minutes** the first time.

---

## Table of Contents

1. [What You Are About to Install](#1-what-you-are-about-to-install)
2. [System Requirements](#2-system-requirements)
3. [Architecture at a Glance](#3-architecture-at-a-glance)
4. [Path A — Manual Install (Recommended for Development)](#4-path-a--manual-install-recommended-for-development)
   - 4.1 [Install Git](#41-install-git)
   - 4.2 [Install Python 3.11](#42-install-python-311)
   - 4.3 [Install Node.js 20 LTS](#43-install-nodejs-20-lts)
   - 4.4 [Install Yarn (Classic)](#44-install-yarn-classic)
   - 4.5 [Install MongoDB 7](#45-install-mongodb-7)
   - 4.6 [Clone the Repository](#46-clone-the-repository)
   - 4.7 [Configure Backend Environment Variables](#47-configure-backend-environment-variables)
   - 4.8 [Configure Frontend Environment Variables](#48-configure-frontend-environment-variables)
   - 4.9 [Install Backend Dependencies](#49-install-backend-dependencies)
   - 4.10 [Install Frontend Dependencies](#410-install-frontend-dependencies)
   - 4.11 [Run the Backend](#411-run-the-backend)
   - 4.12 [Run the Frontend](#412-run-the-frontend)
5. [Path B — One-Command Install with Docker](#5-path-b--one-command-install-with-docker)
6. [Verifying Your Setup](#6-verifying-your-setup)
7. [Default Login Credentials](#7-default-login-credentials)
8. [Troubleshooting](#8-troubleshooting)
9. [Uninstall / Clean Reset](#9-uninstall--clean-reset)
10. [Getting Help](#10-getting-help)

---

## 1. What You Are About to Install

Dictly Legal is a **full-stack web app**. Running it locally means running **three programs** on your laptop:

| # | Program        | What it does                                         | Default port |
|---|----------------|------------------------------------------------------|--------------|
| 1 | **MongoDB**    | The database that stores users, cases, files, etc.   | `27017`      |
| 2 | **FastAPI (Python)** | The backend API                                | `8001`       |
| 3 | **React (Node)** | The web UI you open in your browser                | `3000`       |

> **Tip.** You do **not** need to be an expert in any of these. Just follow every step in order.

---

## 2. System Requirements

| Item              | Minimum                                    | Recommended |
|-------------------|--------------------------------------------|-------------|
| CPU               | 2 cores                                    | 4+ cores    |
| RAM               | 8 GB                                       | 16 GB       |
| Free disk space   | 6 GB                                       | 10 GB       |
| OS — Windows      | Windows 10 (2004) or Windows 11, 64-bit    | Windows 11  |
| OS — macOS        | macOS 12 (Monterey)                        | macOS 14+   |
| Internet          | Required for downloads and Claude API calls | Broadband   |

Administrator (Windows) or a user with `sudo` (macOS) rights is required for installing tools.

---

## 3. Architecture at a Glance

```
                 ┌────────────────────┐
   Your browser  │  http://localhost  │
   ────────────► │      :3000         │  React 19 + Tailwind + shadcn/ui
                 └─────────┬──────────┘
                           │ HTTP (calls /api/*)
                           ▼
                 ┌────────────────────┐
                 │  http://localhost  │
                 │      :8001         │  FastAPI + Motor
                 └─────────┬──────────┘
                           │ MongoDB wire protocol
                           ▼
                 ┌────────────────────┐
                 │  mongodb://…:27017 │  MongoDB 7
                 └────────────────────┘
```

- Backend routes are all prefixed with **`/api/…`** (e.g. `/api/auth/login`).
- The frontend reads the API base URL from **`REACT_APP_BACKEND_URL`**.
- The backend reads MongoDB from **`MONGO_URL`** and its LLM key from **`EMERGENT_LLM_KEY`**.

---

## 4. Path A — Manual Install (Recommended for Development)

You'll do steps **4.1 → 4.12 in order**. Do not skip any.

> **Legend used below**
>
> - 🪟 **Windows** commands run in **PowerShell** (right-click Start → *Windows PowerShell*).
> - 🍎 **macOS** commands run in **Terminal** (`⌘ + Space` → type "Terminal").
> - Lines starting with `#` are **comments** — do not type them.
> - Expected output is shown in *italics* or as a code block labelled `Expected`.

---

### 4.1 Install Git

Git lets you download (clone) the source code.

#### 🪟 Windows

1. Open your browser → go to **https://git-scm.com/download/win**.
2. The download starts automatically. Double-click the `.exe` when finished.
3. Accept all defaults. On the "Adjusting your PATH environment" screen, keep the middle option ("Git from the command line…").
4. Finish the installer.

Verify:

```powershell
git --version
```

**Expected:**
```
git version 2.46.0.windows.1   (any 2.4x or newer is fine)
```

#### 🍎 macOS

The easiest way is via **Homebrew** (a package manager for macOS). First install Homebrew if you don't have it:

```bash
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
```

Follow the on-screen prompts (you'll type your Mac password once). When done, run the two `echo …` lines Homebrew prints so `brew` is on your PATH.

Verify Homebrew:

```bash
brew --version
```

Now install Git:

```bash
brew install git
git --version
```

**Expected:**
```
git version 2.46.0
```

> 💡 **Tip.** macOS ships with an older `git`. Homebrew's version is fine and always up-to-date.

---

### 4.2 Install Python 3.11

The backend requires **Python 3.11.x** (do not use 3.12 or 3.13 — some libraries may not have wheels yet).

#### 🪟 Windows

1. Go to **https://www.python.org/downloads/windows/**.
2. Under **Python 3.11.x**, click **Windows installer (64-bit)**.
3. Run the installer.
4. ⚠️ **IMPORTANT:** On the very first screen, tick **"Add python.exe to PATH"** *before* clicking Install Now.
5. Click **Install Now**. Wait for it to finish, then click **Close**.

Verify (open a **new** PowerShell window so PATH refreshes):

```powershell
python --version
pip --version
```

**Expected:**
```
Python 3.11.9
pip 24.x from … (python 3.11)
```

> ⚠️ **Warning.** If `python --version` shows something like *"Microsoft Store"* or is not found, PATH wasn't set. Uninstall Python from *Add or Remove Programs* and reinstall with the checkbox ticked.

#### 🍎 macOS

```bash
brew install python@3.11
```

Homebrew installs Python as `python3.11`. Verify:

```bash
python3.11 --version
python3.11 -m pip --version
```

**Expected:**
```
Python 3.11.9
pip 24.x from … (python 3.11)
```

> 💡 **Tip.** In all backend commands below, if `python` doesn't work on macOS, use `python3.11` instead.

---

### 4.3 Install Node.js 20 LTS

The frontend requires **Node.js 20 LTS** (any 20.x). Node 22 LTS also works.

#### 🪟 Windows

1. Go to **https://nodejs.org/en/download**.
2. Click **Windows Installer (.msi) — LTS**.
3. Run the installer. Accept defaults; leave **"Automatically install the necessary tools"** unchecked (not needed for this project).
4. Finish.

Verify (new PowerShell window):

```powershell
node --version
npm --version
```

**Expected:**
```
v20.17.0   (any v20.x)
10.8.2     (npm bundled with Node)
```

#### 🍎 macOS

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

### 4.4 Install Yarn (Classic)

The project uses **Yarn 1.x (Classic)** for the frontend. **Do not use `npm install`** — it will produce a different lockfile and break the build.

Both platforms:

```
npm install --global yarn
yarn --version
```

**Expected:**
```
1.22.22
```

> ⚠️ **Warning — Windows PowerShell script execution.** If you see *"running scripts is disabled on this system"* when you run `yarn`, run PowerShell **as Administrator** once and execute:
>
> ```powershell
> Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned
> ```
>
> Answer `Y` when prompted. Close and reopen PowerShell.

---

### 4.5 Install MongoDB 7

You have **two options**. Pick **one**.

#### Option 1 (Easiest) — MongoDB Community Server, running as a background service

##### 🪟 Windows

1. Go to **https://www.mongodb.com/try/download/community**.
2. Version = **7.0.x (current)**, Platform = **Windows x64**, Package = **msi**. Click **Download**.
3. Run the `.msi`.
4. Accept defaults. On the **Service Configuration** screen leave **"Install MongoDB as a Service"** ticked. That way it auto-starts.
5. On the **Install MongoDB Compass** screen, leave it ticked (Compass is a nice GUI to browse the DB).
6. Finish.

Verify:

```powershell
Get-Service MongoDB
```

**Expected:**
```
Status   Name               DisplayName
------   ----               -----------
Running  MongoDB            MongoDB Server (MongoDB)
```

To connect manually (optional):
```powershell
"mongodb://localhost:27017" # this is the URL your backend will use
```

##### 🍎 macOS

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

#### Option 2 — Run MongoDB in Docker (skip if you chose Option 1)

If you already have Docker Desktop installed, this is a one-liner:

```
docker run -d --name dictly-mongo -p 27017:27017 -v dictly_mongo_data:/data/db mongo:7
```

---

### 4.6 Clone the Repository

Pick a folder where you keep your projects. Example: `C:\Users\<you>\Projects\` on Windows or `~/Projects/` on macOS.

#### 🪟 Windows

```powershell
mkdir $HOME\Projects -Force
cd $HOME\Projects
git clone https://github.com/<your-org>/dictly-legal.git
cd dictly-legal
```

#### 🍎 macOS

```bash
mkdir -p ~/Projects
cd ~/Projects
git clone https://github.com/<your-org>/dictly-legal.git
cd dictly-legal
```

> 📝 **Note.** Replace `<your-org>/dictly-legal` with the actual repo URL your team gave you (or use *Save to GitHub* from inside Emergent to publish this workspace).

You should now see this folder structure:

```
dictly-legal/
├── backend/         # FastAPI Python code
├── frontend/        # React web app
├── infra/           # Docker, K8s, Jenkins
├── docs/            # Docs (including this file)
├── tests/
└── README.md
```

---

### 4.7 Configure Backend Environment Variables

The backend reads its config from **`backend/.env`**. This file is **not** committed to Git.

Create it with your text editor (Notepad, VS Code, TextEdit — anything).

**File path:** `dictly-legal/backend/.env`

Paste this **exact** content, then adjust as needed:

```dotenv
# --- Database ---
MONGO_URL=mongodb://localhost:27017
DB_NAME=dictly

# --- CORS ---
# Comma-separated origins allowed to call the API from the browser.
CORS_ORIGINS=http://localhost:3000

# --- LLM key (Claude Sonnet 4.5 via Emergent Universal Key) ---
# Get this from your Emergent profile → Universal Key → Copy.
EMERGENT_LLM_KEY=paste-your-emergent-universal-key-here

# --- JWT ---
# Use long random strings. Generate with:
#   python -c "import secrets; print(secrets.token_urlsafe(64))"
JWT_SECRET=replace-with-a-long-random-string
JWT_REFRESH_SECRET=replace-with-a-different-long-random-string
JWT_ALG=HS256
ACCESS_TOKEN_TTL_MIN=60
REFRESH_TOKEN_TTL_DAYS=14

# --- File uploads ---
UPLOAD_DIR=./uploads
MAX_UPLOAD_MB=25
STORAGE_BACKEND=local

# --- Logging ---
LOG_LEVEL=INFO
APP_ENV=development
```

> ⚠️ **Do not** commit real secrets to Git. Keep `.env` out of version control (it's already in `.gitignore`).
>
> 💡 **Tip — generating strong secrets.**
> - 🍎 macOS: `python3.11 -c "import secrets; print(secrets.token_urlsafe(64))"`
> - 🪟 Windows: `python -c "import secrets; print(secrets.token_urlsafe(64))"`
> Run it twice and paste the two outputs into `JWT_SECRET` and `JWT_REFRESH_SECRET`.

---

### 4.8 Configure Frontend Environment Variables

**File path:** `dictly-legal/frontend/.env`

Create it with this exact content:

```dotenv
REACT_APP_BACKEND_URL=http://localhost:8001
WDS_SOCKET_PORT=0
ENABLE_HEALTH_CHECK=false
```

> 📝 **Why `WDS_SOCKET_PORT=0`?** It tells the dev server not to force a hot-reload socket port; safe default on localhost.

> ⚠️ **Warning.** In React (Create React App / CRACO), **every** env var visible to the browser **must** start with `REACT_APP_`. Renaming it will break the app. Also, you **must restart** the dev server after editing this file — the value is baked in at start-up.

---

### 4.9 Install Backend Dependencies

Open a **new terminal** and go to `backend/`.

#### 🪟 Windows (PowerShell)

```powershell
cd $HOME\Projects\dictly-legal\backend

# 1. Create an isolated Python environment for this project
python -m venv .venv

# 2. Activate it (your prompt should now start with (.venv))
.\.venv\Scripts\Activate.ps1

# 3. Upgrade pip
python -m pip install --upgrade pip

# 4. Install project libraries
pip install -r requirements.txt

# 5. Install the Emergent LLM integration library (Claude via Emergent key)
pip install emergentintegrations --extra-index-url https://d33sy5i8bnduwe.cloudfront.net/simple/
```

#### 🍎 macOS (Terminal)

```bash
cd ~/Projects/dictly-legal/backend

python3.11 -m venv .venv
source .venv/bin/activate

python -m pip install --upgrade pip
pip install -r requirements.txt
pip install emergentintegrations --extra-index-url https://d33sy5i8bnduwe.cloudfront.net/simple/
```

**Expected (last line):**
```
Successfully installed fastapi-0.110.1 uvicorn-0.25.0 motor-3.3.1 … pypdf-6.14.2 …
```

> 💡 **Tip.** From now on, every time you open a new terminal to work on the backend, you have to **reactivate** the venv:
> - 🪟 `.\.venv\Scripts\Activate.ps1`
> - 🍎 `source .venv/bin/activate`

---

### 4.10 Install Frontend Dependencies

Open **another new terminal** (keep the backend one aside).

#### 🪟 Windows

```powershell
cd $HOME\Projects\dictly-legal\frontend
yarn install
```

#### 🍎 macOS

```bash
cd ~/Projects/dictly-legal/frontend
yarn install
```

This downloads ~1 GB of Node modules. First run takes **3–10 minutes**.

**Expected (last line):**
```
Done in 187.42s.
```

> ⚠️ **Warning.** If you accidentally ran `npm install` here, delete `node_modules/` and `package-lock.json`, then re-run `yarn install`.

---

### 4.11 Run the Backend

In the **backend terminal** (with `(.venv)` visible in the prompt):

#### 🪟 Windows

```powershell
cd $HOME\Projects\dictly-legal\backend
.\.venv\Scripts\Activate.ps1   # if not already active
uvicorn server:app --host 0.0.0.0 --port 8001 --reload
```

#### 🍎 macOS

```bash
cd ~/Projects/dictly-legal/backend
source .venv/bin/activate
uvicorn server:app --host 0.0.0.0 --port 8001 --reload
```

**Expected output (roughly):**

```
INFO:     Uvicorn running on http://0.0.0.0:8001 (Press CTRL+C to quit)
INFO:     Started reloader process
INFO:     Application startup complete.
{"event": "seed.plans.done", "level": "info"}
{"event": "seed.skills.done", "level": "info"}
{"event": "seed.admin.created", "email": "admin@dictly.local"}
```

On the **very first start-up**, the backend runs **seed scripts** that create:
- Default subscription **plans** (Free, Starter, Pro, Firm, Enterprise)
- The **10 built-in AI skills** (grammar_fix, rephrase, legal_tone, summary, timeline, facts, client_summary, draft, similar_case)
- A default **admin user** — see [Section 7](#7-default-login-credentials)

Open a browser and go to **http://localhost:8001/api/health**. You should see:

```json
{ "status": "ok" }
```

Leave this terminal running.

---

### 4.12 Run the Frontend

In the **frontend terminal**:

#### 🪟 Windows

```powershell
cd $HOME\Projects\dictly-legal\frontend
yarn start
```

#### 🍎 macOS

```bash
cd ~/Projects/dictly-legal/frontend
yarn start
```

**Expected output:**

```
Compiled successfully!

You can now view frontend in the browser.

  Local:            http://localhost:3000
  On Your Network:  http://192.168.x.x:3000
```

Your default browser should auto-open. If not, go to **http://localhost:3000**.

🎉 **You're in!** You should see the Dictly Legal landing page.

---

## 5. Path B — One-Command Install with Docker

If you'd rather run everything in containers, you only need **Docker Desktop**.

### 5.1 Install Docker Desktop

- 🪟 **Windows:** https://www.docker.com/products/docker-desktop/  → download **Docker Desktop for Windows**. Requires WSL 2 (the installer sets it up for you).
- 🍎 **macOS:** same page → **Docker Desktop for Mac** (choose Apple Silicon or Intel to match your Mac).

Start Docker Desktop and wait until the whale icon is steady.

Verify:

```
docker --version
docker compose version
```

**Expected:**
```
Docker version 27.x.x
Docker Compose version v2.29.x
```

### 5.2 Provide Secrets

In the repository root, create **`.env`** (next to `README.md`):

```dotenv
EMERGENT_LLM_KEY=paste-your-emergent-universal-key-here
JWT_SECRET=replace-with-a-long-random-string
JWT_REFRESH_SECRET=replace-with-another-long-random-string
REACT_APP_BACKEND_URL=http://localhost:8001
```

### 5.3 Boot Everything

```
cd infra/docker
docker compose up --build -d
```

That single command:
- pulls MongoDB 7,
- builds the backend and frontend images,
- wires them together,
- exposes **3000** (UI) and **8001** (API) on your host.

Check status:

```
docker compose ps
```

**Expected:**
```
NAME               STATUS         PORTS
dictly-mongo       Up (healthy)   0.0.0.0:27017->27017/tcp
dictly-backend     Up             0.0.0.0:8001->8001/tcp
dictly-frontend    Up             0.0.0.0:3000->80/tcp
```

Open **http://localhost:3000** — you're done.

To stop:

```
docker compose down          # keeps data
docker compose down -v       # also deletes the DB volume
```

---

## 6. Verifying Your Setup

Run these checks in order. Each should pass.

| # | Check                         | Command / Action                                           | Pass criteria                              |
|---|-------------------------------|------------------------------------------------------------|--------------------------------------------|
| 1 | MongoDB is reachable          | Path A: `Get-Service MongoDB` (🪟) / `brew services list` (🍎). Path B: `docker compose ps`. | Status *Running* / *started* / *Up*.       |
| 2 | Backend health                | Browse **http://localhost:8001/api/health**                | Response `{"status":"ok"}`.                |
| 3 | Interactive API docs          | Browse **http://localhost:8001/docs**                      | Swagger UI loads with `/api/…` endpoints.  |
| 4 | Frontend loads                | Browse **http://localhost:3000**                           | Landing page renders (no console errors).  |
| 5 | You can log in                | Log in with default admin creds (see §7).                  | You land on **Dashboard**.                 |
| 6 | AI skill works                | Open any workspace → try **Summarise** in the AI Skills panel. | You get a Claude-generated answer.     |

If all 6 pass — congratulations, your local Dictly Legal is fully working.

---

## 7. Default Login Credentials

On the **very first backend start**, a default admin account is seeded:

| Field    | Value                    |
|----------|--------------------------|
| Email    | `admin@dictly.local`     |
| Password | `Admin@12345`            |
| Role     | `admin`                  |

> ⚠️ **Warning.** Change this password immediately after logging in (Profile → Change Password), especially before deploying anywhere accessible from the internet.

If the credentials don't work, they were customised — check `backend/src/seed.py` or ask a teammate for the current values, and update `/app/memory/test_credentials.md` when you set new ones.

---

## 8. Troubleshooting

Search this section (`Ctrl+F` / `⌘+F`) for the error message you see.

### 8.1 Common — all platforms

<details>
<summary><b>“Address already in use” / port 8001 (or 3000) is busy</b></summary>

Another process is holding the port. Find and kill it.

- 🪟 Windows:
  ```powershell
  netstat -ano | Select-String ":8001"
  # Note the PID in the last column, then:
  Stop-Process -Id <PID> -Force
  ```
- 🍎 macOS:
  ```bash
  lsof -i :8001
  kill -9 <PID>
  ```

Then restart the backend/frontend.
</details>

<details>
<summary><b><code>ModuleNotFoundError: No module named 'pypdf'</code> (or docx, rank_bm25, motor…)</b></summary>

You forgot to activate the venv or `pip install -r requirements.txt` failed.

```bash
cd backend
source .venv/bin/activate    # 🍎
# or  .\.venv\Scripts\Activate.ps1   on 🪟
pip install -r requirements.txt
```
</details>

<details>
<summary><b><code>craco: not found</code> when starting the frontend</b></summary>

Frontend dependencies weren't installed (or you ran `npm` instead of `yarn`).

```bash
cd frontend
rm -rf node_modules package-lock.json    # 🍎  (use Remove-Item on 🪟)
yarn install
yarn start
```
</details>

<details>
<summary><b>Frontend loads but every API call returns a network error / CORS error</b></summary>

Two things to check:

1. **`REACT_APP_BACKEND_URL`** in `frontend/.env` must exactly match where the backend is running — e.g. `http://localhost:8001`. After changing this file, **stop and restart** `yarn start`.
2. **`CORS_ORIGINS`** in `backend/.env` must include your frontend URL — e.g. `http://localhost:3000`. Restart the backend.
</details>

<details>
<summary><b>Login returns <code>401 Unauthorized</code> even with the seeded admin</b></summary>

The DB was seeded before you set `JWT_SECRET`, or the seed didn't run (empty DB but no admin).

```bash
# From the backend/ folder with venv active:
python -c "from src.seed import run_all_seeds; import asyncio; asyncio.run(run_all_seeds())"
```

Then try logging in again with `admin@dictly.local` / `Admin@12345`.
</details>

<details>
<summary><b>AI Skills return “LLM key missing” or 500 errors</b></summary>

`EMERGENT_LLM_KEY` is not set or is wrong. Grab a fresh key: **Emergent profile → Universal Key → Copy**. Paste into `backend/.env`, restart backend.
</details>

<details>
<summary><b>Upload fails with <code>413 Payload Too Large</code></b></summary>

You uploaded a file bigger than `MAX_UPLOAD_MB` (default 25 MB). Increase it in `backend/.env` and restart the backend.
</details>

### 8.2 Windows-specific

<details>
<summary><b><code>python</code> is not recognised as a command</b></summary>

Python isn't on PATH. Either:
- Reinstall Python and tick **“Add python.exe to PATH”** on the first screen, or
- Run the Python installer, choose **Modify → Advanced Options** and enable **Add Python to environment variables**.
</details>

<details>
<summary><b><code>running scripts is disabled on this system</code> when activating the venv or running <code>yarn</code></b></summary>

PowerShell blocks unsigned scripts by default.

```powershell
# Open PowerShell as Administrator, then:
Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned
```

Answer `Y`. Close PowerShell, reopen, retry.
</details>

<details>
<summary><b>MongoDB won't start / service missing</b></summary>

Open **Services** (Win+R → `services.msc`), find **MongoDB Server**, right-click → **Start**. If it's not there, re-run the MongoDB installer and pick **"Complete"** and **"Install MongoDB as a Service"**.
</details>

<details>
<summary><b>Long path errors during <code>yarn install</code></b></summary>

Enable Windows long-path support:

```powershell
# Run PowerShell as Administrator
New-ItemProperty -Path "HKLM:\SYSTEM\CurrentControlSet\Control\FileSystem" `
  -Name "LongPathsEnabled" -Value 1 -PropertyType DWORD -Force
```
Reboot, retry.
</details>

### 8.3 macOS-specific

<details>
<summary><b><code>command not found: brew</code></b></summary>

Homebrew wasn't added to your PATH. Follow the two `echo` lines Homebrew printed at the end of installation. If you missed them:

```bash
# Apple Silicon (M1/M2/M3):
echo 'eval "$(/opt/homebrew/bin/brew shellenv)"' >> ~/.zprofile
eval "$(/opt/homebrew/bin/brew shellenv)"

# Intel Mac:
echo 'eval "$(/usr/local/bin/brew shellenv)"' >> ~/.zprofile
eval "$(/usr/local/bin/brew shellenv)"
```
</details>

<details>
<summary><b><code>python: command not found</code> (only <code>python3</code> works)</b></summary>

macOS doesn't create a `python` alias. Either use `python3.11` everywhere, or add an alias:

```bash
echo 'alias python=python3.11' >> ~/.zshrc
source ~/.zshrc
```
</details>

<details>
<summary><b>Apple Silicon: <code>pip install</code> fails to build wheels (lxml, cryptography, bcrypt)</b></summary>

Install compiler tools once:

```bash
xcode-select --install
brew install openssl libffi
```

Then retry `pip install -r requirements.txt`.
</details>

<details>
<summary><b>MongoDB port 27017 blocked / permission denied</b></summary>

```bash
brew services restart mongodb-community@7.0
# If it still won't start:
tail -n 50 /opt/homebrew/var/log/mongodb/mongo.log   # Apple Silicon
# or
tail -n 50 /usr/local/var/log/mongodb/mongo.log      # Intel
```

Common cause: a previous MongoDB left a lock file. Remove `mongod.lock` from the data directory (path shown in the log) and retry.
</details>

---

## 9. Uninstall / Clean Reset

Want a completely fresh start (wipe DB, node_modules, venv)?

#### 🪟 Windows

```powershell
cd $HOME\Projects\dictly-legal
Remove-Item -Recurse -Force backend\.venv, backend\uploads, frontend\node_modules
# Drop the DB
mongosh --eval "db.getSiblingDB('dictly').dropDatabase()"
```

#### 🍎 macOS

```bash
cd ~/Projects/dictly-legal
rm -rf backend/.venv backend/uploads frontend/node_modules
mongosh --eval "db.getSiblingDB('dictly').dropDatabase()"
```

Then restart from step [4.9](#49-install-backend-dependencies).

For Docker path:

```
cd infra/docker
docker compose down -v
docker image prune -f
```

---

## 10. Getting Help

If you're stuck after trying the [Troubleshooting](#8-troubleshooting) section:

1. Copy the **full** terminal output (both backend and frontend) into a file.
2. Include your **OS + version**, `python --version`, `node --version`, `yarn --version`, and whether you used **Path A or Path B**.
3. Post it in the team channel — someone will jump in.

Useful reference links:

- Python downloads — https://www.python.org/downloads/
- Node.js LTS — https://nodejs.org/en/download
- Yarn Classic docs — https://classic.yarnpkg.com/en/docs
- MongoDB Community — https://www.mongodb.com/try/download/community
- Docker Desktop — https://www.docker.com/products/docker-desktop/
- FastAPI docs — https://fastapi.tiangolo.com
- React 19 docs — https://react.dev

> ✅ **You made it.** Bookmark this file — you'll come back to it whenever you set up a new laptop or onboard a teammate.
