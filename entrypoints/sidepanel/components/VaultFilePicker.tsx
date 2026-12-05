import { useEffect, useState } from 'react';
import { listVaultEntries, VaultAccessError, type VaultEntry } from '../../../utils/vault';

interface VaultFilePickerProps {
  isOpen: boolean;
  vaultHandle: FileSystemDirectoryHandle | null;
  onSelect: (path: string) => void;
  onClose: () => void;
}

export default function VaultFilePicker({
  isOpen,
  vaultHandle,
  onSelect,
  onClose,
}: VaultFilePickerProps) {
  const [directory, setDirectory] = useState('');
  const [entries, setEntries] = useState<VaultEntry[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) setDirectory('');
  }, [isOpen, vaultHandle]);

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
  }, [isOpen, directory, vaultHandle]);

  if (!isOpen || !vaultHandle) return null;

  const breadcrumbs = directory.split('/').filter(Boolean);

  function navigateToBreadcrumb(index: number) {
    setDirectory(index < 0 ? '' : `${breadcrumbs.slice(0, index + 1).join('/')}/`);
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
            return (
              <button
                className="vault-entry"
                key={path}
                type="button"
                onClick={() => isDirectory ? setDirectory(`${path}/`) : onSelect(path)}
              >
                <span aria-hidden="true">{isDirectory ? '▸' : '▤'}</span>
                {entry.name}
              </button>
            );
          })}
          {entries.length === 0 && (
            <p className="picker-message">No folders or Markdown notes here.</p>
          )}
        </div>
      )}
    </section>
  );
}