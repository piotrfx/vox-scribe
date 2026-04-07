# VoxScribe — Features

## Feature Index

Each feature gets its own folder with a README describing the what, why, and how.

| Feature | Status | Description |
|---|---|---|
| [browser-mode](browser-mode/) | Planned | Client-side Whisper via WASM — no server needed |
| [gpu-mode](gpu-mode/) | Planned | Demucs stem separation + Whisper via Python backend |

## Browser Mode

Lightweight, universal lyrics transcription running entirely in the browser.

- Whisper small/base compiled to WASM
- No server dependency — works offline after model download
- Best for: speech-heavy audio, podcasts, songs with clear vocals
- Limitation: no stem separation, struggles with heavy instrumentation

## GPU Mode (Server-Assisted)

Pro-quality pipeline using vocal isolation before transcription.

- **Stage 1:** Demucs 4-stem separation (vocals, drums, bass, other)
- **Stage 2:** Whisper medium/large on isolated vocal track
- Runs on local Python backend (FastAPI)
- Best for: music with instruments, noisy recordings, professional use
- Requires: NVIDIA GPU (dev) or CPU with patience (production)
