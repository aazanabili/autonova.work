'use client';

import { useEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { usePathname } from 'next/navigation';

if (typeof window !== 'undefined') {
  gsap.registerPlugin(ScrollTrigger);
}

export function useAnimations() {
  const pathname = usePathname();
  const ctxRef = useRef<gsap.Context | null>(null);

  useEffect(() => {
    if (ctxRef.current) {
      ctxRef.current.revert();
    }

    ScrollTrigger.refresh();

    // Respect user's motion preference — skip animation entirely if requested
    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const ctx = gsap.context(() => {
      // ── Scroll-triggered fade-ins ────────────────────────────────────────
      gsap.utils.toArray<HTMLElement>('.fade-in').forEach(element => {
        if (reducedMotion) {
          gsap.set(element, { opacity: 1, y: 0 });
          return;
        }
        gsap.fromTo(
          element,
          { opacity: 0, y: 40 },
          {
            opacity: 1,
            y: 0,
            duration: 0.8,
            ease: 'power3.out',
            lazy: true, // reads values at tween-start → no forced reflow
            scrollTrigger: {
              trigger: element,
              start: 'top 85%',
              toggleActions: 'play none none none',
            },
          }
        );
      });

      // ── Hero animations ──────────────────────────────────────────────────
      // Delays kept VERY short so the LCP element (.hero-subtitle) paints fast.
      // Previous delays: badge 0.2, title 0.4, subtitle 0.6 → were adding ~600ms to LCP.
      const heroAnimations: Array<[string, number]> = [
        ['.hero-badge',    0.05],
        ['.hero-title',    0.10],
        ['.hero-subtitle', 0.15], // ← LCP element: must paint ASAP
        ['.hero-buttons',  0.20],
        ['.hero-stats',    0.25],
      ];

      for (const [selector, delay] of heroAnimations) {
        const el = document.querySelector(selector);
        if (!el) continue;

        if (reducedMotion) {
          gsap.set(el, { opacity: 1, y: 0 });
        } else {
          gsap.from(el, {
            opacity: 0,
            y: 20,
            duration: 0.55,
            delay,
            ease: 'power2.out',
            lazy: true,          // prevents forced reflow
            clearProps: 'will-change', // clean up compositor hint after animation
          });
        }
      }
    });

    ctxRef.current = ctx;

    return () => {
      ctx.revert();
      ctxRef.current = null;
    };
  }, [pathname]);
}

export function useCarCardEffects() {
  useEffect(() => {
    const cards = document.querySelectorAll<HTMLElement>('.car-card');

    const handleMouseEnter = (e: Event) => {
      const card = e.currentTarget as HTMLElement;
      gsap.to(card, { scale: 1.02, duration: 0.4, ease: 'power2.out', lazy: true });
      const image = card.querySelector<HTMLElement>('.car-image');
      if (image) {
        gsap.to(image, { scale: 1.1, duration: 0.5, ease: 'power2.out', lazy: true });
      }
    };

    const handleMouseLeave = (e: Event) => {
      const card = e.currentTarget as HTMLElement;
      gsap.to(card, { scale: 1, duration: 0.4, ease: 'power2.out', lazy: true });
      const image = card.querySelector<HTMLElement>('.car-image');
      if (image) {
        gsap.to(image, { scale: 1, duration: 0.5, ease: 'power2.out', lazy: true });
      }
    };

    cards.forEach(card => {
      card.addEventListener('mouseenter', handleMouseEnter);
      card.addEventListener('mouseleave', handleMouseLeave);
    });

    return () => {
      cards.forEach(card => {
        card.removeEventListener('mouseenter', handleMouseEnter);
        card.removeEventListener('mouseleave', handleMouseLeave);
      });
    };
  }, []);
}
