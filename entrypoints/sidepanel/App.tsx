import { useEffect, useState, type ReactNode } from 'react';
import {
  BookOpenText,
  Check,
  ChevronDown,
  FileText,
  FolderPlus,
  FolderOpen,
  Globe2,
  MapPin,
  Plus,
  RotateCcw,
  Send,
} from 'lucide-react';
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

interface DetailRowProps {
  icon: ReactNode;
  label: string;
  value: string;
}

function DetailRow({ icon, label, value }: DetailRowProps) {
  return (
    <div className="detail-row">
      <span className="detail-icon" aria-hidden="true">{icon}</span>
      <span className="detail-label">{label}</span>
      <span className="detail-value" title={value}>{value}</span>
    </div>
  );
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

  function handleCancel() {
    setText(capture?.text ?? '');
    updateFormat('note');
    setSendState(null);
  }

  return (
    <main className="panel-shell">
      <div className="panel-scroll">
        <header className="profile-header">
          <div className="profile-identity">
            <div className="profile-avatar"><BookOpenText size={20} strokeWidth={1.8} /></div>
            <div className="profile-copy">
              <span className="eyebrow">SEND TO OBSIDIAN</span>
              <h1>{capture?.title || 'New clip'}</h1>
              <p>{capture?.url || 'Select text on a webpage to capture it.'}</p>
            </div>
          </div>
          <span className="stage-pill"><span /> Ready</span>
        </header>

        <section className="detail-list" aria-label="Clip details">
          <DetailRow icon={<FileText size={15} />} label="Page" value={capture?.title || 'No page captured'} />
          <DetailRow icon={<Globe2 size={15} />} label="Source" value={capture?.url || 'Unavailable'} />
          <DetailRow icon={<FolderOpen size={15} />} label="Vault" value={vaultHandle?.name || 'Not selected'} />
          <DetailRow icon={<MapPin size={15} />} label="Destination" value={destinationPath || 'Choose a note'} />
        </section>

        <section className="panel-section text-section" aria-labelledby="selection-heading">
          <div className="section-heading">
            <div>
              <h2 id="selection-heading">Selected text</h2>
              <p>Edit the clip before sending</p>
            </div>
            <ChevronDown size={16} aria-hidden="true" />
          </div>
          <textarea
            id="selection"
            aria-label="Selected text"
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
        </section>

        <section className="panel-section" aria-labelledby="format-heading">
          <div className="section-heading">
            <div>
              <h2 id="format-heading">Format</h2>
              <p>Markdown style</p>
            </div>
            <ChevronDown size={16} aria-hidden="true" />
          </div>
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

        <section className="panel-section destination-section" aria-labelledby="destination-heading">
          <div className="section-heading">
            <div>
              <h2 id="destination-heading">Vault destination</h2>
              <p>{vaultHandle ? vaultHandle.name : 'Choose a folder to grant access'}</p>
            </div>
            <ChevronDown size={16} aria-hidden="true" />
          </div>
          <div className={`note-card${destinationPath ? ' selected' : ''}`}>
            <span className="note-card-icon"><FileText size={18} /></span>
            <span className="note-card-copy">
              <strong>{destinationPath.split('/').pop() || 'No note selected'}</strong>
              <small>{destinationPath || 'Browse the vault to choose a destination'}</small>
            </span>
            {destinationPath && <Check className="note-card-check" size={17} />}
          </div>
          <div className="destination-actions">
            {!vaultHandle ? (
              <button className="primary-outline" type="button" onClick={() => void handleChooseVault()}>
                <FolderOpen size={15} /> Choose vault
              </button>
            ) : hasWriteAccess ? (
              <>
                <button className="primary-outline" type="button" onClick={() => openVaultPicker()}>
                  <FolderOpen size={15} /> Browse vault
                </button>
                <button className="add-action" type="button" onClick={() => openVaultPicker('note')}>
                  <Plus size={15} /> New note
                </button>
                <button className="add-action" type="button" onClick={() => openVaultPicker('folder')}>
                  <FolderPlus size={15} /> New folder
                </button>
              </>
            ) : (
              <button className="primary-outline" type="button" onClick={() => void handleReconnectVault()}>
                <FolderOpen size={15} /> Reconnect vault
              </button>
            )}
            {vaultHandle && (
              <button className="change-vault" type="button" onClick={() => void handleChooseVault()}>
                Change vault
              </button>
            )}
          </div>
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

        <section className="panel-section options-section" aria-label="Clip options">
          <label className="source-toggle">
            <input
              type="checkbox"
              checked={includeSource}
              onChange={(event) => setIncludeSource(event.target.checked)}
            />
            <span className="source-toggle-copy">
              <strong>Include source</strong>
              <small>Page link and capture date</small>
            </span>
          </label>
        </section>

        <details className="panel-section preview-section" open>
          <summary className="section-heading">
            <div>
              <h2>Markdown preview</h2>
              <p>Ready to append</p>
            </div>
            <ChevronDown size={16} aria-hidden="true" />
          </summary>
          <pre className="preview"><code>{completePreview || 'Nothing to preview yet.'}</code></pre>
        </details>
      </div>

      <footer className="panel-footer">
        {sendState && <p className={`status ${sendState.kind}`} role="status">{sendState.message}</p>}
        <div className="footer-actions">
          <button className="cancel-button" type="button" onClick={handleCancel}>
            <RotateCcw size={15} /> Cancel
          </button>
          <button className="send-button" type="button" disabled={isSending} onClick={() => void handleSend()}>
            <Send size={15} /> {isSending ? 'Sending…' : 'Send clip'}
          </button>
        </div>
      </footer>
    </main>
  );
}