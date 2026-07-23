# Dictly Legal — Setup Guides

This project can run locally on both **Windows** and **macOS**. Pick your platform below:

| Platform    | Guide                                     |
|-------------|-------------------------------------------|
| 🪟 Windows  | [`SETUP_WINDOWS.md`](./SETUP_WINDOWS.md)  |
| 🍎 macOS    | [`SETUP_MACOS.md`](./SETUP_MACOS.md)      |

Each guide is fully self-contained: prerequisites, installers, environment variables, running the stack, verifying, troubleshooting, and clean-reset. No prior experience required.

**In a hurry? TL;DR (both platforms):**

1. Install **Git**, **Python 3.11**, **Node 20 LTS**, **Yarn Classic**, **MongoDB 7**.
2. `git clone` the repo.
3. Create `backend/.env` (set `MONGO_URL`, `EMERGENT_LLM_KEY`, `JWT_SECRET`, `JWT_REFRESH_SECRET`) and `frontend/.env` (`REACT_APP_BACKEND_URL=http://localhost:8001`).
4. Backend: `python -m venv .venv` → activate → `pip install -r requirements.txt` → `pip install emergentintegrations --extra-index-url https://d33sy5i8bnduwe.cloudfront.net/simple/` → `uvicorn server:app --port 8001 --reload`.
5. Frontend: `yarn install` → `yarn start`.
6. Log in at http://localhost:3000 with `admin@dictly.legal` / `Admin@12345`.

Prefer containers? Both guides also include a **Path B — Docker Desktop** one-command install.
