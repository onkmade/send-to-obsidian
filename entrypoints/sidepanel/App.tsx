import { useEffect, useState } from 'react';
import { formatMarkdown, type CalloutType, type ClipFormat, type HeadingLevel } from '../../utils/formatter';
import {
  appendToVaultNote,
  chooseVaultDirectory,
  getSavedVaultHandle,
  hasVaultWritePermission,
  requestVaultWritePermission,
  saveVaultHandle,
  VaultAccessError,
} from '../../utils/vault';
import { lastUsedChoices } from '../../utils/storage';
import VaultFilePicker from './components/VaultFilePicker';

interface CapturedSelection {
  text: string;
  title: string;
  url: string;
}

export default function App() {
  const [capture, setCapture] = useState<CapturedSelection | null>(null);
  const [text, setText] = useState('');
  const [format, setFormat] = useState<ClipFormat>('note');
  const [destinationPath, setDestinationPath] = useState('');
  const [headingLevel, setHeadingLevel] = useState<HeadingLevel>(2);
  const [calloutType, setCalloutType] = useState<CalloutType>('note');
  const [vaultHandle, setVaultHandle] = useState<FileSystemDirectoryHandle | null>(null);
  const [hasWriteAccess, setHasWriteAccess] = useState(false);
  const [isVaultPickerOpen, setIsVaultPickerOpen] = useState(false);
  const [vaultBrowsePath, setVaultBrowsePath] = useState('');
  const [pickerCreateRequest, setPickerCreateRequest] = useState<{
    kind: 'note' | 'folder';
    id: number;
  } | null>(null);
  const [vaultError, setVaultError] = useState('');
  const [includeSource, setIncludeSource] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [sendState, setSendState] = useState<{ kind: 'success' | 'error'; message: string } | null>(null);

  const preview = formatMarkdown(text, format, { headingLevel, calloutType });
  const completePreview = `${preview}${includeSource ? getSourceLine() : ''}`;

  useEffect(() => {
    void chrome.storage.session.get('capturedSelection').then((result) => {
      setCapture((result.capturedSelection as CapturedSelection | undefined) ?? null);
    });

    const handleChange = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
      if (area !== 'session' || !changes.capturedSelection) return;
      setCapture((changes.capturedSelection.newValue as CapturedSelection | undefined) ?? null);
    };

    chrome.storage.onChanged.addListener(handleChange);
    return () => chrome.storage.onChanged.removeListener(handleChange);
  }, []);

  useEffect(() => {
    setText(capture?.text ?? '');
  }, [capture]);

  useEffect(() => {
    void lastUsedChoices.getValue().then((saved) => {
      setFormat(saved.format);
      setDestinationPath(saved.destinationPath ?? '');
    });
  }, []);

  useEffect(() => {
    let active = true;
    void getSavedVaultHandle()
      .then(async (handle) => {
        if (!active || !handle) return;
        setVaultHandle(handle);
        setHasWriteAccess(await hasVaultWritePermission(handle));
      })
      .catch(() => {
        if (active) setVaultError('Could not restore the saved vault. Choose it again.');
      });
    return () => {
      active = false;
    };
  }, []);

  function rememberChoices(nextFormat: ClipFormat, nextPath: string) {
    void lastUsedChoices.setValue({ format: nextFormat, destinationPath: nextPath });
  }

  function updateFormat(nextFormat: ClipFormat) {
    setFormat(nextFormat);
    rememberChoices(nextFormat, destinationPath);
  }

  function getSourceLine(): string {
    if (!capture) return '';
    const now = new Date();
    const date = [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'), String(now.getDate()).padStart(2, '0')]
      .join('-');
    const title = capture.title.replaceAll(']', '\\]');
    const url = encodeURI(capture.url).replaceAll('(', '%28').replaceAll(')', '%29');
    return `\nSource: [${title}](${url}) · ${date}`;
  }

  const formats: { id: ClipFormat; label: string }[] = [
    { id: 'highlight', label: 'Highlight' },
    { id: 'heading', label: 'Heading' },
    { id: 'task', label: 'Task' },
    { id: 'note', label: 'Note' },
    { id: 'quote', label: 'Quote' },
    { id: 'callout', label: 'Callout' },
    { id: 'bullet', label: 'Bullet list' },
    { id: 'code', label: 'Code block' },
  ];

  async function handleChooseVault() {
    setVaultError('');
    try {
      const handle = await chooseVaultDirectory();
      await saveVaultHandle(handle);
      const permitted = await hasVaultWritePermission(handle);
      setVaultHandle(handle);
      setHasWriteAccess(permitted);
      setVaultBrowsePath('');
      setDestinationPath('');
      rememberChoices(format, '');
      setIsVaultPickerOpen(permitted);
      if (!permitted) setVaultError('Allow read and write access to browse and append to this vault.');
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      setVaultError(error instanceof Error ? error.message : 'Could not open the vault folder picker.');
    }
  }

  async function handleReconnectVault() {
    if (!vaultHandle) return;
    setVaultError('');
    try {
      const permitted = await requestVaultWritePermission(vaultHandle);
      setHasWriteAccess(permitted);
      if (permitted) setIsVaultPickerOpen(true);
      else setVaultError('Vault access was not granted. Choose the vault folder again to continue.');
    } catch (error) {
      setVaultError(error instanceof Error ? error.message : 'Could not restore vault access.');
    }
  }

  function handleSelectNote(path: string) {
    setDestinationPath(path);
    rememberChoices(format, path);
    setSendState(null);
  }

  function openVaultPicker(createKind: 'note' | 'folder' | null = null) {
    setPickerCreateRequest((request) => createKind
      ? { kind: createKind, id: (request?.id ?? 0) + 1 }
      : null);
    setIsVaultPickerOpen(true);
  }

  async function handleSend() {
    setSendState(null);
    setIsSending(true);
    try {
      if (!vaultHandle || !hasWriteAccess) {
        setSendState({ kind: 'error', message: 'Choose or reconnect your Obsidian vault first.' });
        return;
      }
      if (!destinationPath) {
        setSendState({ kind: 'error', message: 'Browse the vault and select a Markdown note first.' });
        return;
      }
      if (!preview) {
        setSendState({ kind: 'error', message: 'Add some text before sending.' });
        return;
      }
      await appendToVaultNote(vaultHandle, destinationPath, `\n\n${completePreview}\n`);
      setSendState({ kind: 'success', message: `Appended to ${destinationPath}.` });
    } catch (error) {
      setSendState({
        kind: 'error',
        message: error instanceof VaultAccessError
          ? error.message
          : error instanceof Error
            ? error.message
            : 'Could not append this clip to the selected note.',
      });
    } finally {
      setIsSending(false);
    }
  }

  return (
    <main>
      <h1>Send to Obsidian</h1>
      <label htmlFor="selection">Selected text</label>
      <textarea id="selection" value={text} onChange={(event) => setText(event.target.value)} />
      <section aria-labelledby="format-heading">
        <h2 id="format-heading">Format</h2>
        <div className="format-buttons">
          {formats.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={format === item.id}
              onClick={() => updateFormat(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
        {format === 'heading' && (
          <label className="inline-control">
            Heading level
            <select
              value={headingLevel}
              onChange={(event) => setHeadingLevel(Number(event.target.value) as HeadingLevel)}
            >
              {[1, 2, 3, 4, 5, 6].map((level) => <option key={level} value={level}>H{level}</option>)}
            </select>
          </label>
        )}
        {format === 'callout' && (
          <label className="inline-control">
            Callout type
            <select
              value={calloutType}
              onChange={(event) => setCalloutType(event.target.value as CalloutType)}
            >
              {(['note', 'tip', 'warning', 'info'] as const).map((type) => (
                <option key={type} value={type}>{type}</option>
              ))}
            </select>
          </label>
        )}
      </section>
      <section aria-labelledby="destination-heading">
        <h2 id="destination-heading">Destination</h2>
        <p className="vault-name">
          {vaultHandle ? `Vault: ${vaultHandle.name}` : 'Choose your Obsidian vault folder to get started.'}
        </p>
        <div className="vault-actions">
          {!vaultHandle && (
            <button className="browse-button" type="button" onClick={() => void handleChooseVault()}>
              Choose vault
            </button>
          )}
          {vaultHandle && (
            <>
              {hasWriteAccess ? (
                <>
                  <button className="browse-button" type="button" onClick={() => openVaultPicker()}>
                    Browse vault
                  </button>
                  <button type="button" onClick={() => openVaultPicker('note')}>New note</button>
                  <button type="button" onClick={() => openVaultPicker('folder')}>New folder</button>
                  <button type="button" onClick={() => void handleChooseVault()}>Change vault</button>
                </>
              ) : (
                <button className="browse-button" type="button" onClick={() => void handleReconnectVault()}>
                  Reconnect vault
                </button>
              )}
            </>
          )}
        </div>
        <p className="selected-note">
          {destinationPath ? `Selected note: ${destinationPath}` : 'No note selected'}
        </p>
        {vaultError && <p className="status error" role="alert">{vaultError}</p>}
        <VaultFilePicker
          isOpen={isVaultPickerOpen}
          vaultHandle={vaultHandle}
          directory={vaultBrowsePath}
          createRequest={pickerCreateRequest}
          onDirectoryChange={setVaultBrowsePath}
          selectedPath={destinationPath}
          onSelect={handleSelectNote}
          onClose={() => setIsVaultPickerOpen(false)}
        />
      </section>
      <label className="source-toggle">
        <input
          type="checkbox"
          checked={includeSource}
          onChange={(event) => setIncludeSource(event.target.checked)}
        />
        Include source line
      </label>
      <section aria-labelledby="preview-heading">
        <h2 id="preview-heading">Markdown preview</h2>
        <pre className="preview"><code>{completePreview || 'Nothing to preview yet.'}</code></pre>
      </section>
      <button className="send-button" type="button" disabled={isSending} onClick={() => void handleSend()}>
        {isSending ? 'Sending…' : 'Send to Obsidian'}
      </button>
      {sendState && <p className={`status ${sendState.kind}`} role="status">{sendState.message}</p>}
      {capture && <p className="source">From {capture.title || capture.url}</p>}
    </main>
  );
}