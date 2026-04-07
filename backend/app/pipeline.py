"""Two-stage transcription pipeline: Demucs vocal separation → Whisper transcription."""

import gc
import tempfile
import time
from dataclasses import dataclass, field
from pathlib import Path
from typing import Callable

import torch
import torchaudio
import whisper
from demucs.apply import apply_model
from demucs.pretrained import get_model
from pydub import AudioSegment


@dataclass
class TranscriptSegment:
    start: float
    end: float
    text: str


@dataclass
class TranscriptionResult:
    segments: list[TranscriptSegment] = field(default_factory=list)
    full_text: str = ""
    language: str = ""
    duration: float = 0.0
    used_stem_separation: bool = False
    processing_time: float = 0.0


ProgressCallback = Callable[[str, float], None]


def get_device() -> str:
    return "cuda" if torch.cuda.is_available() else "cpu"


def free_gpu_memory():
    """Release all GPU memory so the next stage can use it."""
    gc.collect()
    if torch.cuda.is_available():
        torch.cuda.empty_cache()
        torch.cuda.synchronize()


def convert_to_wav(input_path: Path, output_path: Path) -> None:
    """Convert any supported audio format to WAV."""
    audio = AudioSegment.from_file(str(input_path))
    audio.export(str(output_path), format="wav")


def separate_vocals(audio_path: Path, progress: ProgressCallback | None = None) -> Path:
    """Use Demucs to separate vocals from the audio mix."""
    if progress:
        progress("Loading Demucs model...", 0.1)

    device = get_device()
    model = get_model("htdemucs")
    model.to(device)

    if progress:
        progress("Loading audio for separation...", 0.15)

    wav, sr = torchaudio.load(str(audio_path))

    # Resample to model's sample rate if needed
    if sr != model.samplerate:
        wav = torchaudio.transforms.Resample(sr, model.samplerate)(wav)

    # Ensure stereo (Demucs expects 2 channels)
    if wav.shape[0] == 1:
        wav = wav.repeat(2, 1)

    # Demucs expects (batch, channels, samples)
    wav = wav.unsqueeze(0).to(device)

    if progress:
        progress("Running stem separation...", 0.2)

    with torch.no_grad():
        sources = apply_model(model, wav, device=device, split=True, overlap=0.25)

    # sources shape: (batch, num_sources, channels, samples)
    vocals_idx = model.sources.index("vocals")
    vocals = sources[0, vocals_idx].cpu()  # move to CPU immediately
    samplerate = model.samplerate

    # Free Demucs from GPU before Whisper loads
    del sources, wav, model
    free_gpu_memory()

    output_dir = Path(tempfile.mkdtemp())
    vocals_path = output_dir / "vocals.wav"
    torchaudio.save(str(vocals_path), vocals, samplerate)

    del vocals

    if progress:
        progress("Vocal separation complete", 0.4)

    return vocals_path


def transcribe_audio(
    audio_path: Path,
    model_size: str = "medium",
    progress: ProgressCallback | None = None,
) -> TranscriptionResult:
    """Transcribe audio using Whisper."""
    if progress:
        progress(f"Loading Whisper {model_size} model...", 0.5)

    device = get_device()
    model = whisper.load_model(model_size, device=device)

    if progress:
        progress("Transcribing audio...", 0.6)

    result = model.transcribe(
        str(audio_path),
        language=None,  # auto-detect
        task="transcribe",
        verbose=False,
    )

    # Free Whisper from GPU
    del model
    free_gpu_memory()

    if progress:
        progress("Processing results...", 0.9)

    segments = [
        TranscriptSegment(
            start=round(seg["start"], 2),
            end=round(seg["end"], 2),
            text=seg["text"].strip(),
        )
        for seg in result["segments"]
    ]

    full_text = " ".join(seg.text for seg in segments)

    return TranscriptionResult(
        segments=segments,
        full_text=full_text,
        language=result.get("language", ""),
        duration=segments[-1].end if segments else 0.0,
    )


def run_pipeline(
    audio_path: Path,
    use_stems: bool = True,
    whisper_model: str = "medium",
    progress: ProgressCallback | None = None,
) -> TranscriptionResult:
    """Full pipeline: optional Demucs separation → Whisper transcription."""
    start_time = time.time()

    if progress:
        progress("Starting pipeline...", 0.0)

    # Convert to WAV if needed
    suffix = audio_path.suffix.lower()
    if suffix != ".wav":
        if progress:
            progress("Converting audio format...", 0.05)
        wav_path = Path(tempfile.mkdtemp()) / "input.wav"
        convert_to_wav(audio_path, wav_path)
    else:
        wav_path = audio_path

    # Stage 1: Vocal separation (optional)
    # GPU memory is fully freed after this stage
    if use_stems:
        vocals_path = separate_vocals(wav_path, progress)
        transcribe_path = vocals_path
    else:
        transcribe_path = wav_path

    # Stage 2: Whisper transcription
    # Loads onto a clean GPU after Demucs was freed
    result = transcribe_audio(transcribe_path, whisper_model, progress)
    result.used_stem_separation = use_stems
    result.processing_time = round(time.time() - start_time, 2)

    if progress:
        progress("Done!", 1.0)

    return result
