"use client";

import { useEffect, useRef } from "react";
import styles from "./RegistrationEntry.module.css";

export default function RegistrationAtmosphere() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const layer = ref.current;
    if (!layer || !("IntersectionObserver" in window)) return;
    const observer = new IntersectionObserver(([entry]) => {
      layer.toggleAttribute("data-visible", entry.isIntersecting);
    });
    observer.observe(layer);
    return () => {
      observer.disconnect();
      layer.removeAttribute("data-visible");
    };
  }, []);

  return (
    <div ref={ref} className={styles.atmosphere} aria-hidden="true">
      <div className={styles.haze} />
      <div className={styles.palm}>
        <svg viewBox="0 0 240 180" focusable="false">
          <path fill="currentColor" d="M240 0h-13c-50 14-92 47-124 89 24-23 48-41 74-54-28 28-44 60-52 98 15-38 36-67 60-82-15 30-19 62-14 94 4-40 16-68 34-87-4 34 3 65 18 90-9-33-10-59-3-81l20 53V0ZM215 15C172 7 110 8 54 38c59-20 106-21 142-15C139 25 79 49 37 96c51-37 102-55 152-64-43 16-83 44-108 83 34-36 72-59 113-75Z" />
        </svg>
      </div>
    </div>
  );
}
