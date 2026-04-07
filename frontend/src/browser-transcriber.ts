import { TranscriptionResult, TranscriptSegment, ProgressCallback } from "./types";

let pipeline: any = null;

export async function transcribeInBrowser(
  file: File,
  onProgress: ProgressCallback
): Promise<TranscriptionResult> {
  const startTime = performance.now();

  onProgress("Loading Whisper model in browser...", 0.05);

  // Dynamic import — only loads transformers.js when browser mode is used
  const { pipeline: createPipeline } = await import("@huggingface/transformers");

  if (!pipeline) {
    onProgress("Downloading model (first time only)...", 0.1);
    pipeline = await createPipeline(
      "automatic-speech-recognition",
      "onnx-community/whisper-small",
      {
        dtype: "q4",
        device: "wasm",
      }
    );
  }

  onProgress("Decoding audio...", 0.3);

  const arrayBuffer = await file.arrayBuffer();
  const audioCtx = new OfflineAudioContext(1, 1, 16000);
  const audioBuffer = await audioCtx.decodeAudioData(arrayBuffer);

  // Resample to 16kHz mono
  const offlineCtx = new OfflineAudioContext(1, audioBuffer.duration * 16000, 16000);
  const source = offlineCtx.createBufferSource();
  source.buffer = audioBuffer;
  source.connect(offlineCtx.destination);
  source.start();
  const resampled = await offlineCtx.startRendering();
  const audioData = resampled.getChannelData(0);

  onProgress("Transcribing (this may take a while)...", 0.4);

  const result = await pipeline(audioData, {
    return_timestamps: true,
    chunk_length_s: 30,
    stride_length_s: 5,
  });

  onProgress("Processing results...", 0.9);

  const segments: TranscriptSegment[] = (result.chunks || []).map(
    (chunk: { text: string; timestamp: [number, number] }) => ({
      start: Math.round((chunk.timestamp[0] ?? 0) * 100) / 100,
      end: Math.round((chunk.timestamp[1] ?? 0) * 100) / 100,
      text: chunk.text.trim(),
    })
  );

  const full_text = segments.map((s) => s.text).join(" ");
  const processingTime = Math.round((performance.now() - startTime) / 1000 * 100) / 100;

  onProgress("Done!", 1.0);

  return {
    segments,
    full_text,
    language: "",
    duration: segments.length > 0 ? segments[segments.length - 1].end : 0,
    used_stem_separation: false,
    processing_time: processingTime,
  };
}
