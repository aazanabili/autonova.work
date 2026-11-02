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

    if (reducedMotion) {
      gsap.set('.fade-in, .stagger-card, .hero-word', {
        opacity: 1,
        y: 0,
        clearProps: 'transform',
      });
      return;
    }

    const ctx = gsap.context(() => {
      // ── Scroll-triggered fade-ins ────────────────────────────────────────
      gsap.utils.toArray<HTMLElement>('.fade-in').forEach(element => {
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
          },
        );
      });

      // ── Card groups reveal in a staggered wave ───────────────────────────
      const cards = gsap.utils.toArray<HTMLElement>('.stagger-card');
      if (cards.length) {
        ScrollTrigger.batch(cards, {
          start: 'top 88%',
          onEnter: batch =>
            gsap.fromTo(
              batch,
              { opacity: 0, y: 44 },
              {
                opacity: 1,
                y: 0,
                duration: 0.75,
                ease: 'power3.out',
                stagger: 0.12,
                overwrite: true,
              },
            ),
        });
      }

      // ── Hero animations ──────────────────────────────────────────────────
      // Delays kept VERY short so the LCP element (.hero-subtitle) paints fast.
      gsap.fromTo(
        '.hero-word',
        { opacity: 0, y: 28 },
        {
          opacity: 1,
          y: 0,
          duration: 0.7,
          ease: 'power3.out',
          stagger: 0.055,
          delay: 0.05,
        },
      );

      const heroAnimations: Array<[string, number]> = [
        ['.hero-badge', 0.05],
        ['.hero-subtitle', 0.15], // ← LCP element: must paint ASAP
        ['.hero-buttons', 0.2],
        ['.hero-stats', 0.35],
        ['.hero-visual', 0.1],
      ];

      heroAnimations.forEach(([selector, delay]) => {
        const el = document.querySelector(selector);
        if (!el) return;
        gsap.fromTo(
          el,
          { opacity: 0, y: 26 },
          { opacity: 1, y: 0, duration: 0.7, delay, ease: 'power3.out' },
        );
      });

      // ── Navbar condenses once the page scrolls ───────────────────────────
      ScrollTrigger.create({
        start: 80,
        end: 'max',
        toggleClass: { targets: '.navbar', className: 'navbar--scrolled' },
      });

      // ── Light parallax for flagged elements ──────────────────────────────
      gsap.utils.toArray<HTMLElement>('[data-parallax]').forEach(element => {
        gsap.fromTo(
          element,
          { yPercent: -5 },
          {
            yPercent: 5,
            ease: 'none',
            scrollTrigger: {
              trigger: element.parentElement ?? element,
              start: 'top bottom',
              end: 'bottom top',
              scrub: true,
            },
          },
        );
      });
    });

    ctxRef.current = ctx;

    return () => {
      ctx.revert();
      ctxRef.current = null;
    };
  }, [pathname]);
}
