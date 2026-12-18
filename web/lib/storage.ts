import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { get, put } from "@vercel/blob";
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

function usesBlobStorage() {
  return process.env.STORAGE_DRIVER === "vercel-blob";
}

function blobStoreId() {
  const storeId = process.env.BLOB_STORE_ID;
  if (!storeId) {
    throw new Error("BLOB_STORE_ID ontbreekt voor STORAGE_DRIVER=vercel-blob");
  }
  return storeId;
}

export function isOwnedUploadUrl(userId: string, url: string, imagesOnly = false) {
  const match = /^\/api\/uploads\/([^/]+)\/([a-f0-9-]+)\.(jpg|png|webp|pdf)$/.exec(url);
  return Boolean(match && match[1] === userId && (!imagesOnly || match[3] !== "pdf"));
}

export async function saveUpload(userId: string, file: File) {
  if (file.size > maxBytes) throw new HttpError(400, "Bestand is groter dan 8 MB");
  const extension = extensions[file.type];
  if (!extension) throw new HttpError(400, "Alleen JPG, PNG, WebP en PDF zijn toegestaan");
  const filename = `${randomUUID()}.${extension}`;
  const data = Buffer.from(await file.arrayBuffer());

  if (usesBlobStorage()) {
    await put(`${userId}/${filename}`, data, {
      access: "private",
      contentType: file.type,
      storeId: blobStoreId(),
      allowOverwrite: false,
      addRandomSuffix: false,
      cacheControlMaxAge: 3600,
    });
  } else {
    const directory = path.join(/*turbopackIgnore: true*/ storageRoot(), userId);
    await mkdir(directory, { recursive: true });
    await writeFile(path.join(/*turbopackIgnore: true*/ directory, filename), data, { flag: "wx" });
  }

  return `/api/uploads/${userId}/${filename}`;
}

export async function readUpload(userId: string, ownerId: string, filename: string) {
  if (ownerId !== userId || !/^[a-f0-9-]+\.(jpg|png|webp|pdf)$/.test(filename)) {
    throw new HttpError(404, "Bestand niet gevonden");
  }
  const extension = filename.split(".").pop() || "";

  if (usesBlobStorage()) {
    const result = await get(`${ownerId}/${filename}`, {
      access: "private",
      storeId: blobStoreId(),
    });
    if (!result || result.statusCode !== 200) {
      throw new HttpError(404, "Bestand niet gevonden");
    }
    const data = Buffer.from(await new Response(result.stream).arrayBuffer());
    return { data, contentType: result.blob.contentType || contentTypes[extension] };
  }

  try {
    const data = await readFile(path.join(/*turbopackIgnore: true*/ storageRoot(), ownerId, filename));
    return { data, contentType: contentTypes[extension] };
  } catch {
    throw new HttpError(404, "Bestand niet gevonden");
  }
}
