import { storage } from 'wxt/utils/storage';
import type { ClipFormat } from './formatter';

export interface LastUsedChoices {
  format: ClipFormat;
  destinationPath: string;
}

export const lastUsedChoices = storage.defineItem<LastUsedChoices>('sync:last-used-choices', {
  fallback: {
    format: 'note',
    destinationPath: '',
  },
});