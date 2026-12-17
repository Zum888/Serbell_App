export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
export const MIN_READABLE_SIDE = 480;

export type UploadCheck =
  | { ok: true; kind: "foto" | "pdf" }
  | { ok: false; reason: "tipo" | "tamano" | "ilegible"; message: string };

/** Checks we can make for real before any OCR: file type, size, and whether a photo has enough pixels to read. */
export function checkUpload(file: { type: string; size: number }, dimensions: { width: number; height: number } | null): UploadCheck {
  const isPdf = file.type === "application/pdf";
  const isImage = file.type.startsWith("image/");
  if (!isPdf && !isImage) return { ok: false, reason: "tipo", message: "Solo puedo guardar fotos o PDF." };
  if (file.size > MAX_UPLOAD_BYTES) return { ok: false, reason: "tamano", message: "El archivo pesa más de 10 MB." };
  if (isImage && dimensions && Math.min(dimensions.width, dimensions.height) < MIN_READABLE_SIDE) {
    return { ok: false, reason: "ilegible", message: "La foto es muy pequeña para leerla. Tómala más de cerca y con buena luz." };
  }
  return { ok: true, kind: isPdf ? "pdf" : "foto" };
}
