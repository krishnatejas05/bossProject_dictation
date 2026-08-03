# Local audio transcription design

## Goal

Transcribe uploaded audio without OpenAI credentials, persistent audio storage, or writes beneath the read-only application directory.

## Approach

Replace the OpenAI `whisper-1` call in the audio-upload endpoint with `faster-whisper`, which runs a local multilingual Whisper model in the backend process. The endpoint will continue to accept the existing audio formats and return the same `text`, `language`, and `filename` response fields.

Audio is written only to a uniquely named file in the operating system temporary directory. The original suffix is retained so the decoder can identify the format. The file is removed in `finally` whether transcription succeeds or fails. No `UPLOAD_DIR` directory is created and audio is not retained.

The model is loaded lazily on the first transcription request. Its cache is placed in a writable temporary directory, avoiding writes to `/app`. The initial model is the multilingual `base` model, selected to fit the current small CPU-only deployment better than medium or large models. This creates a first-request download/loading delay and model cache is ephemeral after a container restart.

## Error handling

Missing local-model dependencies, model download/loading failures, and transcription failures return a controlled gateway-style response rather than an unhandled server error. The existing validation for case ownership, audio extension, and 25 MB maximum remains.

## Deployment changes

Add `faster-whisper` to backend dependencies. No `OPENAI_API_KEY` is required for this endpoint. Docker and Kubernetes must allow outbound access on the first model load (or the model can later be baked into the image or mounted as a persistent cache for faster startup).

## Tests

Add unit tests that verify: the original filename suffix is passed to the local transcription path; temporary audio is deleted after success and failure; and the endpoint does not create or write to `UPLOAD_DIR`. Existing OpenAI-client tests are replaced.

## Non-goals

This change does not alter the browser Record button, which uses browser Web Speech Recognition, and it does not retain uploads or add speaker diarization/timestamps.
