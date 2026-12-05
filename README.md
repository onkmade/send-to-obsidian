# Send to Obsidian

A Manifest V3 Chrome extension for capturing selected webpage text and appending it directly to an Obsidian Markdown note.

Built with WXT, TypeScript, and React.

## Features

- Adds **Send to Obsidian** to the context menu only when text is selected.
- Opens a side panel with the captured page, editable text, format controls, live Markdown preview, and vault destination.
- Supports Highlight, Heading, Task, Note, Quote, Callout, Bullet List, and Code Block Markdown formats.
- Browses the selected vault folder directly from Chrome.
- Creates Markdown notes and folders inside the selected vault.
- Appends clips to the end of an existing note without replacing existing content.
- Remembers the selected format and destination note.
- Optionally adds the page title, URL, and capture date to each clip.
- Uses light or dark styling according to the browser preference.
- Does not require the Obsidian Local REST API, an API key, localhost, or a community plugin.

## How It Works

1. Select text on a webpage.
2. Right-click and choose **Send to Obsidian**.
3. Edit the text and choose a Markdown format.
4. Choose **Choose vault** and select the root folder of the Obsidian vault.
5. Grant Chrome read/write access when prompted.
6. Use **Browse vault** to navigate folders and select a `.md` note.
7. Use **New note** or **New folder** to create a destination in the current folder.
8. Enable or disable **Include source**.
9. Click **Send clip**.

The existing note content is preserved. The formatted clip is written immediately after the note's current content.

## Load the Extension

### Development build

```bash
npm install
npm run dev
```

WXT creates `.output/chrome-mv3-dev`. Then:

1. Open `chrome://extensions`.
2. Enable **Developer mode**.
3. Choose **Load unpacked**.
4. Select `.output/chrome-mv3-dev`.
5. Keep the WXT development server running while testing this build.

### Production build

```bash
npm run build
```

In Chrome, choose **Load unpacked** and select `.output/chrome-mv3`. Reload the unpacked extension after rebuilding it.

## Vault Access

The extension uses the Chrome File System Access API and can access only the folder explicitly chosen by the user.

Chrome may expire read/write permission after a browser session changes or the permission is revoked. Use **Reconnect vault** to restore access.

The directory handle is stored locally in IndexedDB. The selected format and destination path are stored with WXT sync storage.

## Development

```bash
npm install
npm run dev
npm test
npm run typecheck
npm run build
```

- `npm run dev` starts WXT and rebuilds the development extension.
- `npm test` runs formatter and vault utility unit tests.
- `npm run typecheck` runs strict TypeScript checking.
- `npm run build` creates the production Chrome MV3 bundle.

## Project Structure

```text
entrypoints/
  background.ts
  sidepanel/
    index.html
    main.tsx
    App.tsx
    components/
utils/
  formatter.ts
  formatter.test.ts
  storage.ts
  vault.ts
  vault.test.ts
wxt.config.ts
package.json
README.md
```

## Browser Notes

- Chrome and Chromium-based browsers can use the File System Access API.
- Firefox and Safari may not provide the required directory-picker APIs.
- Vault access requires an explicit user gesture and remains subject to browser permission rules.
- The extension does not upload vault contents or send them through a server.
