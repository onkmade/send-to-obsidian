# Send to Obsidian

A Manifest V3 Chrome extension built with WXT, TypeScript, and React. Select text on a webpage, open **Send to Obsidian** from the context menu, format the clip, browse your Obsidian vault, and append it directly to a Markdown note.

## Develop and load

1. Install dependencies with `npm install`.
2. Start WXT in development mode with `npm run dev`.
3. Open `chrome://extensions`, enable **Developer mode**, and choose **Load unpacked**. Select the generated `.output/chrome-mv3-dev` folder. For a production build, run `npm run build` and load `.output/chrome-mv3` instead.
4. Select text on a webpage, right-click, and choose **Send to Obsidian**. The side panel opens with the selection, format controls, preview, and vault browser.

## Choose a vault

1. In the side panel, choose **Choose vault** and select the root folder of your Obsidian vault.
2. Grant Chrome read/write access to that folder when prompted. Access is limited to the folder you choose; no Obsidian community plugin, API key, localhost server, or host permission is required.
3. Browse folders to see their files and subfolders. Select an existing Markdown note to append to it, or use **New note** / **New folder** in the current folder. New notes get a `.md` extension; creating a note selects it for the clip. Other files are shown but cannot be selected as note destinations.
4. **Send** appends the clip to the end of the selected note without replacing its existing content. If browser permission expires, choose **Reconnect vault** and grant access again.
5. The selected folder handle is stored locally in the extension. The last selected note path and format are remembered with Chrome sync storage.

## Workflow checks

- **Step 1, capture:** run `npm run dev`, load the unpacked extension, and verify that the context menu appears only for selected text and that the side panel receives the selection and source page.
- **Step 2, formatting:** run `npm test`; use each format button and verify the Markdown preview changes immediately. Heading levels and callout types have their own selectors.
- **Step 3, sending:** choose the vault folder, select an existing Markdown note, send a clip, then verify its content was appended at the end.
- **Step 4, destinations:** use Browse vault to open folders and select different Markdown notes. The last selected note and format are remembered.
- **Step 5, source line:** confirm **Include source line** is on by default, then toggle it off and verify the sent clip omits the page title, URL, and date.

Run the full focused checks with `npm test`, `npm run typecheck`, and `npm run build`.