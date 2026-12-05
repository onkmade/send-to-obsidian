export type ObsidianErrorCode = 'invalid-path' | 'unauthorized' | 'http' | 'connection' | 'network';

export class ObsidianRequestError extends Error {
  constructor(
    readonly code: ObsidianErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'ObsidianRequestError';
  }
}

export interface AppendRequest {
  baseUrl: string;
  apiKey: string;
  path: string;
  markdown: string;
}

export async function appendToNote({ baseUrl, apiKey, path, markdown }: AppendRequest): Promise<void> {
  const cleanPath = path.trim().replace(/^\/+|\/+$/g, '');
  const pathSegments = cleanPath.split('/');
  if (!cleanPath || pathSegments.some((segment) => !segment || segment === '.' || segment === '..')) {
    throw new ObsidianRequestError('invalid-path', 'Enter a valid relative Markdown note path.');
  }

  const encodedPath = pathSegments.map(encodeURIComponent).join('/');
  const url = `${baseUrl.replace(/\/+$/, '')}/vault/${encodedPath}`;

  let response: Response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'text/markdown',
      },
      body: markdown,
    });
  } catch (error) {
    if (error instanceof TypeError) {
      throw new ObsidianRequestError(
        'connection',
        'Could not reach Obsidian. Check that Obsidian and the Local REST API plugin are running, and that localhost requests are allowed.',
      );
    }
    throw new ObsidianRequestError('network', 'A network error interrupted the request to Obsidian.');
  }

  if (response.status === 401 || response.status === 403) {
    throw new ObsidianRequestError('unauthorized', 'The API key was rejected. Check it in the extension options.');
  }
  if (!response.ok) {
    throw new ObsidianRequestError('http', `Obsidian returned HTTP ${response.status}. Check the note path and plugin settings.`);
  }
}