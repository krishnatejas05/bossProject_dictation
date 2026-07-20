# PRD - Legal Dictation Assistant

## Original Problem Statement
Local web application for lawyers that converts long speech dictation into text. Users can log in, select a microphone, choose language (English India / Kannada India), record long dictation (5 min to 2+ hours), view live converted text in a rich text editor, manually correct/format, run grammar cleanup, and export as PDF/DOCX or copy to clipboard. Autosave to localStorage.

## Architecture

### Backend (FastAPI @ /app/backend/server.py)
- `POST /api/auth/login` — demo credentials (in-memory DEMO_USERS)
- `POST /api/grammar/cleanup` — Claude Sonnet 4.5 via Emergent LLM Key + rule-based fallback
- `GET /api/health`

### Frontend (React + CRA + Tailwind + TipTap)
Routes:
- `/login` → `pages/Login.jsx`
- `/dictation` → `pages/DictationPage.jsx` (guarded by localStorage `lda_auth`)

Components:
- `components/RecorderControls.jsx` — mic + language selects, Record/Pause/Resume/Stop, status pill
- `components/RichTextEditor.jsx` — TipTap editor with autosave (3s debounce), interim overlay
- `components/EditorToolbar.jsx` — Bold/Italic/Underline, H1/H2/P, bullet/ordered list, align L/C/R, undo/redo

Utils:
- `utils/speechRecognition.js` — WebSpeech wrapper with auto-restart for long sessions
- `utils/exportPdf.js` — html2pdf.js
- `utils/exportDocx.js` — docx package (bold/italic/underline/headings/lists/alignment)
- `utils/grammarCheck.js` — rule-based cleanup preserving HTML tags
- `utils/storage.js` — localStorage helpers (`lda_transcript_html`, `lda_settings`)
- `utils/microphone.js` — permissions + enumerateDevices

## User Personas
- **Advocate**: Dictates case notes, drafts, orders for hours. Needs high reliability, quick formatting, safe autosave, export to firm-standard PDF/DOCX.

## Core Requirements (static)
1. Login → dictation flow
2. Long dictation with auto-restart of recognition
3. English (en-IN) + Kannada (kn-IN) support
4. Rich text editor with formatting toolbar
5. Autosave to localStorage
6. Grammar cleanup (rule-based + AI for English)
7. PDF, DOCX, Clipboard exports
8. Clear with confirmation

## Implemented (2026-02-20)
- Backend auth + AI grammar cleanup endpoints (Claude Sonnet 4.5)
- Full dictation UI with Swiss/legal design (Merriweather + IBM Plex Sans, deep slate #0F172A, recording red #DC2626)
- TipTap editor with 13 toolbar controls + text-align
- Autosave every 3s + on visibility change + on beforeunload
- Speech Recognition with continuous mode and auto-restart
- PDF export via html2pdf.js (preserves formatting, adds header with date/language)
- DOCX export via docx package (bold, italic, underline, H1/H2, bullet & numbered lists, alignment)
- Copy to clipboard, Clear with confirmation modal
- All interactive elements have data-testid
- Testing subagent iteration 1: 34/34 passed (100%)

## Prioritized Backlog

### P1
- Backend-persisted transcript history per user (currently browser-only)
- Real authentication (JWT + hashed passwords in Mongo)
- Azure Speech-to-Text integration for better long-form Kannada accuracy (backend token service)

### P2
- Legal document templates (party names, case number, date placeholders in filename)
- Audit log of edits + exports for compliance
- Role-based access (advocate vs admin/paralegal)
- Encrypted at-rest transcripts

### P3
- Voice commands ("new paragraph", "bold", "heading")
- Multi-file case dashboard
- Team sharing / e-sign hand-off

## Next Tasks
1. Confirm real-device speech recognition works in the user's Chrome/Edge (headless env can't test live audio).
2. Optional: wire up Azure Speech-to-Text via backend token service for production accuracy.
3. Optional: add case-number/client-name fields for smarter export filenames.
