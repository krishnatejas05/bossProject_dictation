import os
import tempfile
from pathlib import Path


class AudioTranscriptionError(RuntimeError):
    pass


_model = None


def _get_model():
    global _model

    if _model is None:
        try:
            from faster_whisper import WhisperModel

            _model = WhisperModel(
                "base",
                device="cpu",
                compute_type="int8",
                download_root=os.path.join(tempfile.gettempdir(), "dictly-whisper"),
            )
        except Exception as exc:
            raise AudioTranscriptionError(str(exc)) from exc

    return _model


def _language_code(language: str) -> str:
    return language.split("-", 1)[0]


def transcribe_audio(audio_bytes: bytes, filename: str, language: str) -> str:
    suffix = Path(filename).suffix.lower() or ".wav"
    with tempfile.NamedTemporaryFile(suffix=suffix, delete=False) as tmp:
        tmp.write(audio_bytes)
        tmp_path = tmp.name

    try:
        segments, _ = _get_model().transcribe(
            tmp_path,
            language=_language_code(language),
            vad_filter=True,
        )
        return "".join(segment.text for segment in segments).strip()
    except Exception as exc:
        raise AudioTranscriptionError(str(exc)) from exc
    finally:
        Path(tmp_path).unlink(missing_ok=True)
