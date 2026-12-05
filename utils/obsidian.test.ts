import { afterEach, describe, expect, it, vi } from 'vitest';
import { appendToNote, ObsidianRequestError } from './obsidian';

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