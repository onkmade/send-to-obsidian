import { defineConfig } from 'wxt';

export default defineConfig({
  manifest: {
    name: 'Send to Obsidian',
    description: 'Capture selected text and append it to a note in your Obsidian vault.',
    permissions: ['contextMenus', 'sidePanel', 'storage', 'activeTab'],
    side_panel: {
      default_path: 'sidepanel.html',
    },
  },
});