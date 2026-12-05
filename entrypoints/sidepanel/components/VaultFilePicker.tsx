import { useEffect, useState } from 'react';
import { listVaultDirectory, ObsidianRequestError } from '../../../utils/obsidian';

interface VaultFilePickerProps {
  isOpen: boolean;
  baseUrl: string;
  apiKey: string;
  onSelect: (path: string) => void;
  onClose: () => void;
}

export default function VaultFilePicker({
  isOpen,
  baseUrl,
  apiKey,
  onSelect,
  onClose,
}: VaultFilePickerProps) {
  const [directory, setDirectory] = useState('');
  const [entries, setEntries] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    let active = true;

    setIsLoading(true);
    setError('');
    void listVaultDirectory({ baseUrl, apiKey, path: directory })
      .then(setEntries)
      .catch((cause: unknown) => {
        if (!active) return;
        setError(cause instanceof ObsidianRequestError
          ? cause.message
          : 'Could not load this vault folder. Check the API settings and try again.');
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isOpen, directory, baseUrl, apiKey]);

  if (!isOpen) return null;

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
          {entries.filter((entry) => entry.endsWith('/') || entry.toLowerCase().endsWith('.md')).map((entry) => {
            const path = `${directory}${entry}`;
            const isDirectory = entry.endsWith('/');
            return (
              <button
                className="vault-entry"
                key={path}
                type="button"
                onClick={() => isDirectory ? setDirectory(path) : onSelect(path)}
              >
                <span aria-hidden="true">{isDirectory ? '▸' : '▤'}</span>
                {isDirectory ? entry.slice(0, -1) : entry}
              </button>
            );
          })}
          {entries.filter((entry) => entry.endsWith('/') || entry.toLowerCase().endsWith('.md')).length === 0 && (
            <p className="picker-message">No Markdown notes in this folder.</p>
          )}
        </div>
      )}
    </section>
  );
}