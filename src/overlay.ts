import type { CSSProperties } from 'react';
import type { TargetAndTransition, Transition } from 'framer-motion';

export type Condition =
  | { type: 'hover' }
  | { type: 'random'; chance: number };

export interface AnimationSpec {
  initial?: TargetAndTransition;
  animate?: TargetAndTransition;
  exit?: TargetAndTransition;
  transition?: Transition;
  whileHover?: TargetAndTransition;
  whileTap?: TargetAndTransition;
    variants?: {
    hidden?: TargetAndTransition;
    visible?: TargetAndTransition;
  };
}

export interface CursorConfig {
  url: string;
  fallback?: string;
  minLevel?: number;
  hotspotX?: number;
  hotspotY?: number;
}

export interface OverlayElement {
  id: string;
  type: 'img' | 'div' | 'video' | 'svg' | 'svg-path' | 'svg-circle' | 'svg-rect' | 'html';
  minLevel?: number;
  maxLevel?: number;
  conditions?: Condition[];
  src?: string;
  content?: string;
  style?: CSSProperties;
  animation?: AnimationSpec;
  children?: OverlayElement[];
  cursor?: CursorConfig;
  hoverCursor?: CursorConfig;

  viewBox?: string;
  d?: string;
  cx?: number | string;
  cy?: number | string;
  r?: number | string;
  x?: number | string;
  y?: number | string;
  width?: number | string;
  height?: number | string;
  fill?: string;
  stroke?: string;
  strokeWidth?: number | string;
  vectorEffect?: 'non-scaling-stroke' | 'none';
}

export interface OverlayConfig {
  base?: {
    style?: CSSProperties;
    animation?: AnimationSpec;
  };
  cursor?: CursorConfig;
  layers?: {
    background?: OverlayElement[];
    midground?: OverlayElement[];
    foreground?: OverlayElement[];
    aboveText?: OverlayElement[];
  };
  elements?: OverlayElement[];
}