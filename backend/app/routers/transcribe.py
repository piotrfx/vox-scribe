"""Transcription API endpoints with SSE progress streaming."""

import asyncio
import json
import tempfile
import uuid
from dataclasses import asdict
from pathlib import Path

from fastapi import APIRouter, File, Form, UploadFile
from fastapi.responses import JSONResponse
from sse_starlette.sse import EventSourceResponse

from app.pipeline import run_pipeline

router = APIRouter()

# In-memory job store (fine for single-server use)
jobs: dict[str, dict] = {}


@router.post("/transcribe")
async def transcribe(
    file: UploadFile = File(...),
    use_stems: bool = Form(True),
    whisper_model: str = Form("medium"),
):
    """Start a transcription job. Returns a job ID for progress tracking via SSE."""
    job_id = str(uuid.uuid4())
    jobs[job_id] = {"status": "queued", "progress": 0.0, "message": "", "result": None}

    # Save uploaded file
    tmp_dir = Path(tempfile.mkdtemp())
    tmp_path = tmp_dir / file.filename
    content = await file.read()
    tmp_path.write_bytes(content)

    # Run pipeline in background
    asyncio.get_event_loop().run_in_executor(
        None, _run_job, job_id, tmp_path, use_stems, whisper_model
    )

    return JSONResponse({"job_id": job_id})


def _run_job(job_id: str, audio_path: Path, use_stems: bool, whisper_model: str):
    """Execute pipeline synchronously (runs in thread pool)."""

    def on_progress(message: str, progress: float):
        jobs[job_id]["status"] = "processing"
        jobs[job_id]["progress"] = progress
        jobs[job_id]["message"] = message

    try:
        result = run_pipeline(
            audio_path=audio_path,
            use_stems=use_stems,
            whisper_model=whisper_model,
            progress=on_progress,
        )
        jobs[job_id]["status"] = "completed"
        jobs[job_id]["progress"] = 1.0
        jobs[job_id]["message"] = "Done!"
        jobs[job_id]["result"] = asdict(result)
    except Exception as e:
        jobs[job_id]["status"] = "error"
        jobs[job_id]["message"] = str(e)


@router.get("/transcribe/{job_id}/status")
async def job_status(job_id: str):
    """Poll endpoint for job status."""
    job = jobs.get(job_id)
    if not job:
        return JSONResponse({"error": "Job not found"}, status_code=404)
    return JSONResponse(job)


@router.get("/transcribe/{job_id}/stream")
async def job_stream(job_id: str):
    """SSE stream for real-time progress updates."""

    async def event_generator():
        while True:
            job = jobs.get(job_id)
            if not job:
                yield {"event": "error", "data": json.dumps({"error": "Job not found"})}
                break

            yield {
                "event": "progress",
                "data": json.dumps({
                    "status": job["status"],
                    "progress": job["progress"],
                    "message": job["message"],
                }),
            }

            if job["status"] == "completed":
                yield {"event": "result", "data": json.dumps(job["result"])}
                break
            elif job["status"] == "error":
                yield {"event": "error", "data": json.dumps({"error": job["message"]})}
                break

            await asyncio.sleep(0.5)

    return EventSourceResponse(event_generator())


@router.get("/health")
async def health():
    """Health check endpoint."""
    import torch

    return {
        "status": "ok",
        "cuda_available": torch.cuda.is_available(),
        "device": "cuda" if torch.cuda.is_available() else "cpu",
    }
