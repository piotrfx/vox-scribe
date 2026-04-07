import { TranscriptionResult, ProgressCallback } from "./types";

export async function transcribeOnServer(
  file: File,
  useStems: boolean,
  whisperModel: string,
  onProgress: ProgressCallback
): Promise<TranscriptionResult> {
  onProgress("Uploading file...", 0.02);

  const formData = new FormData();
  formData.append("file", file);
  formData.append("use_stems", String(useStems));
  formData.append("whisper_model", whisperModel);

  const res = await fetch("/api/transcribe", { method: "POST", body: formData });
  if (!res.ok) throw new Error(`Upload failed: ${res.statusText}`);

  const { job_id } = await res.json();
  onProgress("Processing...", 0.05);

  return new Promise((resolve, reject) => {
    const evtSource = new EventSource(`/api/transcribe/${job_id}/stream`);

    evtSource.addEventListener("progress", (e) => {
      const data = JSON.parse(e.data);
      onProgress(data.message, data.progress);
    });

    evtSource.addEventListener("result", (e) => {
      evtSource.close();
      resolve(JSON.parse(e.data));
    });

    evtSource.addEventListener("error", (e) => {
      evtSource.close();
      if (e instanceof MessageEvent) {
        const data = JSON.parse(e.data);
        reject(new Error(data.error));
      } else {
        reject(new Error("Connection to server lost"));
      }
    });
  });
}
