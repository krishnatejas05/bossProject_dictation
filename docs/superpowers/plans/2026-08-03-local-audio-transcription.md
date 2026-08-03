# Local Audio Transcription Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Transcribe uploaded audio locally with faster-whisper, without an API key or persistent audio storage.

**Architecture:** A focused audio-transcription service will lazily load a multilingual faster-whisper `base` model into a writable temporary cache and transcribe a temporary file retaining its source suffix. The route validates and reads the upload, delegates transcription to that service, and always deletes the temporary file; no write is made to `UPLOAD_DIR`.

**Tech Stack:** FastAPI, Python 3.11, faster-whisper/CTranslate2, pytest.

## Global Constraints

- Use the multilingual `base` faster-whisper model for the initial CPU-only deployment.
- Store model cache and request audio only in writable OS temporary storage; do not create or write `UPLOAD_DIR`.
- Do not require or read `OPENAI_API_KEY` for uploaded-audio transcription.
- Keep existing case ownership, supported-extension, 25 MB, response-field, and audit-log behavior.
- Preserve the original uploaded filename suffix for decoder format detection.
- Keep browser Record/Web Speech Recognition unchanged.

---

### Task 1: Add a local audio transcription service

**Files:**
- Create: `backend/src/services/audio_transcription.py`
- Modify: `backend/requirements.txt`
- Modify: `backend/tests/test_transcripts.py`

**Interfaces:**
- Consumes: `audio_bytes: bytes`, `filename: str`, `language: str`.
- Produces: `transcribe_audio(audio_bytes: bytes, filename: str, language: str) -> str`.
- Produces: `AudioTranscriptionError`, raised for unavailable dependencies, model loading, or decoding failures.

- [ ] **Step 1: Write the failing tests**

```python
def test_transcribe_audio_uses_original_suffix_and_language(monkeypatch):
    captured = {}

    class FakeModel:
        def transcribe(self, path, language, vad_filter):
            captured.update(path=path, language=language, vad_filter=vad_filter)
            return iter([types.SimpleNamespace(text=" Hello "), types.SimpleNamespace(text="world ")]), None

    monkeypatch.setattr(audio_transcription, "_get_model", lambda: FakeModel())
    result = audio_transcription.transcribe_audio(b"fake", "hearing.m4a", "hi-IN")

    assert result == "Hello world"
    assert captured["path"].endswith(".m4a")
    assert captured["language"] == "hi"
    assert not Path(captured["path"]).exists()


def test_transcribe_audio_removes_temporary_file_when_model_fails(monkeypatch):
    captured = {}

    class FailingModel:
        def transcribe(self, path, language, vad_filter):
            captured["path"] = path
            raise ValueError("decoder error")

    monkeypatch.setattr(audio_transcription, "_get_model", lambda: FailingModel())

    with pytest.raises(audio_transcription.AudioTranscriptionError, match="decoder error"):
        audio_transcription.transcribe_audio(b"fake", "hearing.webm", "en-IN")

    assert not Path(captured["path"]).exists()
```

- [ ] **Step 2: Run the focused tests to verify they fail**

Run: `PYTHONPATH=. .venv/bin/pytest -n 0 tests/test_transcripts.py -q`

Expected: FAIL because `src.services.audio_transcription` and `transcribe_audio` do not exist.

- [ ] **Step 3: Implement the minimal local-model service and dependency**

```python
# backend/src/services/audio_transcription.py
class AudioTranscriptionError(RuntimeError):
    pass


def transcribe_audio(audio_bytes: bytes, filename: str, language: str) -> str:
    suffix = Path(filename).suffix.lower() or ".wav"
    with tempfile.NamedTemporaryFile(suffix=suffix, delete=False) as tmp:
        tmp.write(audio_bytes)
        tmp_path = tmp.name
    try:
        segments, _ = _get_model().transcribe(tmp_path, language=_language_code(language), vad_filter=True)
        return "".join(segment.text for segment in segments).strip()
    except Exception as exc:
        raise AudioTranscriptionError(str(exc)) from exc
    finally:
        Path(tmp_path).unlink(missing_ok=True)
```

Implement `_get_model()` as a lazy module-level singleton using `WhisperModel("base", device="cpu", compute_type="int8", download_root=os.path.join(tempfile.gettempdir(), "dictly-whisper"))`. Add `faster-whisper` to `backend/requirements.txt`; remove the unused `openai` requirement only if it is not used elsewhere in the repository.

- [ ] **Step 4: Run the focused tests to verify they pass**

Run: `PYTHONPATH=. .venv/bin/pytest -n 0 tests/test_transcripts.py -q`

Expected: PASS with both local-service tests green.

- [ ] **Step 5: Commit the service change**

```bash
git add backend/requirements.txt backend/src/services/audio_transcription.py backend/tests/test_transcripts.py
git commit -m "feat: add local audio transcription service"
```

### Task 2: Route uploaded audio through the local service

**Files:**
- Modify: `backend/src/routes/transcripts.py:1-127`
- Modify: `backend/tests/test_transcripts.py`

**Interfaces:**
- Consumes: `transcribe_audio(contents, file.filename, language)` and `AudioTranscriptionError` from `src.services.audio_transcription`.
- Produces: existing `POST /api/transcripts/upload-audio` JSON response with `text`, `language`, and `filename`; `stored_at` is removed because no file is retained.

- [ ] **Step 1: Write the failing route-delegation test**

```python
@pytest.mark.asyncio
async def test_upload_audio_does_not_create_upload_directory(monkeypatch, tmp_path):
    class FakeCases:
        async def find_one(self, query):
            return {"_id": "case-1", "owner_id": "user-1"}

    class FakeDb:
        def __getitem__(self, name):
            return FakeCases()

    monkeypatch.setenv("UPLOAD_DIR", str(tmp_path / "must-not-exist"))
    monkeypatch.setattr(transcripts, "get_db", lambda: FakeDb())
    monkeypatch.setattr(transcripts, "transcribe_audio", lambda contents, filename, language: "transcribed text")
    monkeypatch.setattr(transcripts, "audit", AsyncMock())
    file = UploadFile(filename="recording.webm", file=io.BytesIO(b"audio"))

    response = await transcripts.upload_audio_for_transcription(
        request=SimpleNamespace(state=SimpleNamespace(request_id="request-1")),
        user=SimpleNamespace(id="user-1"),
        case_id="case-1",
        file=file,
        language="en-IN",
    )

    assert response["text"] == "transcribed text"
    assert not (tmp_path / "must-not-exist").exists()
```

Add `from unittest.mock import AsyncMock`, `import io`, `from types import SimpleNamespace`, and `from fastapi import UploadFile` to the test module.

- [ ] **Step 2: Run the new test to verify it fails**

Run: `PYTHONPATH=. .venv/bin/pytest -n 0 tests/test_transcripts.py -q`

Expected: FAIL because the route still invokes `_audio_upload_dir()` and writes the file.

- [ ] **Step 3: Replace persistent upload handling with service delegation**

```python
from ..services.audio_transcription import AudioTranscriptionError, transcribe_audio

# After size validation, do not call _audio_upload_dir() or dest.write_bytes().
try:
    text = transcribe_audio(contents, file.filename, language)
except AudioTranscriptionError as exc:
    raise HTTPException(status.HTTP_502_BAD_GATEWAY, "Audio transcription is temporarily unavailable") from exc

return {"text": text, "language": language, "filename": file.filename}
```

Remove `_audio_upload_dir`, `_transcribe_audio_content`, and their unused imports. Keep auditing only after successful transcription.

- [ ] **Step 4: Run focused tests to verify the route and service pass**

Run: `PYTHONPATH=. .venv/bin/pytest -n 0 tests/test_transcripts.py -q`

Expected: PASS; no test creates a directory beneath `UPLOAD_DIR`.

- [ ] **Step 5: Commit the route change**

```bash
git add backend/src/routes/transcripts.py backend/tests/test_transcripts.py
git commit -m "fix: transcribe uploads without persistent storage"
```

### Task 3: Verify package and code quality

**Files:**
- Verify: `backend/requirements.txt`
- Verify: `backend/src/services/audio_transcription.py`
- Verify: `backend/src/routes/transcripts.py`
- Verify: `backend/tests/test_transcripts.py`

**Interfaces:**
- Consumes: completed Tasks 1 and 2.
- Produces: a package that imports without OpenAI credentials and a passing local transcription test suite.

- [ ] **Step 1: Install the newly declared backend dependency in the project virtual environment**

Run: `.venv/bin/pip install -r requirements.txt`

Expected: `faster-whisper` and its runtime dependencies install successfully.

- [ ] **Step 2: Run import and focused regression checks**

Run: `PYTHONPATH=. .venv/bin/python -c "from src.routes.transcripts import router; from src.services.audio_transcription import transcribe_audio; print('imports-ok')" && PYTHONPATH=. .venv/bin/pytest -n 0 tests/test_transcripts.py -q`

Expected: `imports-ok` followed by a passing test result.

- [ ] **Step 3: Inspect the final change set**

Run: `git diff --check && git diff -- backend/requirements.txt backend/src/services/audio_transcription.py backend/src/routes/transcripts.py backend/tests/test_transcripts.py`

Expected: no whitespace errors; diff contains only the local transcription implementation and its tests.

- [ ] **Step 4: Commit verification-ready changes if Task 1 or 2 left anything unstaged**

```bash
git status --short
git add backend/requirements.txt backend/src/services/audio_transcription.py backend/src/routes/transcripts.py backend/tests/test_transcripts.py
git commit -m "test: cover local audio transcription"
```
