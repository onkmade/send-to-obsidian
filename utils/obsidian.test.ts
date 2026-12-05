import { afterEach, describe, expect, it, vi } from 'vitest';
import { appendToNote, listVaultDirectory, ObsidianRequestError } from './obsidian';

afterEach(() => vi.unstubAllGlobals());

describe('appendToNote', () => {
  it('posts Markdown with the API key and an encoded vault path', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal('fetch', fetchMock);

    await appendToNote({
      baseUrl: 'http://127.0.0.1:27123/',
      apiKey: 'secret',
      path: 'Folder/My note.md',
      markdown: 'A clip',
    });

    expect(fetchMock).toHaveBeenCalledWith('http://127.0.0.1:27123/vault/Folder/My%20note.md', {
      method: 'POST',
      headers: { Authorization: 'Bearer secret', 'Content-Type': 'text/markdown' },
      body: 'A clip',
    });
  });

  it('reports rejected keys and invalid paths clearly', async () => {
    vi.stubGlobal('fetch', vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 401 })));
    await expect(appendToNote({ baseUrl: 'http://127.0.0.1:27123', apiKey: 'bad', path: 'Inbox.md', markdown: 'x' }))
      .rejects.toMatchObject({ code: 'unauthorized' });
    await expect(appendToNote({ baseUrl: 'http://127.0.0.1:27123', apiKey: 'key', path: '../Inbox.md', markdown: 'x' }))
      .rejects.toBeInstanceOf(ObsidianRequestError);
  });

  it('reports an unreachable local service', async () => {
    vi.stubGlobal('fetch', vi.fn<typeof fetch>().mockRejectedValue(new TypeError('fetch failed')));
    await expect(appendToNote({ baseUrl: 'http://127.0.0.1:27123', apiKey: 'key', path: 'Inbox.md', markdown: 'x' }))
      .rejects.toMatchObject({ code: 'connection' });
  });
});

describe('listVaultDirectory', () => {
  it('lists the vault root and returns its file entries', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify({ files: ['Inbox.md', 'Projects/'] }), { status: 200 }),
    );
    vi.stubGlobal('fetch', fetchMock);

    await expect(listVaultDirectory({
      baseUrl: 'http://127.0.0.1:27123',
      apiKey: 'secret',
      path: '',
    })).resolves.toEqual(['Inbox.md', 'Projects/']);
    expect(fetchMock).toHaveBeenCalledWith('http://127.0.0.1:27123/vault/', {
      method: 'GET',
      headers: { Authorization: 'Bearer secret' },
    });
  });

  it('encodes folder names while listing nested directories', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify({ files: ['Research.md'] }), { status: 200 }),
    );
    vi.stubGlobal('fetch', fetchMock);

    await listVaultDirectory({
      baseUrl: 'http://127.0.0.1:27123',
      apiKey: 'secret',
      path: 'Projects/Reading List',
    });
    expect(fetchMock).toHaveBeenCalledWith('http://127.0.0.1:27123/vault/Projects/Reading%20List/', {
      method: 'GET',
      headers: { Authorization: 'Bearer secret' },
    });
  });
});