# VoxScribe — Deployment

## Environments

| Environment | Machine | Specs | Notes |
|---|---|---|---|
| Development | Desktop | i5-9th gen, 37.7GB RAM, GTX 1660Ti (6GB VRAM), Ubuntu 24 | Full GPU pipeline, fast iteration |
| Production | Dell R550 | 192GB RAM, no GPU (yet), Proxmox VM/LXC | CPU-only mode, GPU to be added later |

## Port Allocation

| Service | Port |
|---|---|
| Backend API (prod) | 3300 |
| Frontend dev server | 3301 / 5173 |
| Backend API (dev native) | 8000 |

## Docker

- Container prefix: `voxscribe_`
- Base images: `python:3.12-slim` (backend), `node:20-alpine` (frontend build)
- Non-root user (`vox`, UID 1000) in all containers
- Network: `voxscribe` bridge + `proxy-tier` for production (NPM)

## Profiles

| Profile | Services | Use |
|---|---|---|
| (default) | backend | Core API server |
| `dev` | backend + frontend hot-reload | Development |

## Dev Setup (Native)

```bash
bash setup.sh

# Terminal 1 — Backend
cd backend && source .venv/bin/activate
uvicorn app.main:app --reload --port 8000

# Terminal 2 — Frontend
cd frontend && npm run dev
```

## Dev Setup (Docker)

```bash
docker compose --profile dev up -d

# Backend: http://localhost:3300
# Frontend: http://localhost:3301
```

## Production Deploy (Dell R550 / Proxmox)

```bash
# First time
bash deploy.sh

# Updates (after git pull)
docker compose up -d --build backend
```

- Runs as VM or LXC container
- CPU-only Demucs + Whisper (slower but functional — ~3-4 min per song)
- GPU passthrough to be configured later if throughput demands it
- Behind Nginx Proxy Manager for external access

## Model Storage

Models are cached in a Docker volume (`models_cache`) mapped to `/home/vox/.cache`. First run downloads ~1.5GB for Whisper medium + ~300MB for Demucs htdemucs.

## Health Check

```bash
curl http://localhost:3300/api/health
# {"status":"ok","cuda_available":false,"device":"cpu"}
```
