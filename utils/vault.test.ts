import { describe, expect, it, vi } from 'vitest';
import { appendMarkdownToFile, listVaultEntries } from './vault';

describe('listVaultEntries', () => {
  it('lists directories and Markdown files while excluding other files', async () => {
    const markdown = { kind: 'file', name: 'note.md' } as FileSystemFileHandle;
    const image = { kind: 'file', name: 'image.png' } as FileSystemFileHandle;
    const folder = { kind: 'directory', name: 'Projects' } as FileSystemDirectoryHandle;
    const root = {
      async *entries() {
        yield ['image.png', image] as [string, FileSystemFileHandle];
        yield ['Projects', folder] as [string, FileSystemDirectoryHandle];
        yield ['note.md', markdown] as [string, FileSystemFileHandle];
      },
    } as unknown as FileSystemDirectoryHandle;

    await expect(listVaultEntries(root, '')).resolves.toEqual([
      { name: 'Projects', kind: 'directory' },
      { name: 'note.md', kind: 'file' },
    ]);
  });
});

describe('appendMarkdownToFile', () => {
  it('preserves existing content and writes the clip at the end', async () => {
    const calls: string[] = [];
    const writer = {
      seek: vi.fn(async (position: number) => { calls.push(`seek:${position}`); }),
      write: vi.fn(async (content: string) => { calls.push(`write:${content}`); }),
      close: vi.fn(async () => { calls.push('close'); }),
      abort: vi.fn(async () => undefined),
    } as unknown as FileSystemWritableFileStream;
    const file = {
      getFile: vi.fn().mockResolvedValue({ size: 42 }),
      createWritable: vi.fn().mockResolvedValue(writer),
    } as unknown as FileSystemFileHandle;

    await appendMarkdownToFile(file, '\n\nnew clip\n');

    expect(file.createWritable).toHaveBeenCalledWith({ keepExistingData: true });
    expect(calls).toEqual(['seek:42', 'write:\n\nnew clip\n', 'close']);
  });
});