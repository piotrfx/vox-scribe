# VoxScribe — Tasks

## Phase 1: Backend Foundation (GPU Mode)
- [x] Scaffold Python project (FastAPI, pyproject.toml, folder structure)
- [x] Install Demucs + Whisper with CUDA support
- [x] Build `/transcribe` endpoint — accepts audio file, returns lyrics JSON
- [x] Implement two-stage pipeline: Demucs vocal separation → Whisper transcription
- [x] Add progress/status reporting (SSE streaming)
- [ ] Test on dev machine (i5-9th / 1660Ti) — verify ~40-50 sec per song

## Phase 2: Frontend
- [x] Build web UI with file upload + drag-and-drop
- [x] Mode toggle: Browser / Server
- [x] Display transcription results with timestamps
- [x] Progress indicator for server mode
- [x] Audio player synced with lyrics (highlight current line)

## Phase 3: Browser Mode
- [x] Integrate Whisper WASM (@huggingface/transformers)
- [x] Model download + caching in browser
- [x] Client-side transcription with progress feedback
- [x] Graceful fallback messaging when accuracy is limited

## Phase 4: Docker & Deployment
- [x] Dockerfile (multi-stage: build → production)
- [x] docker-compose.yml with `voxscribe_` prefix
- [x] `setup.sh` for dev environment
- [x] `deploy.sh` for R550 (CPU-only mode)
- [x] Pick port — 3300 (backend), 3301 (frontend dev)
- [x] NVIDIA container toolkit support via CUDA_VISIBLE_DEVICES env

## Phase 5: Polish
- [x] Support multiple audio formats (MP3, WAV, FLAC, OGG, M4A) — via pydub + ffmpeg
- [x] Export lyrics (TXT, SRT subtitles, LRC timed lyrics)
- [ ] Batch processing (queue multiple files) — future enhancement
- [x] CLAUDE.md with project-specific conventions

## Next Steps
- [ ] Run `setup.sh` and test end-to-end on dev machine
- [ ] Batch processing UI (multi-file upload + queue)
- [ ] Language selector override (force specific language)
- [ ] Confidence/quality indicator per segment
