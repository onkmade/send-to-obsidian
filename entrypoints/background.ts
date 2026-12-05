interface CapturedSelection {
  text: string;
  title: string;
  url: string;
}

export default defineBackground(() => {
  chrome.runtime.onInstalled.addListener(() => {
    chrome.contextMenus.create({
      id: 'send-to-obsidian',
      title: 'Send to Obsidian',
      contexts: ['selection'],
    });
  });

  chrome.contextMenus.onClicked.addListener(async (info, tab) => {
    if (info.menuItemId !== 'send-to-obsidian' || !tab?.windowId) return;

    const capture: CapturedSelection = {
      text: info.selectionText ?? '',
      title: tab.title ?? '',
      url: tab.url ?? '',
    };

    const openingPanel = chrome.sidePanel.open({ windowId: tab.windowId });
    await chrome.storage.session.set({ capturedSelection: capture });
    await openingPanel;
  });
});