import type { CSSProperties } from 'react';


export type ChatMessagePayload = {
  user: string;
  displayName: string;
  message: string;
  color?: string;
  isMod?: boolean;
  isSub?: boolean;
  subAge?: string | number;
  isVip?: boolean;
  tags?: string[];
};

export type ShopPayload = {
  user: string;
  message: string;
};

export interface RawEmoteMetaEntry {
  u: string;
}

export type RawEmotesMeta = Record<string, RawEmoteMetaEntry>;

export interface RawEmoteMapEntry {
  id?: string;
  t?: string;
}

export type RawEmotesMap = Record<string, RawEmoteMapEntry[]>;

export interface OverlayElement {
  id: string;
  type: 'div' | 'img' | string;
  src?: string;
  style: CSSProperties;
  minLevel?: number;
}

export interface OverlayConfig {
  elements: OverlayElement[];
}

export type RawOverlaysMap = Record<string, string>;
export type RawOverlaysMeta = Record<string, OverlayConfig>;

export interface ParsedUser {
  username: string;
  emotes: {
    id: string;
    trigger: string;
    fullImageUrl: string;
  }[];
}



