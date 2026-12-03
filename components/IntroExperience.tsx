"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";


const MASTER = "/api/cinematic-master?v=seek1080-v1";
// The supplied movie contains its own title reveal. Do not overlay a second logo.
const REVEAL_TIME = 12;
const MOVIE_END = 0.85;
const EXIT_START = 0.93;

export default function IntroExperience() {
  const pathname = usePathname();
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const skipRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (pathname !== "/") return;
    const root = rootRef.current;
    const canvas = canvasRef.current;
    const video = videoRef.current;
    const skipButton = skipRef.current;
    if (!root || !canvas || !video) return;
    root.classList.remove("cinematic-intro--disabled");
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      root.classList.add("cinematic-intro--disabled");
      return;
    }

    let disposed = false;
    let context: { revert: () => void } | undefined;
    let trigger: { end: number; scroll: (value: number) => void } | undefined;
    let observer: ResizeObserver | undefined;
    let seekFrame = 0;
    let decodedFrame = 0;
    let desiredTime = 0;
    let progress = 0;
    let lastExit = -1;
    let measuredHeight = 0;


    const page = document.documentElement;
    const state = { progress: 0 };

    // Only one seek can be outstanding. Drop obsolete scroll requests instead
    // of queuing them, and let the browser finish decoding before the next seek.
    const seek = () => {
      if (disposed || seekFrame || video.seeking || video.readyState < 2) return;
      seekFrame = requestAnimationFrame(() => {
        seekFrame = 0;
        if (!disposed && !video.seeking && Math.abs(video.currentTime - desiredTime) > 1 / 48) {
          video.currentTime = desiredTime;
        }
      });
    };
    const renderAt = (value: number) => {
      progress = Math.max(0, Math.min(1, value));
      if (!Number.isFinite(video.duration)) return;
      const last = Math.max(0, video.duration - 1 / 24);
      const reveal = Math.min(REVEAL_TIME, last);
      desiredTime = progress <= 0.75
        ? reveal * progress / 0.75
        : reveal + (last - reveal) * Math.min(1, (progress - 0.75) / (MOVIE_END - 0.75));
      // Seek only to distinct source frames (24 fps), never fractional frames.
      desiredTime = Math.min(last, Math.round(desiredTime * 24) / 24);
      seek();
    };
    const onReady = () => { renderAt(progress); };
    const onSeeked = () => { seek(); };
    const onError = () => {
      context?.revert();
      page.classList.remove("cinematic-active");
      page.style.removeProperty("--cinematic-height");
      root.classList.add("cinematic-intro--disabled");
    };
    const skip = () => {
      if (trigger) window.scrollTo({ top: trigger.end, behavior: "instant" });
      else onError();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && trigger && window.scrollY < trigger.end) skip();
    };
    video.pause();
    video.addEventListener("loadeddata", onReady);
    video.addEventListener("seeked", onSeeked);
    video.addEventListener("error", onError);

    window.addEventListener("keydown", onKey);
    skipButton?.addEventListener("click", skip);

    const boot = async () => {
      const [{ gsap }, { ScrollTrigger }] = await Promise.all([
        import("gsap"), import("gsap/ScrollTrigger"),
      ]);
      if (disposed) return;
      gsap.registerPlugin(ScrollTrigger);
      // The approved logo is baked into the movie. Native video preserves its
      // appearance without uploading every 4K frame into a WebGL texture.
      // Keep the transparent canvas available for Three.js effects; no effect
      // is active in this approved sequence, so allocate no renderer or GPU loop.
      if ("requestVideoFrameCallback" in video) {
        const presented = () => {
          if (disposed) return;
          seek();
          decodedFrame = video.requestVideoFrameCallback(presented);
        };
        decodedFrame = video.requestVideoFrameCallback(presented);
      }
      page.classList.add("cinematic-active");
      const measure = () => {
        const height = root.clientHeight;
        if (height !== measuredHeight) {
          measuredHeight = height;
          page.style.setProperty("--cinematic-height", height + "px");
        }
      };
      observer = new ResizeObserver(measure);
      observer.observe(root);
      measure();

      context = gsap.context(() => {
        const tween = gsap.to(state, {
          progress: 1,
          ease: "none",
          onUpdate: () => renderAt(state.progress),
          scrollTrigger: {
            id: "blueprints-cinematic-intro",
            trigger: root,
            start: "top top",
            // Last 7% is exactly one viewport of physical homepage entry.
            end: () => "+=" + Math.round(root.clientHeight / (1 - EXIT_START)),
            pin: true,
            pinSpacing: true,
            scrub: 0.12,
            anticipatePin: 1,
            invalidateOnRefresh: true,
            onUpdate: (self) => {
              // Physical exit follows scroll directly so it stays aligned with
              // the real homepage; movie seeking uses the eased tween above.
              const exit = Math.max(0, Math.min(1, (self.progress - EXIT_START) / (1 - EXIT_START)));
              if (exit === lastExit) return;
              lastExit = exit;
              root.style.setProperty("--intro-exit", String(exit));
              root.style.clipPath = "inset(0 0 " + exit * 100 + "% 0)";
              root.style.pointerEvents = exit >= 1 ? "none" : "";
            },
            onRefresh: () => measure(),
          },
        });
        trigger = tween.scrollTrigger;
      }, root);
      renderAt(state.progress);

    };
    void boot().catch((error) => {
      console.error("Cinematic intro initialization failed", error);
      onError();
    });

    return () => {
      disposed = true;
      context?.revert();
      observer?.disconnect();
      cancelAnimationFrame(seekFrame);
      if (decodedFrame) video.cancelVideoFrameCallback(decodedFrame);
      video.removeEventListener("loadeddata", onReady);
      video.removeEventListener("seeked", onSeeked);
      video.removeEventListener("error", onError);

      window.removeEventListener("keydown", onKey);
      skipButton?.removeEventListener("click", skip);
      video.pause();
      page.classList.remove("cinematic-active");
      page.style.removeProperty("--cinematic-height");
      root.style.removeProperty("clip-path");
      root.style.removeProperty("pointer-events");
      root.classList.remove("cinematic-intro--webgl");
    };
  }, [pathname]);

  if (pathname && pathname !== "/") return null;
  return (
    <div ref={rootRef} className="cinematic-intro" aria-label="BLUEPRINTS’27 cinematic introduction">
      <div className="cinematic-intro__picture">
        <video ref={videoRef} className="cinematic-intro__video-fallback" src={MASTER} muted playsInline preload="auto" aria-hidden="true" />
        <canvas ref={canvasRef} className="cinematic-intro__canvas" aria-hidden="true" />
      </div>
      <button ref={skipRef} className="cinematic-intro__skip" type="button">Skip introduction</button>
      <span className="cinematic-intro__sr-only">Scroll to explore BLUEPRINTS’27. Press Escape to enter the website.</span>
    </div>
  );
}
