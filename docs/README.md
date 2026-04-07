# VoxScribe — Documentation

## Structure

```
docs/
├── README.md              # You are here
├── deployment/
│   └── README.md          # Environments, Docker, production setup
└── features/
    ├── README.md          # Feature index and overview
    ├── browser-mode/      # Client-side Whisper (planned)
    └── gpu-mode/          # Demucs + Whisper pipeline (planned)
```

## What is VoxScribe?

Audio-to-lyrics transcription app with two modes:

1. **Browser mode** — Whisper in WASM, runs anywhere, no server
2. **GPU mode** — Demucs vocal separation + Whisper, via Python backend

Companion to [ToneScribe](../tone-scribe/) (pitch/chord detection).

## Stack

- **Backend:** Python, FastAPI, Demucs, Whisper
- **Frontend:** Web UI with dual-mode toggle
- **Deployment:** Docker, targets Proxmox on Dell R550
