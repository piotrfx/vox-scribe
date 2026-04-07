import { TranscribeMode, TranscriptionResult, TranscriptSegment } from "./types";
import { transcribeOnServer } from "./server-transcriber";
import { transcribeInBrowser } from "./browser-transcriber";
import { exportTxt, exportSrt, exportLrc, downloadFile } from "./export";
import "./style.css";

// ── State ──

let mode: TranscribeMode = "server";
let selectedFile: File | null = null;
let currentResult: TranscriptionResult | null = null;

// ── DOM refs ──

const $ = (id: string) => document.getElementById(id)!;

const tabServer = $("tab-server");
const tabBrowser = $("tab-browser");
const serverOptions = $("server-options");
const dropZone = $("drop-zone");
const fileInput = $("file-input") as HTMLInputElement;
const fileInfo = $("file-info");
const fileName = $("file-name");
const btnClear = $("btn-clear");
const btnTranscribe = $("btn-transcribe") as HTMLButtonElement;
const progressSection = $("progress-section");
const progressFill = $("progress-fill");
const progressMessage = $("progress-message");
const resultsSection = $("results-section");
const resultsMeta = $("results-meta");
const lyricsContainer = $("lyrics-container");
const fullText = $("full-text");
const audioPlayer = $("audio-player") as HTMLAudioElement;
const errorEl = $("error-message");
const whisperModel = $("whisper-model") as HTMLSelectElement;
const useStems = $("use-stems") as HTMLInputElement;

// ── Mode toggle ──

function setMode(m: TranscribeMode) {
  mode = m;
  tabServer.classList.toggle("active", m === "server");
  tabBrowser.classList.toggle("active", m === "browser");
  serverOptions.classList.toggle("hidden", m !== "server");
}

tabServer.addEventListener("click", () => setMode("server"));
tabBrowser.addEventListener("click", () => setMode("browser"));

// ── File handling ──

function handleFile(file: File) {
  selectedFile = file;
  fileName.textContent = `${file.name} (${(file.size / 1024 / 1024).toFixed(1)} MB)`;
  fileInfo.classList.remove("hidden");
  btnTranscribe.disabled = false;
  btnTranscribe.classList.remove("disabled");
  errorEl.classList.remove("visible");

  // Set audio player source
  const url = URL.createObjectURL(file);
  audioPlayer.src = url;
}

function clearFile() {
  selectedFile = null;
  fileInput.value = "";
  fileInfo.classList.add("hidden");
  btnTranscribe.disabled = true;
  btnTranscribe.classList.add("disabled");
  resultsSection.classList.add("hidden");
  progressSection.classList.add("hidden");
  audioPlayer.src = "";
  currentResult = null;
}

fileInput.addEventListener("change", () => {
  if (fileInput.files?.[0]) handleFile(fileInput.files[0]);
});

btnClear.addEventListener("click", clearFile);

// Drag-and-drop
dropZone.addEventListener("dragover", (e) => {
  e.preventDefault();
  dropZone.classList.add("drag-over");
});

dropZone.addEventListener("dragleave", () => {
  dropZone.classList.remove("drag-over");
});

dropZone.addEventListener("drop", (e) => {
  e.preventDefault();
  dropZone.classList.remove("drag-over");
  const file = (e as DragEvent).dataTransfer?.files[0];
  if (file) handleFile(file);
});

// ── Transcription ──

btnTranscribe.addEventListener("click", async () => {
  if (!selectedFile) return;

  errorEl.classList.remove("visible");
  progressSection.classList.remove("hidden");
  resultsSection.classList.add("hidden");
  btnTranscribe.disabled = true;
  btnTranscribe.textContent = "Processing...";

  const onProgress = (message: string, progress: number) => {
    progressFill.style.width = `${Math.round(progress * 100)}%`;
    progressMessage.textContent = message;
  };

  try {
    let result: TranscriptionResult;

    if (mode === "server") {
      result = await transcribeOnServer(
        selectedFile,
        useStems.checked,
        whisperModel.value,
        onProgress
      );
    } else {
      result = await transcribeInBrowser(selectedFile, onProgress);
    }

    currentResult = result;
    renderResults(result);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Transcription failed";
    errorEl.textContent = msg;
    errorEl.classList.add("visible");
    progressSection.classList.add("hidden");
  } finally {
    btnTranscribe.disabled = false;
    btnTranscribe.textContent = "Transcribe";
    btnTranscribe.classList.remove("disabled");
  }
});

// ── Results rendering ──

function renderResults(result: TranscriptionResult) {
  progressSection.classList.add("hidden");
  resultsSection.classList.remove("hidden");

  // Meta info
  const parts: string[] = [];
  if (result.language) parts.push(`Language: ${result.language}`);
  parts.push(`${result.processing_time}s`);
  if (result.used_stem_separation) parts.push("Demucs + Whisper");
  else parts.push("Whisper only");
  resultsMeta.textContent = parts.join(" · ");

  // Full text
  fullText.textContent = result.full_text;

  // Timed lyrics
  lyricsContainer.innerHTML = "";
  for (const seg of result.segments) {
    const line = document.createElement("div");
    line.className = "lyric-line";
    line.dataset.start = String(seg.start);
    line.dataset.end = String(seg.end);

    const time = document.createElement("span");
    time.className = "lyric-time";
    time.textContent = formatTime(seg.start);

    const text = document.createElement("span");
    text.className = "lyric-text";
    text.textContent = seg.text;

    line.appendChild(time);
    line.appendChild(text);

    // Click to seek
    line.addEventListener("click", () => {
      audioPlayer.currentTime = seg.start;
      audioPlayer.play();
    });

    lyricsContainer.appendChild(line);
  }
}

// ── Audio sync ──

audioPlayer.addEventListener("timeupdate", () => {
  const t = audioPlayer.currentTime;
  const lines = lyricsContainer.querySelectorAll(".lyric-line");

  for (const line of lines) {
    const el = line as HTMLElement;
    const start = parseFloat(el.dataset.start || "0");
    const end = parseFloat(el.dataset.end || "0");
    const active = t >= start && t < end;
    el.classList.toggle("active", active);

    if (active) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }
});

// ── Export ──

document.querySelectorAll(".btn-export").forEach((btn) => {
  btn.addEventListener("click", () => {
    if (!currentResult) return;
    const format = (btn as HTMLElement).dataset.format;
    const baseName = selectedFile?.name.replace(/\.[^.]+$/, "") || "transcription";

    switch (format) {
      case "txt":
        downloadFile(exportTxt(currentResult.segments), `${baseName}.txt`, "text/plain");
        break;
      case "srt":
        downloadFile(exportSrt(currentResult.segments), `${baseName}.srt`, "text/plain");
        break;
      case "lrc":
        downloadFile(exportLrc(currentResult.segments), `${baseName}.lrc`, "text/plain");
        break;
    }
  });
});

// ── Helpers ──

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}
