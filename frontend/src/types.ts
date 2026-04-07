export interface TranscriptSegment {
  start: number;
  end: number;
  text: string;
}

export interface TranscriptionResult {
  segments: TranscriptSegment[];
  full_text: string;
  language: string;
  duration: number;
  used_stem_separation: boolean;
  processing_time: number;
}

export type TranscribeMode = "server" | "browser";

export type ProgressCallback = (message: string, progress: number) => void;
