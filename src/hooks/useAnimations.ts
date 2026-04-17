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

    const ctx = gsap.context(() => {
      gsap.utils.toArray<HTMLElement>('.fade-in').forEach(element => {
        gsap.fromTo(element,
          { opacity: 0, y: 50 },
          {
            opacity: 1,
            y: 0,
            duration: 1,
            ease: 'power3.out',
            scrollTrigger: {
              trigger: element,
              start: 'top 85%',
              toggleActions: 'play none none none',
            },
          }
        );
      });

      // Only run hero animations if the elements exist
      if (document.querySelector('.hero-badge')) {
        gsap.from('.hero-badge', { opacity: 0, y: 30, duration: 0.8, delay: 0.2 });
      }
      if (document.querySelector('.hero-title')) {
        gsap.from('.hero-title', { opacity: 0, y: 50, duration: 1, delay: 0.4 });
      }
      if (document.querySelector('.hero-subtitle')) {
        gsap.from('.hero-subtitle', { opacity: 0, y: 30, duration: 0.8, delay: 0.6 });
      }
      if (document.querySelector('.hero-buttons')) {
        gsap.from('.hero-buttons', { opacity: 0, y: 30, duration: 0.8, delay: 0.8 });
      }
      if (document.querySelector('.hero-stats')) {
        gsap.from('.hero-stats', { opacity: 0, y: 30, duration: 0.8, delay: 1.0 });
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
      gsap.to(card, { scale: 1.02, duration: 0.4, ease: 'power2.out' });
      const image = card.querySelector<HTMLElement>('.car-image');
      if (image) {
        gsap.to(image, { scale: 1.1, duration: 0.5, ease: 'power2.out' });
      }
    };

    const handleMouseLeave = (e: Event) => {
      const card = e.currentTarget as HTMLElement;
      gsap.to(card, { scale: 1, duration: 0.4, ease: 'power2.out' });
      const image = card.querySelector<HTMLElement>('.car-image');
      if (image) {
        gsap.to(image, { scale: 1, duration: 0.5, ease: 'power2.out' });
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
