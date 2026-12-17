/** Photos of « Publier mon bien »: checked and compressed in the browser, then
 *  uploaded to a private bucket through an address signed by the CRM. The limits
 *  mirror the server's, which enforces them. */
import { supabase } from "./supabase";
import { API_BASE } from "./wehome-api";

export const MAX_PHOTOS = 15;
export const MAX_PHOTO_BYTES = 10 * 1024 * 1024;
export const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const PARALLEL_UPLOADS = 3;
const LONG_SIDE = 2000;
const QUALITY = 0.8;

export type PhotoError = "type" | "size" | "limit" | "rate" | "network" | "server";

export class PhotoUploadError extends Error {
  constructor(public code: PhotoError) {
    super(code);
  }
}

/** The reason a chosen file cannot be sent, if any. */
export function fileProblem(file: File): PhotoError | null {
  if (!PHOTO_TYPES.includes(file.type)) return "type";
  if (file.size > MAX_PHOTO_BYTES) return "size";
  return null;
}

/** At most 2000 px on the long side, JPEG. Keeps the original when it is already
 *  small enough and lighter, or when the browser cannot decode it. */
export async function compressPhoto(file: File): Promise<Blob> {
  try {
    const image = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, LONG_SIDE / Math.max(image.width, image.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(image.width * scale);
    canvas.height = Math.round(image.height * scale);
    const context = canvas.getContext("2d");
    if (!context) return file;
    context.fillStyle = "#fff"; // transparency would turn black in JPEG
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    image.close();
    const blob = await new Promise<Blob | null>((done) =>
      canvas.toBlob(done, "image/jpeg", QUALITY),
    );
    return blob && (scale < 1 || blob.size < file.size) ? blob : file;
  } catch {
    return file;
  }
}

export async function uploadSellerPhoto(session: string, slot: number, photo: Blob): Promise<void> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE}/api/v1/submissions/uploads`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ session, slot, type: photo.type, size: photo.size }),
    });
  } catch {
    throw new PhotoUploadError("network");
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 429) throw new PhotoUploadError("rate");
    const code = data?.code;
    throw new PhotoUploadError(code === "type" || code === "size" || code === "limit" ? code : "server");
  }
  const { error } = await supabase.storage
    .from("submission-photos")
    .uploadToSignedUrl(data.path, data.token, photo, { contentType: photo.type });
  if (error) {
    const text = error.message.toLowerCase();
    if (text.includes("size") || text.includes("too large")) throw new PhotoUploadError("size");
    if (text.includes("mime")) throw new PhotoUploadError("type");
    throw new PhotoUploadError("network");
  }
}

/** Runs the tasks, at most `limit` at a time. */
export async function inParallel(tasks: (() => Promise<void>)[], limit = PARALLEL_UPLOADS) {
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, tasks.length) }, async () => {
      while (next < tasks.length) await tasks[next++]();
    }),
  );
}
