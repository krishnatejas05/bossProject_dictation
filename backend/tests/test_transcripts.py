import io
import types
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest
from fastapi import UploadFile

from src.routes import transcripts
from src.services import audio_transcription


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


@pytest.mark.anyio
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
        request=SimpleNamespace(headers={}, state=SimpleNamespace(request_id="request-1")),
        user=SimpleNamespace(id="user-1"),
        case_id="case-1",
        file=file,
        language="en-IN",
    )

    assert response["text"] == "transcribed text"
    assert not (tmp_path / "must-not-exist").exists()
