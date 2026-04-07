import { TranscriptSegment } from "./types";

function pad(n: number, digits: number): string {
  return String(Math.floor(n)).padStart(digits, "0");
}

function formatSrtTime(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  const ms = Math.round((seconds % 1) * 1000);
  return `${pad(h, 2)}:${pad(m, 2)}:${pad(s, 2)},${pad(ms, 3)}`;
}

function formatLrcTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${pad(m, 2)}:${s.toFixed(2).padStart(5, "0")}`;
}

export function exportTxt(segments: TranscriptSegment[]): string {
  return segments.map((s) => s.text).join("\n");
}

export function exportSrt(segments: TranscriptSegment[]): string {
  return segments
    .map(
      (s, i) =>
        `${i + 1}\n${formatSrtTime(s.start)} --> ${formatSrtTime(s.end)}\n${s.text}\n`
    )
    .join("\n");
}

export function exportLrc(segments: TranscriptSegment[]): string {
  return segments.map((s) => `[${formatLrcTime(s.start)}]${s.text}`).join("\n");
}

export function downloadFile(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
