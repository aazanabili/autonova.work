import type { ReactNode } from 'react';
import s from './Pulse.module.css';

type Variant = 'card' | 'viewer' | 'thumb';

type FrameProps = {
  children: ReactNode;
  /**
   * `card` gets the full treatment (tilt, spotlight, zoom, parallax, reveal).
   * `viewer` and `thumb` keep the border, radius and shadow only — their
   * images are letterboxed or too small to move.
   */
  variant?: Variant;
  /** Stagger slot for the reveal; keep it equal to the position in the grid. */
  index?: number;
  /** Rendered as-is, so a caller can pass a real `<figcaption>`. */
  caption?: ReactNode;
  /** Set to false when an ancestor already carries `data-reveal`. */
  reveal?: boolean;
  className?: string;
};

/**
 * The single image surface of the Pulse system. Every content photo — service
 * cards, workshop gallery, the building, listing covers, the detail viewer and
 * its thumbnails — goes through it, so the border, the highlight and the
 * shadow are identical everywhere.
 *
 * The pointer and scroll behaviour is not implemented here: `motion.ts` finds
 * these nodes through `data-frame` and writes `--px`, `--py` and `--par` on
 * the one under the cursor. Without JavaScript the frame is simply a bordered,
 * rounded, shadowed image.
 */
export default function Frame({ children, variant = 'card', index = 0, caption, reveal, className }: FrameProps) {
  const animated = reveal ?? variant === 'card';
  const classes = className ? `${s.frame} ${className}` : s.frame;
  return (
    <div
      className={classes}
      data-frame={variant}
      data-reveal={animated ? '' : undefined}
      data-i={animated ? index : undefined}
    >
      {children}
      <i className={s.shine} aria-hidden="true" />
      {caption}
    </div>
  );
}
