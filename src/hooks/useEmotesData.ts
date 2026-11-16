import { useEffect, useMemo, useRef, useState } from 'react';
import type { RawEmotesMap, RawEmotesMeta } from '../types';
import { parseEmotes } from '../utils/parseEmotes';

const API_BASE = 'https://najtik.stream';
const MAP_POLL_INTERVAL_MS = 60_000;

export function useEmotesData() {
  const [metaData, setMetaData] = useState<RawEmotesMeta | null>(null);
  const [mapData, setMapData] = useState<RawEmotesMap | null>(null);
  const [metaError, setMetaError] = useState<string | null>(null);
  const [mapError, setMapError] = useState<string | null>(null);
  const lastEtag = useRef<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    async function fetchMeta() {
      try {
        const response = await fetch(`${API_BASE}/emotes-meta.json`, {
          signal: controller.signal,
        });
        if (!response.ok) {
          throw new Error(`Request failed with status ${response.status}`);
        }

        const data = await response.json() as RawEmotesMeta;
        if (!controller.signal.aborted) {
          setMetaData(data);
          setMetaError(null);
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          const message = error instanceof Error ? error.message : String(error);
          setMetaError(`Failed to load emote metadata: ${message}`);
        }
      }
    }

    void fetchMeta();
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let timeout: ReturnType<typeof setTimeout> | undefined;

    async function fetchMap() {
      try {
        const response = await fetch(`${API_BASE}/emotes-map.json`, {
          cache: 'no-cache',
          headers: lastEtag.current ? { 'If-None-Match': lastEtag.current } : {},
          signal: controller.signal,
        });

        if (response.status === 304) {
          if (!controller.signal.aborted) setMapError(null);
          return;
        }
        if (!response.ok) {
          throw new Error(`Request failed with status ${response.status}`);
        }

        const data = await response.json() as RawEmotesMap;
        if (!controller.signal.aborted) {
          setMapData(data);
          lastEtag.current = response.headers.get('ETag');
          setMapError(null);
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          const message = error instanceof Error ? error.message : String(error);
          setMapError(`Failed to load emote map: ${message}`);
        }
      } finally {
        if (!controller.signal.aborted) {
          timeout = setTimeout(() => void fetchMap(), MAP_POLL_INTERVAL_MS);
        }
      }
    }

    void fetchMap();
    return () => {
      controller.abort();
      if (timeout) clearTimeout(timeout);
    };
  }, []);

  const users = useMemo(
    () => metaData && mapData ? parseEmotes(metaData, mapData) : [],
    [metaData, mapData],
  );

  return {
    users,
    isLoading: metaData === null || mapData === null,
    error: metaError ?? mapError,
  };
}
