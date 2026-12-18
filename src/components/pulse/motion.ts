import s from './Pulse.module.css';

/**
 * One delegated motion engine for the whole Pulse shell.
 *
 * Nothing here is required to read the page: every reveal rule in the
 * stylesheet is scoped to the shell's `js` class, and this module is the only
 * place that adds that class. So a shell without JavaScript (or with scripting
 * disabled) renders the finished, fully visible layout.
 *
 * Budget:
 *   - one `IntersectionObserver` drives every reveal (replays on re-entry),
 *   - one rAF loop reads every frame box first and writes afterwards, so the
 *     parallax and the progress bar never interleave reads and writes,
 *   - one delegated passive `pointermove` writes `--px` / `--py` on the card
 *     under the cursor only, and pulls the magnetic buttons by at most 6px,
 *   - coarse pointers and `prefers-reduced-motion` get no pointer listeners and
 *     no scroll loop at all — the static result is the final result.
 */

const FRAME = '[data-frame]';
const REVEAL = '[data-reveal]';
const MAGNET = '[data-magnet]';
const PROGRESS = '[data-progress]';

/** Hard cap for the magnetic pull, in CSS pixels. */
const MAGNET_RANGE = 6;
/** Fraction of the cursor offset that is applied as pull. */
const MAGNET_STRENGTH = 0.24;

const clamp = (value: number, limit: number) => Math.max(-limit, Math.min(limit, value));

export function mountMotion(root: HTMLElement): () => void {
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  const fine = window.matchMedia('(hover: hover) and (pointer: fine)');
  const seen = new Set<HTMLElement>();

  let frames: HTMLElement[] = [];
  let tops = new Float64Array(0);
  let heights = new Float64Array(0);
  let bar: HTMLElement | null = null;
  let loop = 0;
  let rescanFrame = 0;
  let hot: HTMLElement | null = null;
  let magnet: HTMLElement | null = null;

  const observer = new IntersectionObserver(
    entries => {
      for (const entry of entries) {
        if (entry.target instanceof HTMLElement) entry.target.classList.toggle(s.in, entry.isIntersecting);
      }
    },
    { rootMargin: '0px 0px -8% 0px', threshold: 0.05 },
  );

  /** Re-reads the DOM: language switches and filters swap frames and reveals. */
  function rescan() {
    bar = root.querySelector<HTMLElement>(PROGRESS);
    frames = Array.from(root.querySelectorAll<HTMLElement>(FRAME));
    tops = new Float64Array(frames.length);
    heights = new Float64Array(frames.length);
    for (const el of root.querySelectorAll<HTMLElement>(REVEAL)) {
      if (seen.has(el)) continue;
      seen.add(el);
      el.style.setProperty('--i', el.dataset.i ?? '0');
      observer.observe(el);
    }
    for (const el of seen) {
      if (el.isConnected) continue;
      seen.delete(el);
      observer.unobserve(el);
    }
  }

  /** One read pass, then one write pass — never interleaved. */
  function paint() {
    loop = 0;
    const viewport = window.innerHeight;
    for (let i = 0; i < frames.length; i++) {
      const box = frames[i].getBoundingClientRect();
      tops[i] = box.top;
      heights[i] = box.height;
    }
    for (let i = 0; i < frames.length; i++) {
      if (heights[i] <= 0 || tops[i] > viewport || tops[i] + heights[i] < 0) continue;
      const span = viewport + heights[i];
      const progress = Math.min(1, Math.max(0, (viewport - tops[i]) / span)) * 2 - 1;
      frames[i].style.setProperty('--par', progress.toFixed(3));
    }
    if (!bar) return;
    const max = document.documentElement.scrollHeight - viewport;
    const ratio = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
    bar.style.transform = `scaleX(${ratio.toFixed(4)})`;
  }

  function onScroll() {
    if (!loop) loop = requestAnimationFrame(paint);
  }

  function releaseCard() {
    if (!hot) return;
    hot.classList.remove(s.hot);
    hot.style.removeProperty('--px');
    hot.style.removeProperty('--py');
    hot = null;
  }

  function releaseMagnet() {
    if (!magnet) return;
    magnet.style.translate = '';
    magnet = null;
  }

  /** Hands the hovered card and magnet over to the engine, releasing the old ones. */
  function hover(card: HTMLElement | null, pull: HTMLElement | null) {
    if (card !== hot) {
      releaseCard();
      hot = card;
      if (card) card.classList.add(s.hot);
    }
    if (pull !== magnet) {
      releaseMagnet();
      magnet = pull;
    }
  }

  /** Writes `--px` / `--py` from a box that was already measured this frame. */
  function paintCard(card: HTMLElement | null, box: DOMRect | null, x: number, y: number) {
    if (!card || !box) return;
    card.style.setProperty('--px', ((x - box.left) / Math.max(1, box.width) * 100).toFixed(2));
    card.style.setProperty('--py', ((y - box.top) / Math.max(1, box.height) * 100).toFixed(2));
  }

  /** Writes the capped magnetic pull from a box that was already measured. */
  function paintMagnet(pull: HTMLElement | null, box: DOMRect | null, x: number, y: number) {
    if (!pull || !box) return;
    const dx = clamp((x - (box.left + box.width / 2)) * MAGNET_STRENGTH, MAGNET_RANGE);
    const dy = clamp((y - (box.top + box.height / 2)) * MAGNET_STRENGTH, MAGNET_RANGE);
    pull.style.translate = `${dx.toFixed(2)}px ${dy.toFixed(2)}px`;
  }

  function onPointer(event: PointerEvent) {
    const target = event.target instanceof Element ? event.target : null;
    const card = target?.closest<HTMLElement>(FRAME) ?? null;
    const pull = target?.closest<HTMLElement>(MAGNET) ?? null;
    // One read pass before the first write: both boxes are measured up front,
    // so a pointer frame never interleaves a layout read with a style write.
    const cardBox = card?.getBoundingClientRect() ?? null;
    const pullBox = pull?.getBoundingClientRect() ?? null;
    hover(card, pull);
    paintCard(card, cardBox, event.clientX, event.clientY);
    paintMagnet(pull, pullBox, event.clientX, event.clientY);
  }

  function release() {
    releaseCard();
    releaseMagnet();
  }

  function bindPointer() {
    if (calm.matches || !fine.matches) return;
    root.addEventListener('pointermove', onPointer, { passive: true });
    root.addEventListener('pointerleave', release, { passive: true });
  }

  function unbindPointer() {
    root.removeEventListener('pointermove', onPointer);
    root.removeEventListener('pointerleave', release);
    release();
  }

  /** Reduced motion: drop every inline value the engine wrote and stay still. */
  function settle() {
    for (const el of frames) el.style.removeProperty('--par');
    if (bar) bar.style.transform = 'none';
    unbindPointer();
  }

  function sync() {
    if (calm.matches) {
      settle();
      return;
    }
    // The media queries can flip back and forth: drop the previous listeners
    // first, so a re-sync never leaves a stale pointer binding behind.
    unbindPointer();
    bindPointer();
    onScroll();
  }

  const mutations = new MutationObserver(() => {
    if (rescanFrame) return;
    rescanFrame = requestAnimationFrame(() => {
      rescanFrame = 0;
      rescan();
      onScroll();
    });
  });

  root.classList.add(s.js);
  rescan();
  mutations.observe(root, { childList: true, subtree: true });
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });
  calm.addEventListener('change', sync);
  fine.addEventListener('change', sync);
  sync();

  return () => {
    cancelAnimationFrame(loop);
    cancelAnimationFrame(rescanFrame);
    observer.disconnect();
    mutations.disconnect();
    window.removeEventListener('scroll', onScroll);
    window.removeEventListener('resize', onScroll);
    calm.removeEventListener('change', sync);
    fine.removeEventListener('change', sync);
    unbindPointer();
    root.classList.remove(s.js);
  };
}
