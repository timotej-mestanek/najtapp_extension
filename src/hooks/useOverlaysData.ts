import { useEffect, useRef, useState } from 'react';
import type {
  RawOverlaysMap,
  RawOverlaysMeta,
} from '../types';

const API_BASE = 'https://najtik.stream';
const MAP_POLL_INTERVAL_MS = 60_000;

export function useOverlaysData() {
  const [overlaysMetaData, setOverlaysMetaData] = useState<RawOverlaysMeta | null>(null);
  const [overlaysMapData, setOverlaysMapData] = useState<RawOverlaysMap | null>(null);
  const [overlaysMetaError, setOverlaysMetaError] = useState<string | null>(null);
  const [overlaysMapError, setOverlaysMapError] = useState<string | null>(null);
  const lastOverlaysEtag = useRef<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    async function fetchOverlaysMeta() {
      try {
        const response = await fetch(`${API_BASE}/overlays-meta.json`, {
          signal: controller.signal,
        });
        if (!response.ok) {
          throw new Error(`Request failed with status ${response.status}`);
        }

        const data = await response.json() as RawOverlaysMeta;
        if (!controller.signal.aborted) {
          setOverlaysMetaData(data);
          setOverlaysMetaError(null);
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          const message = error instanceof Error ? error.message : String(error);
          setOverlaysMetaError(`Failed to load overlay metadata: ${message}`);
        }
      }
    }

    void fetchOverlaysMeta();
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let timeout: ReturnType<typeof setTimeout> | undefined;

    async function fetchOverlaysMap() {
      try {
        const response = await fetch(`${API_BASE}/overlays-map.json`, {
          cache: 'no-cache',
          headers: lastOverlaysEtag.current
            ? { 'If-None-Match': lastOverlaysEtag.current }
            : {},
          signal: controller.signal,
        });

        if (response.status === 304) {
          if (!controller.signal.aborted) setOverlaysMapError(null);
          return;
        }
        if (!response.ok) {
          throw new Error(`Request failed with status ${response.status}`);
        }

        const data = await response.json() as RawOverlaysMap;
        if (!controller.signal.aborted) {
          setOverlaysMapData(data);
          lastOverlaysEtag.current = response.headers.get('ETag');
          setOverlaysMapError(null);
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          const message = error instanceof Error ? error.message : String(error);
          setOverlaysMapError(`Failed to load overlay map: ${message}`);
        }
      } finally {
        if (!controller.signal.aborted) {
          timeout = setTimeout(() => void fetchOverlaysMap(), MAP_POLL_INTERVAL_MS);
        }
      }
    }

    void fetchOverlaysMap();
    return () => {
      controller.abort();
      if (timeout) clearTimeout(timeout);
    };
  }, []);

  return {
    overlaysMetaData,
    overlaysMapData,
    error: overlaysMetaError ?? overlaysMapError,
  };
}
