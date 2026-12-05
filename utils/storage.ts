import { storage } from 'wxt/utils/storage';
import type { ClipFormat } from './formatter';

export interface ExtensionSettings {
  apiKey: string;
  baseUrl: string;
  inboxNotePath: string;
  dailyNotePattern: string;
}

export type DestinationKind = 'daily' | 'inbox' | 'custom';

export interface LastUsedChoices {
  destination: DestinationKind;
  customPath: string;
  format: ClipFormat;
}

export const extensionSettings = storage.defineItem<ExtensionSettings>('sync:settings', {
  fallback: {
    apiKey: '',
    baseUrl: 'http://127.0.0.1:27123',
    inboxNotePath: 'Inbox.md',
    dailyNotePattern: 'Daily/YYYY-MM-DD.md',
  },
});

export const lastUsedChoices = storage.defineItem<LastUsedChoices>('sync:last-used-choices', {
  fallback: {
    destination: 'inbox',
    customPath: '',
    format: 'note',
  },
});