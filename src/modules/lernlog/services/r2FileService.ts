import { StoredFileRef } from '../types/lernlog';
import { createId } from '../utils/studentCode';

const IDB_NAME = 'hbs_lernlog_files_v1';
const IDB_STORE = 'files';

function openFilesDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function putBlobInIndexedDb(id: string, blob: Blob): Promise<void> {
  const db = await openFilesDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    tx.objectStore(IDB_STORE).put({ id, blob, savedAt: Date.now() });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function getBlobFromIndexedDb(id: string): Promise<Blob | null> {
  const db = await openFilesDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readonly');
    const req = tx.objectStore(IDB_STORE).get(id);
    req.onsuccess = () => resolve(req.result?.blob ?? null);
    req.onerror = () => reject(req.error);
  });
}

async function deleteBlobFromIndexedDb(id: string): Promise<void> {
  const db = await openFilesDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    tx.objectStore(IDB_STORE).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

function sanitizeFileName(name: string): string {
  return (name || 'datei')
    .replace(/ä/gi, 'ae')
    .replace(/ö/gi, 'oe')
    .replace(/ü/gi, 'ue')
    .replace(/ß/gi, 'ss')
    .replace(/[^a-zA-Z0-9._-]/g, '_');
}

let cachedR2Available: boolean | null = null;

export async function checkR2Availability(): Promise<boolean> {
  if (cachedR2Available !== null) return cachedR2Available;
  try {
    const res = await fetch('/api/r2-presign', { method: 'GET' });
    if (!res.ok) {
      cachedR2Available = false;
      return false;
    }
    const data = await res.json();
    cachedR2Available = Boolean(data?.configured);
    return cachedR2Available;
  } catch {
    cachedR2Available = false;
    return false;
  }
}

export async function uploadLernLogFile(
  file: File,
  scope: 'materials' | 'submissions' | 'solutions',
  onProgress?: (percent: number) => void
): Promise<StoredFileRef> {
  const fileId = createId('file');
  const safeName = sanitizeFileName(file.name);
  const targetKey = `lernlog/${scope}/${Date.now()}_${fileId}_${safeName}`;
  const mimeType = file.type || 'application/octet-stream';

  const r2Ready = await checkR2Availability();

  if (r2Ready) {
    try {
      const presignRes = await fetch('/api/r2-presign', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'upload',
          key: targetKey,
          contentType: mimeType,
          fileSize: file.size,
        }),
      });

      if (presignRes.ok) {
        const { uploadUrl, key } = await presignRes.json();
        await new Promise<void>((resolve, reject) => {
          const xhr = new XMLHttpRequest();
          xhr.open('PUT', uploadUrl, true);
          xhr.setRequestHeader('Content-Type', mimeType);
          if (xhr.upload && onProgress) {
            xhr.upload.onprogress = (ev) => {
              if (ev.lengthComputable) {
                onProgress(Math.round((ev.loaded / ev.total) * 100));
              }
            };
          }
          xhr.onload = () => {
            if (xhr.status >= 200 && xhr.status < 300) resolve();
            else reject(new Error(`R2 Upload Status ${xhr.status}`));
          };
          xhr.onerror = () => reject(new Error('R2 Netzwerkfehler'));
          xhr.send(file);
        });

        onProgress?.(100);
        return {
          id: fileId,
          name: file.name,
          mimeType,
          size: file.size,
          storage: 'r2',
          key,
        };
      }
    } catch (err) {
      console.warn('R2 Upload fehlgeschlagen, nutze lokalen IndexedDB-Fallback:', err);
    }
  }

  // Fallback: IndexedDB (funktioniert immer offline/lokal ohne Server)
  onProgress?.(40);
  await putBlobInIndexedDb(fileId, file);
  onProgress?.(100);

  return {
    id: fileId,
    name: file.name,
    mimeType,
    size: file.size,
    storage: 'indexeddb',
  };
}

export async function resolveLernLogFileUrl(fileRef: StoredFileRef): Promise<string | null> {
  if (fileRef.storage === 'external' && fileRef.url) {
    return fileRef.url;
  }

  if (fileRef.storage === 'r2' && fileRef.key) {
    const res = await fetch('/api/r2-presign', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'download', key: fileRef.key }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data?.downloadUrl || null;
  }

  if (fileRef.storage === 'indexeddb') {
    const blob = await getBlobFromIndexedDb(fileRef.id);
    if (!blob) return null;
    return URL.createObjectURL(blob);
  }

  return null;
}

export async function deleteLernLogFile(fileRef: StoredFileRef): Promise<void> {
  if (fileRef.storage === 'r2' && fileRef.key) {
    await fetch('/api/r2-delete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key: fileRef.key }),
    }).catch(() => undefined);
    return;
  }

  if (fileRef.storage === 'indexeddb') {
    await deleteBlobFromIndexedDb(fileRef.id).catch(() => undefined);
  }
}
