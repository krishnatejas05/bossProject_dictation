import types
from pathlib import Path

import pytest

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
