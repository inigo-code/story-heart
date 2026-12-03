// The web preview streams episodes; nothing is kept.

export const nameFor = (file: string, _url: string) => file;

export async function fetchEpisode(_file: string, _url: string, _onProgress?: (part: number) => void): Promise<{ size: number; uri: string }> {
  throw new Error('not on the web');
}

export const hasEpisode = (_name: string) => false;

export const episodeUri = (name: string) => name;

export function dropEpisode(_name: string) {}
