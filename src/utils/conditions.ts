import type { Condition } from '../overlay';

export function checkConditions(
  conditions: Condition[] | undefined,
  isHovered: boolean
): boolean {
  if (!conditions || conditions.length === 0) return true;

  return conditions.every((cond) => {
    switch (cond.type) {
      case 'hover':
        return isHovered;
      case 'random':
        return Math.random() < cond.chance;
      default:
        return true;
    }
  });
}