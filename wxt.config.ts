import { defineConfig } from 'wxt';

export default defineConfig({
  manifest: {
    name: 'Send to Obsidian',
    description: 'Capture selected text and append it to your Obsidian vault.',
    permissions: ['contextMenus', 'sidePanel', 'storage', 'activeTab'],
    host_permissions: ['http://127.0.0.1/*'],
    side_panel: {
      default_path: 'sidepanel.html',
    },
  },
});