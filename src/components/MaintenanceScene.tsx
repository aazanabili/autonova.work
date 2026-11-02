'use client';

/**
 * MaintenanceScene — the hero's signature animated SVG.
 *
 * A flat "car maintenance" vignette: a car with its hood open, a mechanic
 * tightening a wrench on the engine, a toolbox on the ground and floating
 * service chips (oil, inspection, tire, battery). Steam rises from the
 * engine, the mechanic's arm works, the chips drift. All motion runs
 * through one GSAP context and is skipped when the visitor prefers
 * reduced motion.
 */

import { useLayoutEffect, useRef } from 'react';
import { gsap } from 'gsap';

export default function MaintenanceScene() {
  const scope = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    const ctx = gsap.context(() => {
      /* ── gentle entrance ─────────────────────────────────── */
      gsap.from('.ms-reveal', {
        opacity: 0,
        scale: 0.94,
        duration: 1,
        stagger: 0.12,
        ease: 'power3.out',
      });

      /* ── the mechanic works the wrench ───────────────────── */
      gsap.fromTo(
        '.ms-arm',
        { rotation: -7 },
        {
          rotation: 7,
          svgOrigin: '166 322',
          duration: 1.5,
          yoyo: true,
          repeat: -1,
          ease: 'sine.inOut',
        },
      );

      /* ── steam rises from the engine ─────────────────────── */
      gsap.utils.toArray<SVGCircleElement>('.ms-steam').forEach((puff, i) => {
        gsap.fromTo(
          puff,
          { y: 6, opacity: 0.55, scale: 0.7 },
          {
            y: -34,
            opacity: 0,
            scale: 1.5,
            duration: 2.4,
            repeat: -1,
            repeatDelay: 0.5,
            delay: i * 0.7,
            ease: 'power1.out',
          },
        );
      });

      /* ── service chips drift like floating dashboards ────── */
      gsap.utils.toArray<SVGGElement>('.ms-chip').forEach((chip, i) => {
        gsap.to(chip, {
          y: i % 2 ? -10 : 10,
          rotation: i % 2 ? 2.2 : -2.2,
          transformOrigin: '50% 50%',
          duration: 3 + i * 0.4,
          yoyo: true,
          repeat: -1,
          ease: 'sine.inOut',
          delay: i * 0.35,
        });
      });

      /* ── the car breathes on its suspension ──────────────── */
      gsap.to('.ms-car', {
        y: -5,
        duration: 2.6,
        yoyo: true,
        repeat: -1,
        ease: 'sine.inOut',
      });

      /* ── sparks at the work point ────────────────────────── */
      gsap.utils.toArray<SVGCircleElement>('.ms-spark').forEach((spark, i) => {
        gsap.fromTo(
          spark,
          { opacity: 0, scale: 0.2 },
          {
            opacity: 1,
            scale: 1,
            duration: 0.5,
            repeat: -1,
            yoyo: true,
            repeatDelay: 1.2 + i * 0.4,
            ease: 'power1.out',
            delay: i * 0.35,
          },
        );
      });

      /* ── floating dust ───────────────────────────────────── */
      gsap.utils.toArray<SVGCircleElement>('.ms-dot').forEach((dot, i) => {
        gsap.to(dot, {
          y: -14 - (i % 4) * 5,
          x: i % 2 ? 7 : -7,
          duration: 3.2 + (i % 3),
          yoyo: true,
          repeat: -1,
          ease: 'sine.inOut',
          delay: i * 0.25,
        });
      });
    }, scope);

    return () => ctx.revert();
  }, []);

  return (
    <div className="maintenance-scene" ref={scope} aria-hidden="true">
      <svg viewBox="0 0 640 520" role="presentation" focusable="false">
        <defs>
          <radialGradient id="ms-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="rgba(66,165,245,0.16)" />
            <stop offset="100%" stopColor="rgba(66,165,245,0)" />
          </radialGradient>
          <linearGradient id="ms-body-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#2c4f7c" />
            <stop offset="55%" stopColor="#1a3a5c" />
            <stop offset="100%" stopColor="#122743" />
          </linearGradient>
          <pattern id="ms-grid" width="26" height="26" patternUnits="userSpaceOnUse">
            <path d="M 26 0 L 0 0 0 26" fill="none" stroke="rgba(66,165,245,0.10)" strokeWidth="1" />
          </pattern>
        </defs>

        {/* backdrop */}
        <rect x="8" y="8" width="624" height="504" rx="28" fill="url(#ms-grid)" opacity="0.55" />
        <circle cx="320" cy="270" r="270" fill="url(#ms-glow)" />

        {/* ground shadow */}
        <ellipse cx="345" cy="428" rx="235" ry="16" fill="rgba(0,0,0,0.28)" className="ms-reveal" />

        {/* ── the car, hood open ─────────────────────────────── */}
        <g className="ms-reveal ms-car" transform="translate(30, 78)">
          <path
            d="M 152 297 L 152 270 C 152 254 160 245 176 241 L 236 224 C 253 194 281 181 317 181 L 384 181 C 418 181 444 195 454 224 L 487 238 C 503 244 511 254 511 270 L 511 297 L 478 297 Q 435 250 392 297 L 268 297 Q 225 250 182 297 Z"
            fill="url(#ms-body-grad)"
            stroke="rgba(66,165,245,0.45)"
            strokeWidth="2"
          />
          <path
            d="M 252 226 C 267 198 288 190 316 190 L 380 190 C 410 190 431 202 440 226 Z"
            fill="rgba(66,165,245,0.28)"
            stroke="rgba(144,202,249,0.5)"
            strokeWidth="1.5"
          />
          <line x1="336" y1="191" x2="336" y2="226" stroke="rgba(144,202,249,0.5)" strokeWidth="1.5" />
          <rect x="488" y="252" width="18" height="8" rx="4" fill="#e53935" opacity="0.85" />
          <rect x="156" y="252" width="16" height="8" rx="4" fill="#90caf9" opacity="0.8" />

          {/* open hood, hinged at the windshield base */}
          <rect
            x="150"
            y="217"
            width="92"
            height="11"
            rx="5.5"
            fill="#2c4f7c"
            stroke="rgba(66,165,245,0.55)"
            strokeWidth="2"
            transform="rotate(52 236 224)"
          />

          {/* engine block under the hood */}
          <rect x="188" y="234" width="58" height="24" rx="6" fill="#0f2036" stroke="rgba(144,202,249,0.5)" strokeWidth="1.5" />
          <circle cx="202" cy="246" r="6.5" fill="rgba(66,165,245,0.65)" />
          <rect x="215" y="239" width="25" height="5" rx="2.5" fill="rgba(66,165,245,0.65)" />
          <rect x="215" y="248" width="17" height="4" rx="2" fill="rgba(144,202,249,0.55)" />

          {/* wheels */}
          {[225, 435].map((cx) => (
            <g key={cx}>
              <circle cx={cx} cy="297" r="40" fill="#0b1524" stroke="rgba(66,165,245,0.35)" strokeWidth="2" />
              <circle cx={cx} cy="297" r="21" fill="#1a3a5c" stroke="rgba(144,202,249,0.55)" strokeWidth="1.5" />
              {[0, 72, 144, 216, 288].map((a) => (
                <line
                  key={a}
                  x1={cx}
                  y1="297"
                  x2={cx + 17 * Math.cos((a * Math.PI) / 180)}
                  y2={297 + 17 * Math.sin((a * Math.PI) / 180)}
                  stroke="rgba(144,202,249,0.55)"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              ))}
              <circle cx={cx} cy="297" r="5" fill="#42a5f5" />
            </g>
          ))}
        </g>

        {/* ── steam from the engine ──────────────────────────── */}
        <g>
          {[
            [252, 300], [266, 293], [243, 289],
          ].map(([cx, cy], i) => (
            <circle
              key={i}
              className="ms-steam"
              cx={cx}
              cy={cy}
              r={i === 0 ? 8 : i === 1 ? 6 : 7}
              fill="rgba(144,202,249,0.35)"
            />
          ))}
        </g>

        {/* ── the mechanic ───────────────────────────────────── */}
        <g className="ms-reveal">
          {/* back arm */}
          <rect x="118" y="322" width="11" height="38" rx="5.5" fill="#24446b" stroke="rgba(66,165,245,0.35)" strokeWidth="1.5" transform="rotate(16 123 326)" />
          {/* legs + shoes */}
          <rect x="132" y="368" width="13" height="50" rx="6" fill="#122743" stroke="rgba(66,165,245,0.3)" strokeWidth="1.5" />
          <rect x="152" y="368" width="13" height="50" rx="6" fill="#122743" stroke="rgba(66,165,245,0.3)" strokeWidth="1.5" />
          <rect x="127" y="412" width="22" height="9" rx="4.5" fill="#0b1524" />
          <rect x="147" y="412" width="22" height="9" rx="4.5" fill="#0b1524" />
          {/* torso */}
          <rect x="124" y="312" width="48" height="62" rx="17" fill="#2c4f7c" stroke="rgba(66,165,245,0.5)" strokeWidth="2" />
          <rect x="135" y="331" width="26" height="7" rx="3.5" fill="rgba(66,165,245,0.5)" />
          {/* head + cap */}
          <circle cx="148" cy="290" r="16" fill="#90caf9" stroke="rgba(66,165,245,0.5)" strokeWidth="1.5" />
          <path d="M 132 285 A 16 16 0 0 1 164 285 L 178 288 L 163 293 Z" fill="#e53935" />
          {/* working arm + wrench */}
          <g className="ms-arm">
            <rect x="162" y="316" width="48" height="12" rx="6" fill="#2c4f7c" stroke="rgba(66,165,245,0.45)" strokeWidth="1.5" />
            <circle cx="210" cy="322" r="8" fill="#90caf9" stroke="rgba(66,165,245,0.5)" strokeWidth="1.5" />
            <rect x="217" y="288" width="9" height="32" rx="4.5" fill="#42a5f5" />
            <circle cx="221.5" cy="282" r="10" fill="none" stroke="#42a5f5" strokeWidth="7" />
          </g>
        </g>

        {/* sparks at the work point */}
        <g>
          {[
            [236, 306], [248, 299], [231, 294],
          ].map(([cx, cy], i) => (
            <circle key={i} className="ms-spark" cx={cx} cy={cy} r={i % 2 ? 3 : 4} fill="#ff8a80" opacity="0" />
          ))}
        </g>

        {/* ── toolbox ────────────────────────────────────────── */}
        <g className="ms-reveal">
          <rect x="552" y="382" width="68" height="34" rx="7" fill="#1e3a5c" stroke="rgba(66,165,245,0.45)" strokeWidth="2" />
          <path d="M 568 382 Q 586 364 604 382" fill="none" stroke="#42a5f5" strokeWidth="5" strokeLinecap="round" />
          <line x1="552" y1="399" x2="620" y2="399" stroke="rgba(66,165,245,0.35)" strokeWidth="1.5" />
          <rect x="580" y="392" width="12" height="6" rx="3" fill="#42a5f5" opacity="0.85" />
          <rect x="566" y="356" width="7" height="26" rx="3.5" fill="#90caf9" transform="rotate(-12 569 369)" />
          <rect x="592" y="352" width="7" height="30" rx="3.5" fill="#42a5f5" transform="rotate(10 595 367)" />
        </g>

        {/* ── floating service chips ─────────────────────────── */}
        {/* oil can */}
        <g className="ms-reveal ms-chip">
          <rect x="70" y="118" width="62" height="62" rx="17" fill="rgba(66,165,245,0.12)" stroke="rgba(66,165,245,0.4)" strokeWidth="1.5" />
          <rect x="86" y="146" width="24" height="17" rx="4" fill="#42a5f5" />
          <path d="M 110 150 L 122 142 L 124 148 L 113 155 Z" fill="#42a5f5" />
          <rect x="88" y="139" width="12" height="7" rx="3.5" fill="#42a5f5" />
          <circle cx="122" cy="160" r="4" fill="#90caf9" />
        </g>
        {/* clipboard with check */}
        <g className="ms-reveal ms-chip">
          <rect x="268" y="76" width="62" height="62" rx="17" fill="rgba(66,165,245,0.12)" stroke="rgba(66,165,245,0.4)" strokeWidth="1.5" />
          <rect x="286" y="90" width="26" height="34" rx="4" fill="none" stroke="#90caf9" strokeWidth="3" />
          <rect x="293" y="85" width="12" height="8" rx="3" fill="#42a5f5" />
          <path d="M 291 108 L 297 115 L 308 100" fill="none" stroke="#e53935" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
        </g>
        {/* tire */}
        <g className="ms-reveal ms-chip">
          <rect x="472" y="104" width="62" height="62" rx="17" fill="rgba(66,165,245,0.12)" stroke="rgba(66,165,245,0.4)" strokeWidth="1.5" />
          <circle cx="503" cy="135" r="18" fill="none" stroke="#42a5f5" strokeWidth="7" />
          <circle cx="503" cy="135" r="7" fill="#90caf9" />
          {[0, 90, 180, 270].map((a) => (
            <line
              key={a}
              x1={503 + 14 * Math.cos((a * Math.PI) / 180)}
              y1={135 + 14 * Math.sin((a * Math.PI) / 180)}
              x2={503 + 21 * Math.cos((a * Math.PI) / 180)}
              y2={135 + 21 * Math.sin((a * Math.PI) / 180)}
              stroke="#90caf9"
              strokeWidth="3"
              strokeLinecap="round"
            />
          ))}
        </g>
        {/* battery */}
        <g className="ms-reveal ms-chip">
          <rect x="556" y="238" width="62" height="62" rx="17" fill="rgba(66,165,245,0.12)" stroke="rgba(66,165,245,0.4)" strokeWidth="1.5" />
          <rect x="570" y="256" width="34" height="24" rx="4" fill="#42a5f5" />
          <rect x="575" y="251" width="8" height="5" rx="2" fill="#90caf9" />
          <rect x="591" y="251" width="8" height="5" rx="2" fill="#90caf9" />
          <path d="M 589 259 L 581 271 L 587 271 L 583 279 L 594 266 L 588 266 Z" fill="#ff8a80" />
        </g>

        {/* floating dust */}
        <g>
          {[
            [120, 250], [545, 330], [210, 165], [430, 180], [345, 120], [610, 380],
          ].map(([cx, cy], i) => (
            <circle key={i} className="ms-dot" cx={cx} cy={cy} r={i % 2 ? 2.5 : 3.5} fill="#42a5f5" opacity="0.35" />
          ))}
        </g>
      </svg>
    </div>
  );
}
