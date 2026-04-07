# VoxScribe

Audio-to-lyrics transcription with two modes: browser-only Whisper and GPU-accelerated Demucs + Whisper.

## Stack

- **Backend:** Python 3.12, FastAPI, Demucs, OpenAI Whisper, PyTorch
- **Frontend:** TypeScript, Vite, @huggingface/transformers (browser Whisper)
- **Deployment:** Docker, targets Dell R550 Proxmox VM/LXC

## Project Structure

```
vox-scribe/
├── backend/
│   ├── app/
│   │   ├── main.py              # FastAPI app entry
│   │   ├── pipeline.py          # Demucs + Whisper pipeline
│   │   └── routers/
│   │       └── transcribe.py    # /api/transcribe endpoints + SSE
│   └── pyproject.toml
├── frontend/
│   ├── src/
│   │   ├── main.ts              # App entry, UI logic, audio sync
│   │   ├── server-transcriber.ts # Server mode (uploads to backend)
│   │   ├── browser-transcriber.ts# Browser mode (Whisper WASM)
│   │   ├── export.ts            # TXT/SRT/LRC export
│   │   ├── types.ts             # Shared interfaces
│   │   └── style.css
│   ├── index.html
│   └── package.json
├── docker/
│   └── backend.Dockerfile
├── docs/
│   ├── deployment/
│   ├── features/
│   └── tasks.md
├── docker-compose.yml
├── Dockerfile                   # Production multi-stage
├── setup.sh                     # Dev setup
└── deploy.sh                    # Production deploy
```

## Development

```bash
# Option 1: Native (recommended for dev)
bash setup.sh
cd backend && source .venv/bin/activate && uvicorn app.main:app --reload --port 8000
cd frontend && npm run dev   # separate terminal

# Option 2: Docker
docker compose --profile dev up -d
```

Frontend proxies `/api` to `localhost:8000` via Vite config.

## Quality Gates

```bash
# Backend
cd backend && source .venv/bin/activate
ruff check .
ruff format .
pytest

# Frontend
cd frontend
npx tsc --noEmit
npm run build
```

## Port Allocation

| Service | Port |
|---|---|
| Backend API | 3300 (prod) / 8000 (dev) |
| Frontend dev | 3301 / 5173 |

## Key APIs

- `POST /api/transcribe` — upload audio, returns job_id
- `GET /api/transcribe/{job_id}/stream` — SSE progress + result
- `GET /api/transcribe/{job_id}/status` — polling fallback
- `GET /api/health` — health check with CUDA status

## Docker Conventions

Following inte-playbook:
- Container prefix: `voxscribe_`
- Non-root user (`vox`)
- Alpine/slim base images
- `.dockerignore` present
- `proxy-tier` network for production NPM integration
