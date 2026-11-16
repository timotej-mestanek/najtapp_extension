import type { ParsedUser, RawEmotesMap, RawEmotesMeta } from '../types';

export const ASSETS_BASE = 'https://assets.najtik.stream';

export function parseEmotes(
  metaData: RawEmotesMeta,
  mapData: RawEmotesMap,
): ParsedUser[] {
  return Object.entries(mapData).map(([username, entries]) => {
    const emotes = entries.flatMap((entry) => {
      if (!entry.id || !entry.t) return [];

      const imagePath = metaData[entry.id]?.u;
      if (!imagePath) return [];

      return [{
        id: entry.id,
        trigger: entry.t,
        fullImageUrl: new URL(imagePath, `${ASSETS_BASE}/`).toString(),
      }];
    });

    return { username, emotes };
  });
}
