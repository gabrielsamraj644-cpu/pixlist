/**
 * Persistent History storage (browser localStorage).
 *
 * Drafts survive page reloads: listing/details are stored as JSON and
 * photos as capped data URLs (localStorage cannot hold File objects and
 * is quota-limited, so at most 3 photos / ~3.5 MB of data URL per entry
 * are kept; the full session copies re-expand on load). Every operation
 * is guarded — storage failures (quota, privacy mode, corrupted JSON)
 * degrade to session-only behaviour instead of crashing the app.
 */

import type { SessionListing } from "./types";

export const STORAGE_KEY = "pixlist-history-v1";

const MAX_STORED_PHOTOS = 3;
const MAX_PHOTO_DATA_CHARS = 3_500_000;

export interface StoredEntry {
  id: string;
  listing: SessionListing["listing"];
  exportText: string;
  generatedAt: number;
  details?: SessionListing["details"];
  photoDataUrls: string[];
}

/** Serialise stored entries to the JSON persisted in localStorage. */
export function serializeHistory(entries: StoredEntry[]): string {
  return JSON.stringify(entries);
}

function isStoredEntry(value: unknown): value is StoredEntry {
  if (!value || typeof value !== "object") return false;
  const e = value as Record<string, unknown>;
  const listing = e.listing as Record<string, unknown> | undefined;
  return (
    typeof e.id === "string" &&
    typeof e.generatedAt === "number" &&
    typeof e.exportText === "string" &&
    Boolean(listing) &&
    typeof listing?.productName === "string" &&
    Array.isArray(e.photoDataUrls)
  );
}

/** Parse persisted JSON. Malformed input yields [] (never throws). */
export function parseStoredHistory(
  json: string | null | undefined,
): StoredEntry[] {
  if (!json) return [];
  try {
    const parsed: unknown = JSON.parse(json);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isStoredEntry).map((entry) => ({
      ...entry,
      photoDataUrls: entry.photoDataUrls.filter(
        (url): url is string => typeof url === "string",
      ),
    }));
  } catch {
    return [];
  }
}

/** Browser-only: read a File as a data URL for storage. */
export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (typeof FileReader === "undefined") {
      reject(new Error("FileReader unavailable"));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error("Read failed"));
    reader.readAsDataURL(file);
  });
}

/** Revive a File from a stored data URL (works in browsers and Node >= 18). */
export async function dataUrlToFile(
  dataUrl: string,
  name: string,
): Promise<File> {
  const response = await fetch(dataUrl);
  const blob = await response.blob();
  return new File([blob], name, { type: blob.type || "image/jpeg" });
}

/** Convert a session entry into its storable form (photos capped). */
export async function entryToStored(
  entry: SessionListing,
): Promise<StoredEntry> {
  const photoDataUrls: string[] = [];
  let totalChars = 0;
  for (const file of entry.files.slice(0, MAX_STORED_PHOTOS)) {
    try {
      const dataUrl = await fileToDataUrl(file);
      if (totalChars + dataUrl.length > MAX_PHOTO_DATA_CHARS) break;
      totalChars += dataUrl.length;
      photoDataUrls.push(dataUrl);
    } catch {
      // Skip unreadable photos; the text draft still persists.
    }
  }
  return {
    id: entry.id,
    listing: entry.listing,
    exportText: entry.exportText,
    generatedAt: entry.generatedAt,
    details: entry.details,
    photoDataUrls,
  };
}

/** Revive a stored entry back into a session listing (null on failure). */
export async function storedToEntry(
  stored: StoredEntry,
): Promise<SessionListing | null> {
  try {
    const files: File[] = [];
    for (const [index, dataUrl] of stored.photoDataUrls.entries()) {
      try {
        files.push(await dataUrlToFile(dataUrl, `photo-${index + 1}.jpg`));
      } catch {
        // Skip a single broken photo; keep the rest of the draft.
      }
    }
    return {
      id: stored.id,
      listing: stored.listing,
      exportText: stored.exportText,
      generatedAt: stored.generatedAt,
      details: stored.details,
      files,
      imageSrcs: stored.photoDataUrls,
    };
  } catch {
    return null;
  }
}
