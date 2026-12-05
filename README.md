# Send to Obsidian

A Manifest V3 Chrome extension built with WXT, TypeScript, and React. Select text on a webpage, open **Send to Obsidian** from the context menu, format the clip, and append it to a note through the Obsidian Local REST API plugin.

## Develop and load

1. Install dependencies with `npm install`.
2. Start WXT in development mode with `npm run dev`.
3. Open `chrome://extensions`, enable **Developer mode**, and choose **Load unpacked**. Select the generated `.output/chrome-mv3-dev` folder. For a production build, run `npm run build` and load `.output/chrome-mv3` instead.
4. Select text on a webpage, right-click, and choose **Send to Obsidian**. The side panel should open with the selection, format controls, preview, and destination picker.

## Configure Obsidian

1. In Obsidian, install and enable the **Local REST API** community plugin.
2. Enable the plugin's HTTPS or HTTP server and copy its API key. The default extension URL is `http://127.0.0.1:27123`; if the plugin uses a different address, update it in the extension options.
3. Open the extension's **Options** page from `chrome://extensions` and set the API key, base URL, Inbox path, and daily note path pattern. Paths are relative to the vault; `YYYY`, `MM`, and `DD` are replaced with the current local date.
4. The API key and preferences are stored with Chrome sync storage. The REST API plugin must be running when sending clips.

## Workflow checks

- **Step 1, capture:** run `npm run dev`, load the unpacked extension, and verify that the context menu appears only for selected text and that the side panel receives the selection and source page.
- **Step 2, formatting:** run `npm test`; use each format button and verify the Markdown preview changes immediately. Heading levels and callout types have their own selectors.
- **Step 3, sending:** configure the plugin and API key, send a clip, then verify it is appended to the chosen note. A rejected key and a stopped plugin should show separate actionable errors.
- **Step 4, destinations:** set Inbox and daily paths in Options, then try Daily note, Inbox note, and Browse vault. Open folders and select a Markdown note; the most recent destination and format are remembered.
- **Step 5, source line:** confirm **Include source line** is on by default, then toggle it off and verify the sent clip omits the page title, URL, and date.

Run the full focused checks with `npm test`, `npm run typecheck`, and `npm run build`.