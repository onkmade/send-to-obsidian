import { useEffect, useState } from 'react';
import { formatMarkdown, type CalloutType, type ClipFormat, type HeadingLevel } from '../../utils/formatter';
import { appendToNote, ObsidianRequestError } from '../../utils/obsidian';
import { extensionSettings, lastUsedChoices, type DestinationKind, type ExtensionSettings, type LastUsedChoices } from '../../utils/storage';
import VaultFilePicker from './components/VaultFilePicker';

interface CapturedSelection {
  text: string;
  title: string;
  url: string;
}

export default function App() {
  const [capture, setCapture] = useState<CapturedSelection | null>(null);
  const [text, setText] = useState('');
  const [choices, setChoices] = useState<LastUsedChoices>({
    destination: 'inbox',
    customPath: '',
    format: 'note',
  });
  const [headingLevel, setHeadingLevel] = useState<HeadingLevel>(2);
  const [calloutType, setCalloutType] = useState<CalloutType>('note');
  const [settings, setSettings] = useState<ExtensionSettings>({
    apiKey: '',
    baseUrl: 'http://127.0.0.1:27123',
    inboxNotePath: 'Inbox.md',
    dailyNotePattern: 'Daily/YYYY-MM-DD.md',
  });
  const [isVaultPickerOpen, setIsVaultPickerOpen] = useState(false);
  const [includeSource, setIncludeSource] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [sendState, setSendState] = useState<{ kind: 'success' | 'error'; message: string } | null>(null);

  const preview = formatMarkdown(text, choices.format, { headingLevel, calloutType });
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
    void lastUsedChoices.getValue().then(setChoices);
  }, []);

  useEffect(() => {
    void extensionSettings.getValue().then(setSettings);
  }, []);

  function updateChoices(patch: Partial<LastUsedChoices>) {
    const updated = { ...choices, ...patch };
    setChoices(updated);
    void lastUsedChoices.setValue(updated);
  }

  function getDestinationPath(settings: ExtensionSettings): string {
    if (choices.destination === 'inbox') return settings.inboxNotePath;
    if (choices.destination === 'custom') return choices.customPath;

    const now = new Date();
    return settings.dailyNotePattern
      .replaceAll('YYYY', String(now.getFullYear()))
      .replaceAll('MM', String(now.getMonth() + 1).padStart(2, '0'))
      .replaceAll('DD', String(now.getDate()).padStart(2, '0'));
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

  async function handleSend() {
    setSendState(null);
    setIsSending(true);
    try {
      const settings = await extensionSettings.getValue();
      if (!settings.apiKey.trim()) {
        setSendState({ kind: 'error', message: 'Add your Local REST API key in the extension options first.' });
        return;
      }
      if (!preview) {
        setSendState({ kind: 'error', message: 'Add some text before sending.' });
        return;
      }
      const path = getDestinationPath(settings);
      await appendToNote({
        baseUrl: settings.baseUrl,
        apiKey: settings.apiKey,
        path,
        markdown: `\n\n${completePreview}\n`,
      });
      setSendState({ kind: 'success', message: `Sent to ${path}.` });
    } catch (error) {
      setSendState({
        kind: 'error',
        message: error instanceof ObsidianRequestError ? error.message : 'Could not save this clip. Check your settings and try again.',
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
              aria-pressed={choices.format === item.id}
              onClick={() => updateChoices({ format: item.id })}
            >
              {item.label}
            </button>
          ))}
        </div>
        {choices.format === 'heading' && (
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
        {choices.format === 'callout' && (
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
        <label className="destination-control">
          Note
          <select
            value={choices.destination}
            onChange={(event) => updateChoices({ destination: event.target.value as DestinationKind })}
          >
            <option value="daily">Daily note</option>
            <option value="inbox">Inbox note</option>
            <option value="custom">Browse vault</option>
          </select>
        </label>
        {choices.destination === 'custom' && (
          <div className="destination-control">
            <p className="selected-note">{choices.customPath || 'No note selected'}</p>
            <button
              className="browse-button"
              type="button"
              onClick={() => {
                updateChoices({ destination: 'custom' });
                setIsVaultPickerOpen(true);
              }}
            >
              Browse vault
            </button>
            <VaultFilePicker
              isOpen={isVaultPickerOpen}
              baseUrl={settings.baseUrl}
              apiKey={settings.apiKey}
              onSelect={(path) => {
                updateChoices({ customPath: path });
                setIsVaultPickerOpen(false);
              }}
              onClose={() => setIsVaultPickerOpen(false)}
            />
          </div>
        )}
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