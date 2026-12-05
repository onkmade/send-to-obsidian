import { useEffect, useState, type FormEvent } from 'react';
import { extensionSettings, type ExtensionSettings } from '../../utils/storage';

const defaults: ExtensionSettings = {
  apiKey: '',
  baseUrl: 'http://127.0.0.1:27123',
  inboxNotePath: 'Inbox.md',
  dailyNotePattern: 'Daily/YYYY-MM-DD.md',
};

export default function App() {
  const [settings, setSettings] = useState(defaults);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    void extensionSettings.getValue().then(setSettings);
  }, []);

  function update<K extends keyof ExtensionSettings>(key: K, value: ExtensionSettings[K]) {
    setSettings((current) => ({ ...current, [key]: value }));
    setSaved(false);
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await extensionSettings.setValue(settings);
    setSaved(true);
  }

  return (
    <main>
      <header>
        <p className="eyebrow">SEND TO OBSIDIAN</p>
        <h1>Connection settings</h1>
      </header>
      <form onSubmit={(event) => void handleSave(event)}>
        <label>
          Local REST API key
          <input
            type="password"
            value={settings.apiKey}
            autoComplete="off"
            onChange={(event) => update('apiKey', event.target.value)}
            placeholder="Paste the key from the plugin settings"
          />
        </label>
        <label>
          Base URL
          <input
            type="url"
            value={settings.baseUrl}
            onChange={(event) => update('baseUrl', event.target.value)}
            required
          />
        </label>
        <label>
          Inbox note path
          <input
            type="text"
            value={settings.inboxNotePath}
            onChange={(event) => update('inboxNotePath', event.target.value)}
            placeholder="Inbox.md"
            required
          />
        </label>
        <label>
          Daily note path pattern
          <input
            type="text"
            value={settings.dailyNotePattern}
            onChange={(event) => update('dailyNotePattern', event.target.value)}
            placeholder="Daily/YYYY-MM-DD.md"
            required
          />
        </label>
        <p className="hint">Use YYYY, MM, and DD as date placeholders. Paths are relative to your vault.</p>
        <div className="actions">
          <button type="submit">Save settings</button>
          {saved && <span role="status">Settings saved</span>}
        </div>
      </form>
      <p className="plugin-note">
        Requires the Obsidian Local REST API community plugin with its server enabled.
      </p>
    </main>
  );
}