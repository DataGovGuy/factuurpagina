import { randomUUID } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { del, get, put } from "@vercel/blob";
import { HttpError } from "./errors";

/**
 * Upload-opslag, gescoped op organisatie (tenant) zodat leden van dezelfde
 * organisatie bestanden delen en organisaties strikt gescheiden blijven.
 *
 * Legacy: uploads van vóór de organisatielaag staan onder een userId-prefix.
 * Die blijven leesbaar voor de oorspronkelijke uploader via de fallback in
 * readUpload/isOwnedUploadUrl. Nieuwe uploads gebruiken altijd de
 * organizationId-prefix.
 */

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

export type StorageActor = { userId: string; organizationId: string };

function isValidFilename(filename: string) {
  return /^[a-f0-9-]+\.(jpg|png|webp|pdf)$/.test(filename);
}

/** Mag deze actor deze upload-URL gebruiken (eigen organisatie, of legacy eigen bestand)? */
export function isOwnedUploadUrl(actor: StorageActor, url: string, imagesOnly = false) {
  const match = /^\/api\/uploads\/([^/]+)\/([a-f0-9-]+)\.(jpg|png|webp|pdf)$/.exec(url);
  if (!match) return false;
  const ownerKey = match[1];
  const allowed = ownerKey === actor.organizationId || ownerKey === actor.userId;
  return Boolean(allowed && (!imagesOnly || match[3] !== "pdf"));
}

export async function saveUpload(actor: StorageActor, file: File) {
  if (file.size > maxBytes) throw new HttpError(400, "Bestand is groter dan 8 MB");
  const extension = extensions[file.type];
  if (!extension) throw new HttpError(400, "Alleen JPG, PNG, WebP en PDF zijn toegestaan");
  const filename = `${randomUUID()}.${extension}`;
  const data = Buffer.from(await file.arrayBuffer());
  const ownerKey = actor.organizationId;

  if (usesBlobStorage()) {
    await put(`${ownerKey}/${filename}`, data, {
      access: "private",
      contentType: file.type,
      storeId: blobStoreId(),
      allowOverwrite: false,
      addRandomSuffix: false,
      cacheControlMaxAge: 3600,
    });
  } else {
    const directory = path.join(/*turbopackIgnore: true*/ storageRoot(), ownerKey);
    await mkdir(directory, { recursive: true });
    await writeFile(path.join(/*turbopackIgnore: true*/ directory, filename), data, { flag: "wx" });
  }

  return `/api/uploads/${ownerKey}/${filename}`;
}

export async function readUpload(actor: StorageActor, ownerKey: string, filename: string) {
  const allowed = ownerKey === actor.organizationId || ownerKey === actor.userId;
  if (!allowed || !isValidFilename(filename)) {
    throw new HttpError(404, "Bestand niet gevonden");
  }
  const extension = filename.split(".").pop() || "";

  if (usesBlobStorage()) {
    const result = await get(`${ownerKey}/${filename}`, {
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
    const data = await readFile(path.join(/*turbopackIgnore: true*/ storageRoot(), ownerKey, filename));
    return { data, contentType: contentTypes[extension] };
  } catch {
    throw new HttpError(404, "Bestand niet gevonden");
  }
}

/**
 * Verwijdert een upload. Alleen bestanden onder de eigen organisatie-prefix
 * (of legacy eigen userId-prefix) mogen worden verwijderd.
 */
export async function deleteUpload(actor: StorageActor, url: string) {
  const match = /^\/api\/uploads\/([^/]+)\/([a-f0-9-]+\.(?:jpg|png|webp|pdf))$/.exec(url);
  if (!match) throw new HttpError(400, "Ongeldige bestands-URL");
  const [, ownerKey, filename] = match;
  if (ownerKey !== actor.organizationId && ownerKey !== actor.userId) {
    throw new HttpError(403, "Je kunt alleen eigen bestanden verwijderen");
  }

  if (usesBlobStorage()) {
    await del(`${ownerKey}/${filename}`, { storeId: blobStoreId() });
    return;
  }

  await rm(path.join(/* turbopackIgnore: true */ storageRoot(), ownerKey, filename), { force: true });
}
