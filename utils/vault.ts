export interface VaultEntry {
  name: string;
  kind: 'directory' | 'file';
}

export class VaultAccessError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'VaultAccessError';
  }
}

const databaseName = 'send-to-obsidian';
const objectStoreName = 'handles';
const vaultHandleKey = 'vault-root';

function openHandleDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(databaseName, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(objectStoreName);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Could not open local vault storage.'));
  });
}

export function chooseVaultDirectory(): Promise<FileSystemDirectoryHandle> {
  if (typeof window.showDirectoryPicker !== 'function') {
    return Promise.reject(new VaultAccessError('This Chrome version does not support vault folder access.'));
  }
  return window.showDirectoryPicker({ mode: 'readwrite', id: 'send-to-obsidian-vault' });
}

export async function saveVaultHandle(handle: FileSystemDirectoryHandle): Promise<void> {
  const database = await openHandleDatabase();
  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(objectStoreName, 'readwrite');
    transaction.objectStore(objectStoreName).put(handle, vaultHandleKey);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error ?? new Error('Could not save the selected vault.'));
    transaction.onabort = () => reject(transaction.error ?? new Error('Could not save the selected vault.'));
  }).finally(() => database.close());
}

export async function getSavedVaultHandle(): Promise<FileSystemDirectoryHandle | null> {
  const database = await openHandleDatabase();
  return new Promise<FileSystemDirectoryHandle | null>((resolve, reject) => {
    const transaction = database.transaction(objectStoreName, 'readonly');
    const request = transaction.objectStore(objectStoreName).get(vaultHandleKey);
    let handle: FileSystemDirectoryHandle | undefined;
    request.onsuccess = () => {
      handle = request.result as FileSystemDirectoryHandle | undefined;
    };
    request.onerror = () => reject(request.error ?? new Error('Could not read the saved vault.'));
    transaction.oncomplete = () => resolve(handle ?? null);
    transaction.onerror = () => reject(transaction.error ?? new Error('Could not read the saved vault.'));
  }).finally(() => database.close());
}

export async function hasVaultWritePermission(handle: FileSystemDirectoryHandle): Promise<boolean> {
  return (await handle.queryPermission({ mode: 'readwrite' })) === 'granted';
}

export async function requestVaultWritePermission(handle: FileSystemDirectoryHandle): Promise<boolean> {
  return (await handle.requestPermission({ mode: 'readwrite' })) === 'granted';
}

function pathSegments(path: string, allowRoot: boolean): string[] {
  const normalized = path.replace(/^\/+|\/+$/g, '');
  const segments = normalized ? normalized.split('/') : [];
  if ((!allowRoot && segments.length === 0) || segments.some((segment) => (
    !segment || segment === '.' || segment === '..' || segment.includes('\\')
  ))) {
    throw new VaultAccessError('Choose a valid note inside the selected vault.');
  }
  return segments;
}

async function getDirectoryAtPath(
  root: FileSystemDirectoryHandle,
  path: string,
): Promise<FileSystemDirectoryHandle> {
  const segments = pathSegments(path, true);
  let directory = root;
  for (const segment of segments) {
    directory = await directory.getDirectoryHandle(segment);
  }
  return directory;
}

export async function listVaultEntries(
  root: FileSystemDirectoryHandle,
  path: string,
): Promise<VaultEntry[]> {
  const directory = await getDirectoryAtPath(root, path);
  const entries: VaultEntry[] = [];
  for await (const [name, handle] of directory.entries()) {
    entries.push({ name, kind: handle.kind });
  }
  return entries.sort((left, right) => {
    if (left.kind !== right.kind) return left.kind === 'directory' ? -1 : 1;
    return left.name.localeCompare(right.name);
  });
}

function safeEntryName(name: string): string {
  const normalized = name.trim();
  if (!normalized || normalized === '.' || normalized === '..' || /[\\/]/.test(normalized)) {
    throw new VaultAccessError('Use a name without slashes or path segments.');
  }
  return normalized;
}

async function ensureVaultWritePermission(root: FileSystemDirectoryHandle): Promise<void> {
  if (!(await hasVaultWritePermission(root))) {
    throw new VaultAccessError('Vault write access expired. Reconnect your vault, then try again.');
  }
}

export async function createMarkdownNote(
  root: FileSystemDirectoryHandle,
  directoryPath: string,
  requestedName: string,
): Promise<string> {
  await ensureVaultWritePermission(root);
  const name = safeEntryName(requestedName);
  const filename = name.toLowerCase().endsWith('.md') ? name : `${name}.md`;
  const directory = await getDirectoryAtPath(root, directoryPath);
  await directory.getFileHandle(filename, { create: true });
  return [...pathSegments(directoryPath, true), filename].join('/');
}

export async function createVaultFolder(
  root: FileSystemDirectoryHandle,
  directoryPath: string,
  requestedName: string,
): Promise<string> {
  await ensureVaultWritePermission(root);
  const name = safeEntryName(requestedName);
  const directory = await getDirectoryAtPath(root, directoryPath);
  await directory.getDirectoryHandle(name, { create: true });
  return [...pathSegments(directoryPath, true), name].join('/');
}

export async function appendMarkdownToFile(
  handle: FileSystemFileHandle,
  markdown: string,
): Promise<void> {
  const existingFile = await handle.getFile();
  const writable = await handle.createWritable({ keepExistingData: true });
  try {
    await writable.seek(existingFile.size);
    await writable.write(markdown);
    await writable.close();
  } catch (error) {
    await writable.abort().catch(() => undefined);
    throw error;
  }
}

export async function appendToVaultNote(
  root: FileSystemDirectoryHandle,
  path: string,
  markdown: string,
): Promise<void> {
  await ensureVaultWritePermission(root);

  const segments = pathSegments(path, false);
  const filename = segments.pop();
  if (!filename?.toLowerCase().endsWith('.md')) {
    throw new VaultAccessError('Select a Markdown note to append to.');
  }

  let directory = root;
  for (const segment of segments) {
    directory = await directory.getDirectoryHandle(segment);
  }
  const file = await directory.getFileHandle(filename);
  await appendMarkdownToFile(file, markdown);
}