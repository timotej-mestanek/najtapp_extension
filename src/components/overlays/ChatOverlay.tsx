import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import type { ReactNode } from 'react';
import type { OverlayConfig, OverlayElement } from '../../overlay';
import { OverlayElementView } from './OverlayElementView';
import styles from './ChatOverlay.module.css';

const CURSOR_DEBOUNCE_MS = 50;

interface MessageOverlayProps {
  children: ReactNode;
  overlayConfig?: OverlayConfig | null;
  level?: number;
  animateOnMount?: boolean;
}

export function MessageOverlay({
  children,
  overlayConfig,
  level = 1,
  animateOnMount = true,
}: MessageOverlayProps) {
  const [isHovered, setIsHovered] = useState(false);
  const [isCursorActive, setIsCursorActive] = useState(false);
  const cursorTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (cursorTimer.current) clearTimeout(cursorTimer.current);
    },
    [],
  );

  const scheduleCursor = (active: boolean) => {
    if (cursorTimer.current) clearTimeout(cursorTimer.current);
    cursorTimer.current = setTimeout(() => {
      setIsCursorActive(active);
      cursorTimer.current = null;
    }, CURSOR_DEBOUNCE_MS);
  };

  const layers = overlayConfig?.layers ?? (overlayConfig?.elements ? { midground: overlayConfig.elements } : {});
  const baseStyle = overlayConfig?.base?.style ?? {};
  const baseAnim = overlayConfig?.base?.animation ?? {};

  const defaultInitial = { opacity: 0, x: -12, y: 6 };
  const defaultVisible = { opacity: 1, x: 0, y: 0 };
  const defaultTransition = { duration: 0.3, ease: 'easeOut' as const };
  const defaultExit = { opacity: 0, x: -8 };

  let cursorStyle: React.CSSProperties = {};
  if (isCursorActive && overlayConfig?.cursor) {
    const cursor = overlayConfig.cursor;
    if (!cursor.minLevel || level >= cursor.minLevel) {
      cursorStyle = {
        cursor: `url("${cursor.url}") ${cursor.hotspotX ?? 0} ${cursor.hotspotY ?? 0}, ${cursor.fallback ?? 'auto'}`,
      };
    }
  }

  const animationState = 'visible';
  
  const hasBaseVariants = !!baseAnim.variants;

  const renderLayer = (elements: OverlayElement[] | undefined, zIndex = 0) => {
    if (!elements) return null;
    return (
      <div
        data-overlay-layer=""
        style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex }}
      >
        {elements.map((el) => (
          <OverlayElementView
            key={el.id}
            animationState={animationState}
            animateOnMount={animateOnMount}
            element={el}
            level={level}
            isHovered={isHovered}
          />
        ))}
      </div>
    );
  };

  return (
    <motion.article
      data-mr-overlay-root=""
      className={styles.overlay}
      initial={
        animateOnMount
          ? hasBaseVariants
            ? 'hidden'
            : (baseAnim.initial ?? defaultInitial)
          : false
      }
      animate={hasBaseVariants ? animationState : (baseAnim.animate ?? defaultVisible)}
      variants={baseAnim.variants}
      exit={baseAnim.exit ?? defaultExit}
      transition={baseAnim.transition ?? defaultTransition}
      whileHover={baseAnim.whileHover}
      onMouseEnter={() => {
        setIsHovered(true);
        scheduleCursor(true);
      }}
      onMouseLeave={() => {
        setIsHovered(false);
        scheduleCursor(false);
      }}
      style={{
        position: 'relative',
        ...baseStyle,
        ...cursorStyle,
      }}
    >
      {renderLayer(layers.background, 0)}
      {renderLayer(layers.midground, 5)}

      <div style={{ position: 'relative', zIndex: 10 }}>{children}</div>

      {renderLayer(layers.foreground, 15)}
      {renderLayer(layers.aboveText, 20)}
    </motion.article>
  );
}