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

export interface ListVaultDirectoryRequest {
  baseUrl: string;
  apiKey: string;
  path: string;
}

interface VaultDirectoryResponse {
  files: string[];
}

function normalizePath(path: string, allowEmpty: boolean): string[] {
  const cleanPath = path.trim().replace(/^\/+|\/+$/g, '');
  const segments = cleanPath ? cleanPath.split('/') : [];
  if ((!allowEmpty && segments.length === 0) || segments.some((segment) => (
    !segment || segment === '.' || segment === '..' || segment.includes('\\')
  ))) {
    throw new ObsidianRequestError('invalid-path', 'Enter a valid relative Markdown note path.');
  }
  return segments;
}

function vaultUrl(baseUrl: string, segments: string[], directory = false): string {
  const encodedPath = segments.map(encodeURIComponent).join('/');
  const suffix = directory && encodedPath ? `${encodedPath}/` : encodedPath;
  return `${baseUrl.replace(/\/+$/, '')}/vault/${suffix}`;
}

async function requestObsidian(
  url: string,
  method: 'GET' | 'POST',
  apiKey: string,
  markdown?: string,
): Promise<Response> {
  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers: method === 'POST'
        ? { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'text/markdown' }
        : { Authorization: `Bearer ${apiKey}` },
      ...(markdown === undefined ? {} : { body: markdown }),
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
  return response;
}

function isVaultDirectoryResponse(value: unknown): value is VaultDirectoryResponse {
  return typeof value === 'object'
    && value !== null
    && 'files' in value
    && Array.isArray(value.files)
    && value.files.every((file: unknown) => typeof file === 'string');
}

export async function listVaultDirectory({ baseUrl, apiKey, path }: ListVaultDirectoryRequest): Promise<string[]> {
  const segments = normalizePath(path, true);
  const response = await requestObsidian(vaultUrl(baseUrl, segments, true), 'GET', apiKey);

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new ObsidianRequestError('http', 'Obsidian returned an unreadable folder listing.');
  }
  if (!isVaultDirectoryResponse(payload)) {
    throw new ObsidianRequestError('http', 'Obsidian returned an invalid folder listing.');
  }
  return payload.files;
}

export async function appendToNote({ baseUrl, apiKey, path, markdown }: AppendRequest): Promise<void> {
  const segments = normalizePath(path, false);
  await requestObsidian(vaultUrl(baseUrl, segments), 'POST', apiKey, markdown);
}