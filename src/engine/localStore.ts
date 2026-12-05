import { MediaAsset, MediaKind, ProjectState, SavedProjectRecord } from '../types/editor';

const DB_NAME = 'cinecut_local_studio_db';
const DB_VERSION = 1;
const PROJECTS_STORE = 'projects';
const MEDIA_STORE = 'media_blobs';

export const MAX_LOCAL_STORAGE_BYTES = 3 * 1024 * 1024 * 1024; // 3 GB cap
export const ROLLING_EVICT_TARGET_BYTES = 1 * 1024 * 1024 * 1024; // Delete 1 GB rolling oldest

interface StoredMediaRecord {
  id: string;
  name: string;
  kind: MediaKind;
  blob: Blob;
  sizeBytes?: number;
  duration: number;
  waveform?: number[];
  isVoiceover?: boolean;
  savedAt: number;
}

export interface StorageEvictionResult {
  evictedCount: number;
  freedBytes: number;
  totalBytes: number;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(PROJECTS_STORE)) {
        db.createObjectStore(PROJECTS_STORE, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(MEDIA_STORE)) {
        db.createObjectStore(MEDIA_STORE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function estimateJsonSize(obj: unknown): number {
  try {
    return new Blob([JSON.stringify(obj)]).size;
  } catch {
    return 4096;
  }
}

export async function enforceRollingStorageQuota(
  protectedIds: string[] = []
): Promise<StorageEvictionResult> {
  try {
    const db = await openDb();
    const [mediaRecords, projectRecords] = await Promise.all([
      new Promise<StoredMediaRecord[]>((resolve, reject) => {
        const tx = db.transaction(MEDIA_STORE, 'readonly');
        const req = tx.objectStore(MEDIA_STORE).getAll();
        req.onsuccess = () => resolve((req.result as StoredMediaRecord[]) || []);
        req.onerror = () => reject(req.error);
      }),
      new Promise<SavedProjectRecord[]>((resolve, reject) => {
        const tx = db.transaction(PROJECTS_STORE, 'readonly');
        const req = tx.objectStore(PROJECTS_STORE).getAll();
        req.onsuccess = () => resolve((req.result as SavedProjectRecord[]) || []);
        req.onerror = () => reject(req.error);
      }),
    ]);

    type Entry = {
      store: typeof MEDIA_STORE | typeof PROJECTS_STORE;
      id: string;
      sizeBytes: number;
      timestamp: number;
    };

    const entries: Entry[] = [];
    let totalBytes = 0;

    for (const m of mediaRecords) {
      const sz = m.sizeBytes ?? (m.blob ? m.blob.size : 0);
      totalBytes += sz;
      entries.push({ store: MEDIA_STORE, id: m.id, sizeBytes: sz, timestamp: m.savedAt || 0 });
    }
    for (const p of projectRecords) {
      const sz = p.sizeBytes ?? estimateJsonSize(p);
      totalBytes += sz;
      entries.push({ store: PROJECTS_STORE, id: p.id, sizeBytes: sz, timestamp: p.updatedAt || 0 });
    }

    if (totalBytes <= MAX_LOCAL_STORAGE_BYTES) {
      return { evictedCount: 0, freedBytes: 0, totalBytes };
    }

    const protectedSet = new Set(protectedIds);
    // Sort oldest-first for FIFO rolling cleanup (cuốn chiếu 1GB)
    const evictable = entries
      .filter((e) => !protectedSet.has(e.id))
      .sort((a, b) => a.timestamp - b.timestamp);

    let freedBytes = 0;
    let evictedCount = 0;
    const toDeleteMedia: string[] = [];
    const toDeleteProjects: string[] = [];

    for (const item of evictable) {
      if (freedBytes >= ROLLING_EVICT_TARGET_BYTES) break;
      if (item.store === MEDIA_STORE) toDeleteMedia.push(item.id);
      else toDeleteProjects.push(item.id);
      freedBytes += item.sizeBytes;
      evictedCount++;
    }

    if (toDeleteMedia.length > 0) {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(MEDIA_STORE, 'readwrite');
        const store = tx.objectStore(MEDIA_STORE);
        for (const id of toDeleteMedia) store.delete(id);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    }

    if (toDeleteProjects.length > 0) {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(PROJECTS_STORE, 'readwrite');
        const store = tx.objectStore(PROJECTS_STORE);
        for (const id of toDeleteProjects) store.delete(id);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    }

    return {
      evictedCount,
      freedBytes,
      totalBytes: Math.max(0, totalBytes - freedBytes),
    };
  } catch {
    return { evictedCount: 0, freedBytes: 0, totalBytes: 0 };
  }
}

export async function getLocalStorageUsageBytes(): Promise<number> {
  const res = await enforceRollingStorageQuota([]);
  return res.totalBytes;
}

export async function saveProjectLocal(
  project: ProjectState,
  isAutoBackup: boolean
): Promise<{ record: SavedProjectRecord; eviction: StorageEvictionResult }> {
  const duration = project.clips.reduce((max, c) => Math.max(max, c.startTime + c.duration), 0);

  let recordId = isAutoBackup ? 'auto-backup-latest' : project.id;
  let effectiveAutoBackup = isAutoBackup;

  try {
    const db = await openDb();
    const existingList = await new Promise<SavedProjectRecord[]>((resolve, reject) => {
      const tx = db.transaction(PROJECTS_STORE, 'readonly');
      const req = tx.objectStore(PROJECTS_STORE).getAll();
      req.onsuccess = () => resolve((req.result as SavedProjectRecord[]) || []);
      req.onerror = () => reject(req.error);
    });

    if (isAutoBackup) {
      // If this project was already saved manually, overwrite that same project slot directly
      const existingManual = existingList.find((r) => r.id === project.id);
      if (existingManual) {
        recordId = existingManual.id;
        effectiveAutoBackup = false;
      }
    }

    const baseRecord: SavedProjectRecord = {
      id: recordId,
      name: project.name,
      updatedAt: Date.now(),
      isAutoBackup: effectiveAutoBackup,
      duration,
      clipCount: project.clips.length,
      project,
    };
    const record: SavedProjectRecord = {
      ...baseRecord,
      sizeBytes: estimateJsonSize(baseRecord),
    };

    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(PROJECTS_STORE, 'readwrite');
      const store = tx.objectStore(PROJECTS_STORE);

      // Remove any legacy duplicate auto-backup entries so only ONE auto-backup file ever exists
      for (const item of existingList) {
        if (item.isAutoBackup && item.id !== recordId) {
          store.delete(item.id);
        }
      }

      store.put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });

    const eviction = await enforceRollingStorageQuota([record.id, 'auto-backup-latest', project.id]);
    return { record, eviction };
  } catch {
    const baseRecord: SavedProjectRecord = {
      id: recordId,
      name: project.name,
      updatedAt: Date.now(),
      isAutoBackup: effectiveAutoBackup,
      duration,
      clipCount: project.clips.length,
      project,
    };
    const record: SavedProjectRecord = {
      ...baseRecord,
      sizeBytes: estimateJsonSize(baseRecord),
    };
    try {
      const key = isAutoBackup ? 'cinecut_autobackup' : `cinecut_proj_${record.id}`;
      localStorage.setItem(key, JSON.stringify(record));
    } catch {
      // Storage full fallback ignored gracefully
    }
    const eviction = await enforceRollingStorageQuota([record.id, 'auto-backup-latest', project.id]);
    return { record, eviction };
  }
}

export async function listSavedProjects(): Promise<SavedProjectRecord[]> {
  try {
    const db = await openDb();
    const list = await new Promise<SavedProjectRecord[]>((resolve, reject) => {
      const tx = db.transaction(PROJECTS_STORE, 'readonly');
      const req = tx.objectStore(PROJECTS_STORE).getAll();
      req.onsuccess = () => resolve((req.result as SavedProjectRecord[]) || []);
      req.onerror = () => reject(req.error);
    });
    return list.sort((a, b) => b.updatedAt - a.updatedAt);
  } catch {
    return [];
  }
}

export async function deleteSavedProject(id: string): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(PROJECTS_STORE, 'readwrite');
      tx.objectStore(PROJECTS_STORE).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore cleanly
  }
}

export async function saveLocalMediaBlob(
  asset: MediaAsset,
  blob: Blob,
  protectedIds: string[] = []
): Promise<StorageEvictionResult> {
  try {
    const db = await openDb();
    const record: StoredMediaRecord = {
      id: asset.id,
      name: asset.name,
      kind: asset.kind,
      blob,
      sizeBytes: blob.size,
      duration: asset.duration,
      waveform: asset.waveform,
      isVoiceover: asset.isVoiceover,
      savedAt: Date.now(),
    };
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(MEDIA_STORE, 'readwrite');
      tx.objectStore(MEDIA_STORE).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    return await enforceRollingStorageQuota([asset.id, 'auto-backup-latest', ...protectedIds]);
  } catch {
    return { evictedCount: 0, freedBytes: 0, totalBytes: 0 };
  }
}

export async function loadAllLocalMediaAssets(): Promise<MediaAsset[]> {
  try {
    const db = await openDb();
    const records = await new Promise<StoredMediaRecord[]>((resolve, reject) => {
      const tx = db.transaction(MEDIA_STORE, 'readonly');
      const req = tx.objectStore(MEDIA_STORE).getAll();
      req.onsuccess = () => resolve((req.result as StoredMediaRecord[]) || []);
      req.onerror = () => reject(req.error);
    });
    return records
      .sort((a, b) => b.savedAt - a.savedAt)
      .map((rec) => ({
        id: rec.id,
        name: rec.name,
        kind: rec.kind,
        url: URL.createObjectURL(rec.blob),
        duration: rec.duration,
        waveform: rec.waveform,
        isVoiceover: rec.isVoiceover,
      }));
  } catch {
    return [];
  }
}

export async function clearLocalMediaCache(): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(MEDIA_STORE, 'readwrite');
      tx.objectStore(MEDIA_STORE).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore cleanup errors gracefully
  }
}
