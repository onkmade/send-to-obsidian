import { useEffect, useState, type FormEvent } from 'react';
import {
  createMarkdownNote,
  createVaultFolder,
  listVaultEntries,
  VaultAccessError,
  type VaultEntry,
} from '../../../utils/vault';

type CreateEntryKind = 'note' | 'folder';

interface VaultFilePickerProps {
  isOpen: boolean;
  vaultHandle: FileSystemDirectoryHandle | null;
  directory: string;
  createRequest: { kind: CreateEntryKind; id: number } | null;
  onDirectoryChange: (path: string) => void;
  selectedPath: string;
  onSelect: (path: string) => void;
  onClose: () => void;
}

export default function VaultFilePicker({
  isOpen,
  vaultHandle,
  directory,
  createRequest,
  onDirectoryChange,
  selectedPath,
  onSelect,
  onClose,
}: VaultFilePickerProps) {
  const [entries, setEntries] = useState<VaultEntry[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [createKind, setCreateKind] = useState<CreateEntryKind | null>(null);
  const [newName, setNewName] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [refreshVersion, setRefreshVersion] = useState(0);

  useEffect(() => {
    if (!isOpen) return;
    setCreateKind(createRequest?.kind ?? null);
    if (createRequest) setNewName('');
  }, [isOpen, createRequest]);

  useEffect(() => {
    if (!isOpen || !vaultHandle) return;
    let active = true;

    setIsLoading(true);
    setError('');
    void listVaultEntries(vaultHandle, directory)
      .then(setEntries)
      .catch((cause: unknown) => {
        if (!active) return;
        setError(cause instanceof VaultAccessError
          ? cause.message
          : 'Could not read this folder. Reconnect the vault or choose it again.');
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isOpen, directory, vaultHandle, refreshVersion]);

  if (!isOpen || !vaultHandle) return null;

  const breadcrumbs = directory.split('/').filter(Boolean);

  function navigateToBreadcrumb(index: number) {
    onDirectoryChange(index < 0 ? '' : `${breadcrumbs.slice(0, index + 1).join('/')}/`);
  }

  function startCreate(kind: CreateEntryKind) {
    setCreateKind(kind);
    setNewName('');
    setError('');
  }

  async function handleCreateEntry(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!vaultHandle || !createKind) return;

    setIsCreating(true);
    setError('');
    try {
      if (createKind === 'note') {
        const path = await createMarkdownNote(vaultHandle, directory, newName);
        setCreateKind(null);
        onSelect(path);
      } else {
        const path = await createVaultFolder(vaultHandle, directory, newName);
        onDirectoryChange(`${path}/`);
        setRefreshVersion((version) => version + 1);
        setCreateKind(null);
      }
    } catch (cause) {
      setError(cause instanceof VaultAccessError
        ? cause.message
        : cause instanceof Error
          ? cause.message
          : 'Could not create that item.');
    } finally {
      setIsCreating(false);
    }
  }

  return (
    <section className="vault-browser" aria-label="Browse vault notes">
      <div className="vault-browser-header">
        <h3>Choose a note</h3>
        <button type="button" className="quiet-button" onClick={onClose}>Close</button>
      </div>
      <nav className="vault-breadcrumbs" aria-label="Vault folder">
        <button type="button" onClick={() => navigateToBreadcrumb(-1)}>Vault</button>
        {breadcrumbs.map((part, index) => (
          <span key={`${part}-${index}`}>
            <span aria-hidden="true">/</span>
            <button type="button" onClick={() => navigateToBreadcrumb(index)}>{part}</button>
          </span>
        ))}
      </nav>
      <div className="vault-create-actions">
        <button type="button" onClick={() => startCreate('note')}>New note</button>
        <button type="button" onClick={() => startCreate('folder')}>New folder</button>
      </div>
      {createKind && (
        <form className="vault-create-form" onSubmit={(event) => void handleCreateEntry(event)}>
          <label htmlFor="new-vault-entry">
            {createKind === 'note' ? 'Note name' : 'Folder name'}
          </label>
          <input
            id="new-vault-entry"
            autoFocus
            required
            value={newName}
            onChange={(event) => setNewName(event.target.value)}
            placeholder={createKind === 'note' ? 'Meeting notes' : 'Research'}
          />
          {createKind === 'note' && <p className="picker-hint">.md is added automatically when omitted.</p>}
          <div className="vault-create-actions">
            <button type="submit" disabled={isCreating}>
              {isCreating ? 'Creating…' : `Create ${createKind}`}
            </button>
            <button type="button" onClick={() => setCreateKind(null)}>Cancel</button>
          </div>
        </form>
      )}
      {isLoading && <p className="picker-message" role="status">Loading folder…</p>}
      {error && <p className="picker-message status error" role="alert">{error}</p>}
      {!isLoading && !error && (
        <div className="vault-entries">
          {breadcrumbs.length > 0 && (
            <button className="vault-entry" type="button" onClick={() => navigateToBreadcrumb(breadcrumbs.length - 2)}>
              <span aria-hidden="true">↰</span> Parent folder
            </button>
          )}
          {entries.map((entry) => {
            const path = `${directory}${entry.name}`;
            const isDirectory = entry.kind === 'directory';
            const isMarkdownNote = entry.name.toLowerCase().endsWith('.md');
            return (
              <button
                className="vault-entry"
                key={path}
                type="button"
                disabled={!isDirectory && !isMarkdownNote}
                title={!isDirectory && !isMarkdownNote ? 'Only Markdown notes can receive clips.' : undefined}
                aria-pressed={!isDirectory && selectedPath === path}
                onClick={() => isDirectory ? onDirectoryChange(`${path}/`) : onSelect(path)}
              >
                <span aria-hidden="true">{isDirectory ? '▸' : isMarkdownNote ? '▤' : '·'}</span>
                {entry.name}
                {!isDirectory && !isMarkdownNote && <span className="entry-hint">Not a note</span>}
              </button>
            );
          })}
          {entries.length === 0 && (
            <p className="picker-message">This folder is empty. Create a note or folder above.</p>
          )}
        </div>
      )}
    </section>
  );
}