import { randomUUID } from "crypto";

export type SupportedDocumentMime =
  | "application/pdf"
  | "image/jpeg"
  | "image/png"
  | "image/webp";

export interface ValidatedFile {
  bytes: Buffer;
  mimeType: SupportedDocumentMime;
  safeFilename: string;
  originalFilename: string;
  sizeBytes: number;
}

function matchesMagicBytes(buf: Buffer, mime: SupportedDocumentMime): boolean {
  if (buf.length < 4) return false;
  if (mime === "application/pdf") {
    return buf.subarray(0, 5).toString("ascii") === "%PDF-";
  }
  if (mime === "image/jpeg") {
    return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (mime === "image/png") {
    return (
      buf.length >= 8 &&
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47 &&
      buf[4] === 0x0d &&
      buf[5] === 0x0a &&
      buf[6] === 0x1a &&
      buf[7] === 0x0a
    );
  }
  if (mime === "image/webp") {
    return (
      buf.length >= 12 &&
      buf.subarray(0, 4).toString("ascii") === "RIFF" &&
      buf.subarray(8, 12).toString("ascii") === "WEBP"
    );
  }
  return false;
}

export async function validateUploadedFileBytes(
  file: File,
  allowedMimes: readonly SupportedDocumentMime[],
  maxBytes: number
): Promise<ValidatedFile> {
  if (!file || !(file instanceof File)) {
    throw new Error("A valid file is required.");
  }
  if (file.size <= 0 || file.size > maxBytes) {
    const maxMb = Math.round((maxBytes / (1024 * 1024)) * 10) / 10;
    throw new Error(`File size must be between 1 byte and ${maxMb} MB.`);
  }
  const declared = file.type as SupportedDocumentMime;
  if (!allowedMimes.includes(declared)) {
    throw new Error(`Unsupported file type (${file.type || "unknown"}). Allowed: ${allowedMimes.join(", ")}`);
  }

  const bytes = Buffer.from(await file.arrayBuffer());
  if (bytes.length === 0 || bytes.length > maxBytes) {
    throw new Error("Uploaded file buffer size is invalid.");
  }
  if (!matchesMagicBytes(bytes, declared)) {
    throw new Error(`File content signature does not match declared MIME type (${declared}).`);
  }

  const originalFilename = (file.name || "document").trim().slice(0, 120);
  const safeFilename = originalFilename.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 64) || "document";

  return {
    bytes,
    mimeType: declared,
    safeFilename,
    originalFilename,
    sizeBytes: bytes.length,
  };
}

export function buildUniqueObjectPath(prefix: string, safeFilename: string): string {
  const month = new Date().toISOString().slice(0, 7);
  const cleanPrefix = prefix.replace(/^\/+|\/+$/g, "");
  return `${cleanPrefix}/${month}/${randomUUID()}-${safeFilename}`;
}
