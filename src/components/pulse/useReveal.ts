'use client';

import { useEffect, type RefObject } from 'react';
import { mountMotion } from './motion';

/**
 * Mounts the shell-wide motion engine (reveals, parallax, progress bar,
 * pointer spotlight and magnetic buttons) for the life of the component and
 * tears it down on unmount. `root` must point at the element that owns the
 * `js` class — everything the engine animates lives underneath it.
 */
export function useReveal(root: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const node = root.current;
    if (!node) return;
    return mountMotion(node);
  }, [root]);
}

export default useReveal;
