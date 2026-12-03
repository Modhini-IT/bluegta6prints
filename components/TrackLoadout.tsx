"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./TrackLoadout.module.css";

export type WheelTrack = {
  key: string;
  title: string;
  label: string;
  description: string;
  proposed?: boolean;
  challenges: { id: string; title: string }[];
};

const WHEEL_CENTER = 250;
const OUTER_RADIUS = 224;
const INNER_RADIUS = 91;
const ICON_RADIUS = 160;
const STEP = 60;

const iconPaths = [
  "M4 12h4l3-7 4 14 3-7h2M12 2a10 10 0 1 0 0 20 10 10 0 1 0 0-20",
  "M12 2.5 17 5v5l-5 2.5L7 10V5zM7 10l-5 2.5v5L7 20l5-2.5v-5m5-2.5 5 2.5v5L17 20l-5-2.5M7 5l5 2.5L17 5M2 12.5 7 15l5-2.5 5 2.5 5-2.5M7 15v5m10-5v5m-5-12.5v5",
  "M3 21h18M5 21V9h6v12m2 0V5h6v16M7.5 12v1m0 3v1M16 8v1m0 3v1m0 3v1M5 6c0-2 2-3 4-3 0 2-1 4-4 4",
  "M12 16v5m-4 0h8M4 10a8 8 0 0 1 16 0M1.5 7a11 11 0 0 1 21 0M8 11a4 4 0 0 1 8 0m-4 1a2 2 0 1 0 0 4 2 2 0 0 0 0-4z",
  "M10 2.5 12 8l5.5 2-5.5 2-2 5.5L8 12l-5.5-2L8 8zM18 13l1 3 3 1-3 1-1 3-1-3-3-1 3-1zM18 3v4m-2-2h4",
  "M9 18h6m-5 3h4M8 15.5a6 6 0 1 1 8 0c-.6.5-1 1-1 2.5m-7-2.5c.6.5 1 1 1 2.5M12 13v5m-2-7 2 2 2-2M2 9h2m16 0h2",
];

function point(radius: number, angle: number) {
  const radians = (angle - 90) * Math.PI / 180;
  return [
    Number((WHEEL_CENTER + radius * Math.cos(radians)).toFixed(2)),
    Number((WHEEL_CENTER + radius * Math.sin(radians)).toFixed(2)),
  ];
}

function segment(angle: number) {
  const start = angle - 29;
  const end = angle + 29;
  return `M ${point(OUTER_RADIUS, start)} A ${OUTER_RADIUS} ${OUTER_RADIUS} 0 0 1 ${point(OUTER_RADIUS, end)}
    L ${point(INNER_RADIUS, end)} A ${INNER_RADIUS} ${INNER_RADIUS} 0 0 0 ${point(INNER_RADIUS, start)} Z`;
}

const slots = iconPaths.map((icon, index) => {
  const angle = index * STEP;
  return {
    icon,
    path: segment(angle),
    accent: `M ${point(OUTER_RADIUS + 6, angle - 21)} A 230 230 0 0 1 ${point(OUTER_RADIUS + 6, angle + 21)}`,
    position: point(ICON_RADIUS, angle),
  };
});

function ChallengeAction({ track }: { track: WheelTrack }) {
  const links = track.challenges;
  if (!links.length) {
    return <p className={styles.availability}>{track.proposed ? "Proposed addition for this prototype." : "No published challenges for this track yet."}</p>;
  }
  if (links.length === 1) {
    return <a className={styles.explore} href={`/problem-statements/${encodeURIComponent(links[0].id)}`}>Explore Challenges <span aria-hidden="true">↗</span></a>;
  }
  return (
    <details className={styles.challengeList}>
      <summary className={styles.explore}>Explore Challenges <span aria-hidden="true">+</span></summary>
      <ul>
        {links.map((challenge) => <li key={challenge.id}><a href={`/problem-statements/${encodeURIComponent(challenge.id)}`}>{challenge.title}</a></li>)}
      </ul>
    </details>
  );
}

export default function TrackLoadout({ tracks }: { tracks: WheelTrack[] }) {
  const [selection, setSelection] = useState({ index: 0, angle: 0 });
  const section = useRef<HTMLElement>(null);
  const consoleRef = useRef<HTMLDivElement>(null);
  const track = tracks[selection.index];

  useEffect(() => {
    if (!section.current || !consoleRef.current || !("IntersectionObserver" in window)) return;
    const root = section.current;
    const panel = consoleRef.current;
    let disposed = false;
    let media: ReturnType<typeof import("gsap").gsap.matchMedia> | undefined;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      void Promise.all([import("gsap"), import("gsap/ScrollTrigger")]).then(([{ gsap }, { ScrollTrigger }]) => {
        if (disposed) return;
        gsap.registerPlugin(ScrollTrigger);
        media = gsap.matchMedia(root);
        media.add("(prefers-reduced-motion: no-preference)", () => {
          gsap.fromTo(panel, { opacity: 0.62, y: 14, scale: 0.98 }, {
            opacity: 1, y: 0, scale: 1, duration: 0.52, ease: "power2.out", clearProps: "opacity,transform",
            scrollTrigger: { id: "blueprints-track-loadout", trigger: panel, start: "top 83%", once: true, refreshPriority: -2 },
          });
        });
      }).catch(() => media?.revert());
    }, { rootMargin: "300px 0px" });
    observer.observe(root);
    return () => { disposed = true; observer.disconnect(); media?.revert(); };
  }, []);

  function choose(index: number) {
    setSelection((current) => {
      const distance = (index - current.index + 9) % 6 - 3;
      return { index, angle: current.angle + distance * STEP };
    });
  }

  return (
    <section ref={section} id="tracks" className={styles.section} aria-labelledby="territory-heading">
      <div className={styles.setting} aria-hidden="true">
        <img src="/images/blueprints27-briefing-window.webp" width={1440} height={810} alt="" loading="lazy" decoding="async" />
      </div>
      <header className={styles.heading}>
        <p>BLUEPRINTS’27 <span aria-hidden="true">/</span> Competition tracks</p>
        <h2 id="territory-heading">Choose your loadout.</h2>
      </header>

      <div ref={consoleRef} className={styles.console}>
        <fieldset className={styles.wheel}>
          <legend className="sr-only">Choose a competition track</legend>
          <svg className={styles.dial} viewBox="0 0 500 500" aria-hidden="true">
            <circle className={styles.outerRing} cx="250" cy="250" r="239" />
            <circle className={styles.innerRing} cx="250" cy="250" r="85" />
          </svg>
          <div className={styles.bearing} style={{ transform: `rotate(${selection.angle}deg)` }} aria-hidden="true">
            <span />
          </div>
          {tracks.map((option, index) => {
            const { icon, path, accent, position: [x, y] } = slots[index];
            return (
              <label className={styles.slot} key={option.key}>
                <input
                  className="sr-only"
                  type="radio"
                  name="competition-track"
                  value={option.key}
                  checked={index === selection.index}
                  onChange={() => choose(index)}
                  aria-label={`Track ${option.key}: ${option.title}${option.proposed ? ", proposed" : ""}`}
                  aria-controls="loadout-details"
                />
                <svg viewBox="0 0 500 500" aria-hidden="true">
                  <path className={styles.segment} d={path} />
                  <path className={styles.accent} d={accent} />
                  <g className={styles.icon} transform={`translate(${x - 20} ${y - 28}) scale(1.66)`}>
                    <path d={icon} />
                  </g>
                  <text className={styles.slotLetter} x={x} y={y + 34}>{option.key}</text>
                  <text className={styles.slotCaption} x={x} y={y + 53}>{option.label}</text>
                </svg>
              </label>
            );
          })}
          <div className={styles.hub} aria-hidden="true">
            <span>Track</span>
            <strong>{track.key}</strong>
            <span>{track.proposed ? "Proposed" : "Selected"}</span>
          </div>
        </fieldset>

        <div className={styles.details}>
          <div id="loadout-details" aria-live="polite" aria-atomic="true">
            <p className={styles.ident}>Track {track.key}{track.proposed ? " / Proposed" : ""}</p>
            <h3>{track.title}</h3>
            <p className={styles.description}>{track.description}</p>
          </div>
          <ChallengeAction key={track.key} track={track} />
        </div>
      </div>
    </section>
  );
}
