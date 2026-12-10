import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import type { OverlayElement } from '../../overlay';
import { checkConditions } from '../../utils/conditions';

const ASSETS_BASE = 'https://assets.najtik.stream/black-market/overlays';
const HOVER_CURSOR_DEBOUNCE_MS = 50;

interface Props {
  element: OverlayElement;
  level: number;
  isHovered: boolean;
  animationState: "hidden" | "visible";
  animateOnMount: boolean;
}

export function OverlayElementView({
  element,
  level,
  isHovered,
  animationState,
  animateOnMount,
}: Props) {
  const [isElementHovered, setIsElementHovered] = useState(false);
  const hoverTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (hoverTimer.current) clearTimeout(hoverTimer.current);
    },
    [],
  );

  const setCursorHover = (hovered: boolean) => {
    if (!element.hoverCursor) return;
    if (hoverTimer.current) clearTimeout(hoverTimer.current);
    hoverTimer.current = setTimeout(() => {
      setIsElementHovered(hovered);
      hoverTimer.current = null;
    }, HOVER_CURSOR_DEBOUNCE_MS);
  };

  if (element.minLevel && level < element.minLevel) return null;
  if (element.maxLevel && level > element.maxLevel) return null;
  if (!checkConditions(element.conditions, isHovered)) return null;

  const activeCursor =
    isElementHovered && element.hoverCursor
      ? element.hoverCursor
      : element.cursor;

  const cursorStyle: React.CSSProperties = activeCursor
    ? {
        cursor: `url("${activeCursor.url}") ${activeCursor.hotspotX ?? 0} ${activeCursor.hotspotY ?? 0}, ${activeCursor.fallback ?? 'pointer'}`,
        pointerEvents: 'auto',
      }
    : {};
    
  const interactionStyle =
    element.animation?.whileHover || element.animation?.whileTap || element.hoverCursor
      ? { pointerEvents: 'auto' as const }
      : {};

  const finalStyle: React.CSSProperties = {
    ...element.style,
    ...cursorStyle,
    ...interactionStyle,
  };

  const anim = element.animation ?? {};
  

  const hasVariants = !!anim.variants;

  const motionProps = {
    style: finalStyle,
    initial: animateOnMount ? (hasVariants ? 'hidden' : anim.initial) : false,
    animate: hasVariants ? animationState : anim.animate,
    variants: anim.variants,
    exit: anim.exit,
    transition: anim.transition,
    whileHover: anim.whileHover,
    whileTap: anim.whileTap,
    onMouseEnter: () => setCursorHover(true),
    onMouseLeave: () => setCursorHover(false),
  };

  const resolveUrl = (url?: string): string | undefined => {
    if (!url) return undefined;
    return url.startsWith('http') ? url : `${ASSETS_BASE}${url}`;
  };

  switch (element.type) {
    case 'img':
      return (
        <motion.img
          key={element.id}
          {...motionProps}
          src={resolveUrl(element.src)}
          alt=""
          draggable={false}
        />
      );

    case 'video':
      return (
        <motion.video
          key={element.id}
          {...motionProps}
          src={resolveUrl(element.src)}
          autoPlay
          loop
          muted
          playsInline
        />
      );

    case 'div':
      return (
        <motion.div key={element.id} {...motionProps}>
          {element.children?.map((child) => (
            <OverlayElementView
              key={child.id}
              element={child}
              level={level}
              isHovered={isHovered}
              animationState={animationState}
              animateOnMount={animateOnMount}
            />
          ))}
        </motion.div>
      );

    case 'html':
      return (
        <motion.div
          key={element.id}
          {...motionProps}
          dangerouslySetInnerHTML={{ __html: element.content ?? '' }}
        />
      );

    case 'svg':
      return (
        <motion.svg
          key={element.id}
          {...motionProps}
          viewBox={element.viewBox}
          preserveAspectRatio="none"
        >
          {element.children?.map((child) => (
            <OverlayElementView
              key={child.id}
              element={child}
              level={level}
              isHovered={isHovered}
              animationState={animationState}
              animateOnMount={animateOnMount}
            />
          ))}
        </motion.svg>
      );

    case 'svg-path':
      return (
        <motion.path
          key={element.id}
          {...motionProps}
          d={element.d}
          fill={element.fill ?? 'none'}
          stroke={element.stroke}
          strokeWidth={element.strokeWidth}
          vectorEffect={element.vectorEffect}
        />
      );

    case 'svg-circle':
      return (
        <motion.circle
          key={element.id}
          {...motionProps}
          cx={element.cx}
          cy={element.cy}
          r={element.r}
          fill={element.fill ?? 'none'}
          stroke={element.stroke}
          strokeWidth={element.strokeWidth}
        />
      );

    case 'svg-rect':
      return (
        <motion.rect
          key={element.id}
          {...motionProps}
          x={element.x}
          y={element.y}
          width={element.width}
          height={element.height}
          fill={element.fill ?? 'none'}
          stroke={element.stroke}
          strokeWidth={element.strokeWidth}
        />
      );

    default:
      console.warn(`Neznámý typ elementu: ${element.type}`);
      return null;
  }
}