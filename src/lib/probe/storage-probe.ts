// Measures what the browser lets this site store: reported quota, then real writes.

export type StorageInfo = {
  quota: number | null;
  usage: number | null;
  persisted: boolean | null;
  opfs: boolean;
  indexedDb: boolean;
  deviceMemory: number | null;
  cores: number | null;
  installed: boolean;
  userAgent: string;
};

export type WriteKind = "opfs" | "idb";

export type WriteResult = {
  kind: WriteKind;
  target: number;
  written: number;
  ms: number;
  error: string | null;
  usageAfter: number | null;
  quotaAfter: number | null;
};

const CHUNK = 8 * 2 ** 20;
const CHUNKS_PER_FILE = 4;
const DIR = "probe-write";
const DB = "probe-write";

async function estimate(): Promise<{ quota: number | null; usage: number | null }> {
  try {
    const e = await navigator.storage.estimate();
    return { quota: e.quota ?? null, usage: e.usage ?? null };
  } catch {
    return { quota: null, usage: null };
  }
}

export async function storageInfo(): Promise<StorageInfo> {
  const { quota, usage } = await estimate();
  let persisted: boolean | null = null;
  let opfs = false;
  try {
    persisted = await navigator.storage.persisted();
  } catch {
    /* not supported */
  }
  try {
    await navigator.storage.getDirectory();
    opfs = true;
  } catch {
    /* not supported */
  }
  const nav = navigator as Navigator & { deviceMemory?: number };
  return {
    quota,
    usage,
    persisted,
    opfs,
    indexedDb: typeof indexedDB !== "undefined",
    deviceMemory: nav.deviceMemory ?? null,
    cores: navigator.hardwareConcurrency ?? null,
    installed: window.matchMedia("(display-mode: standalone)").matches,
    userAgent: navigator.userAgent,
  };
}

export async function requestPersist(): Promise<boolean> {
  try {
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}

function randomChunk(): Uint8Array<ArrayBuffer> {
  const buf = new Uint8Array(new ArrayBuffer(CHUNK));
  for (let i = 0; i < CHUNK; i += 65536) crypto.getRandomValues(buf.subarray(i, i + 65536));
  return buf;
}

function message(e: unknown): string {
  return e instanceof Error ? `${e.name}: ${e.message}` : String(e);
}

function idbRequest<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("IndexedDB request failed"));
  });
}

function idbPut(db: IDBDatabase, key: number, value: Blob): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction("chunks", "readwrite");
    tx.objectStore("chunks").put(value, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("IndexedDB write failed"));
    tx.onabort = () => reject(tx.error ?? new Error("IndexedDB write aborted"));
  });
}

/**
 * Writes random data until `target` bytes are stored or the browser refuses, then deletes it.
 * OPFS data is split into 32 MB files, close to how cached photos would be stored.
 */
export async function writeTest(
  kind: WriteKind,
  target: number,
  onProgress: (written: number) => void,
  signal: AbortSignal,
): Promise<WriteResult> {
  const chunk = randomChunk();
  const res: WriteResult = {
    kind,
    target,
    written: 0,
    ms: 0,
    error: null,
    usageAfter: null,
    quotaAfter: null,
  };
  const start = performance.now();
  let db: IDBDatabase | null = null;
  let root: FileSystemDirectoryHandle | null = null;
  try {
    if (kind === "opfs") {
      root = await navigator.storage.getDirectory();
      await root.removeEntry(DIR, { recursive: true }).catch(() => undefined);
      const dir = await root.getDirectoryHandle(DIR, { create: true });
      for (let f = 0; res.written < target && !signal.aborted; f++) {
        const handle = await dir.getFileHandle(`f${f}`, { create: true });
        const w = await handle.createWritable();
        let inFile = 0;
        for (let c = 0; c < CHUNKS_PER_FILE && res.written + inFile < target; c++) {
          await w.write(chunk);
          inFile += CHUNK;
        }
        await w.close();
        res.written += inFile;
        onProgress(res.written);
      }
    } else {
      await idbRequest(indexedDB.deleteDatabase(DB)).catch(() => undefined);
      const open = indexedDB.open(DB, 1);
      open.onupgradeneeded = () => open.result.createObjectStore("chunks");
      db = await idbRequest(open);
      for (let i = 0; res.written < target && !signal.aborted; i++) {
        await idbPut(db, i, new Blob([chunk]));
        res.written += CHUNK;
        onProgress(res.written);
      }
    }
  } catch (e) {
    res.error = message(e);
  }
  res.ms = performance.now() - start;
  const after = await estimate();
  res.usageAfter = after.usage;
  res.quotaAfter = after.quota;
  // Clean up whatever was written.
  try {
    if (root) await root.removeEntry(DIR, { recursive: true });
    if (db) {
      db.close();
      await idbRequest(indexedDB.deleteDatabase(DB));
    }
  } catch {
    /* nothing more to do */
  }
  return res;
}
