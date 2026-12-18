import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { HttpError } from "./api";

const maxBytes = 8 * 1024 * 1024;
const extensions: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/pdf": "pdf",
};
const contentTypes: Record<string, string> = {
  jpg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  pdf: "application/pdf",
};

function storageRoot() {
  return process.env.STORAGE_DIR || path.join(process.cwd(), "data", "uploads");
}

export function isOwnedUploadUrl(userId: string, url: string, imagesOnly = false) {
  const match = /^\/api\/uploads\/([^/]+)\/([a-f0-9-]+)\.(jpg|png|webp|pdf)$/.exec(url);
  return Boolean(match && match[1] === userId && (!imagesOnly || match[3] !== "pdf"));
}

export async function saveUpload(userId: string, file: File) {
  if (file.size > maxBytes) throw new HttpError(400, "Bestand is groter dan 8 MB");
  const extension = extensions[file.type];
  if (!extension) throw new HttpError(400, "Alleen JPG, PNG, WebP en PDF zijn toegestaan");
  const directory = path.join(/*turbopackIgnore: true*/ storageRoot(), userId);
  await mkdir(directory, { recursive: true });
  const filename = `${randomUUID()}.${extension}`;
  await writeFile(path.join(/*turbopackIgnore: true*/ directory, filename), Buffer.from(await file.arrayBuffer()), { flag: "wx" });
  return `/api/uploads/${userId}/${filename}`;
}

export async function readUpload(userId: string, ownerId: string, filename: string) {
  if (ownerId !== userId || !/^[a-f0-9-]+\.(jpg|png|webp|pdf)$/.test(filename)) {
    throw new HttpError(404, "Bestand niet gevonden");
  }
  const extension = filename.split(".").pop() || "";
  try {
    const data = await readFile(path.join(/*turbopackIgnore: true*/ storageRoot(), ownerId, filename));
    return { data, contentType: contentTypes[extension] };
  } catch {
    throw new HttpError(404, "Bestand niet gevonden");
  }
}
