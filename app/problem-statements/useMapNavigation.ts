import { useCallback, useEffect, useRef } from "react";
import type { KeyboardEvent, PointerEvent, RefObject } from "react";
import { gsap } from "gsap";

type View = { x: number; y: number; rotation: number; scale: number };
type Point = { x: number; y: number };
const initialView: View = { x: 0, y: 0, rotation: 0, scale: 1 };
const clamp = (value: number, limit: number) => Math.max(-limit, Math.min(limit, value));

export function useMapNavigation(
  frame: RefObject<HTMLDivElement | null>,
  viewport: RefObject<HTMLDivElement | null>,
  selected: boolean,
) {
  const view = useRef(initialView);
  const pointers = useRef(new Map<number, Point>());
  const gesture = useRef<{ origin: Point; angle: number; view: View; rotate: boolean } | null>(null);
  const dragged = useRef(false);
  const suppressClickUntil = useRef(0);

  const clampView = useCallback((next: View) => {
    const image = frame.current;
    const screen = viewport.current;
    if (!image || !screen || !image.offsetWidth || !image.offsetHeight) return next;

    // Bound the drag in image space so the rotated artwork always covers the viewport.
    const radians = next.rotation * Math.PI / 180;
    const cos = Math.cos(radians), sin = Math.sin(radians);
    const width = screen.clientWidth * Math.abs(cos) + screen.clientHeight * Math.abs(sin);
    const height = screen.clientWidth * Math.abs(sin) + screen.clientHeight * Math.abs(cos);
    const scale = Math.max(next.scale, width / image.offsetWidth, height / image.offsetHeight);
    const localX = clamp(next.x * cos + next.y * sin, Math.max(0, (image.offsetWidth * scale - width) / 2));
    const localY = clamp(-next.x * sin + next.y * cos, Math.max(0, (image.offsetHeight * scale - height) / 2));
    return { x: localX * cos - localY * sin, y: localX * sin + localY * cos, rotation: next.rotation, scale };
  }, [frame, viewport]);

  const updatePins = useCallback(() => {
    if (!frame.current || !viewport.current) return;
    const screen = viewport.current.getBoundingClientRect();
    const pins = Array.from(frame.current.querySelectorAll<HTMLButtonElement>("[data-mission]"), (pin) => {
      const rect = pin.getBoundingClientRect();
      const x = rect.left + rect.width / 2, y = rect.top + rect.height / 2;
      return { pin, visible: x >= screen.left && x < screen.right && y >= screen.top && y < screen.bottom };
    });
    for (const { pin, visible } of pins) pin.tabIndex = visible ? 0 : -1;
  }, [frame, viewport]);

  const overviewTransform = useCallback(() => ({
    ...clampView(view.current), xPercent: 0, yPercent: 0,
  }), [clampView]);

  function draw(next: View) {
    view.current = clampView(next);
    if (frame.current) {
      gsap.killTweensOf(frame.current);
      gsap.set(frame.current, { ...view.current, xPercent: 0, yPercent: 0 });
    }
  }

  useEffect(() => {
    if (selected || !viewport.current) return;
    const resize = () => {
      view.current = clampView(view.current);
      if (frame.current && !gsap.isTweening(frame.current)) gsap.set(frame.current, overviewTransform());
      updatePins();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(viewport.current);
    return () => observer.disconnect();
  }, [selected, viewport, frame, clampView, overviewTransform, updatePins]);

  function sample() {
    const [first, second] = pointers.current.values();
    if (!second) return { origin: first, angle: 0 };
    return {
      origin: { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 },
      angle: Math.atan2(second.y - first.y, second.x - first.x) * 180 / Math.PI,
    };
  }

  function begin(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0 || pointers.current.size >= 2) return;
    if (!pointers.current.size) dragged.current = false;
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    gesture.current = { ...sample(), view: view.current, rotate: event.shiftKey };
  }

  function move(event: PointerEvent<HTMLDivElement>) {
    const start = gesture.current;
    if (!start || !pointers.current.has(event.pointerId)) return;
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const { origin, angle } = sample();
    const dx = origin.x - start.origin.x, dy = origin.y - start.origin.y;
    const twist = pointers.current.size === 2;
    const rotation = twist ? ((angle - start.angle + 540) % 360) - 180 : start.rotate ? dx * .35 : 0;
    if (!dragged.current && Math.hypot(dx, dy) < 5 && Math.abs(rotation) < 3) return;
    dragged.current = true;
    for (const id of pointers.current.keys()) {
      if (!event.currentTarget.hasPointerCapture(id)) event.currentTarget.setPointerCapture(id);
    }
    const scale = start.rotate || twist ? start.view.scale : Math.max(1 + Math.min(.14, Math.hypot(dx, dy) / 380), start.view.scale);
    draw({
      x: start.view.x + (start.rotate ? 0 : dx),
      y: start.view.y + (start.rotate ? 0 : dy),
      rotation: start.view.rotation + rotation,
      scale,
    });
  }

  function end(event: PointerEvent<HTMLDivElement>) {
    if (!pointers.current.delete(event.pointerId)) return;
    if (dragged.current) {
      suppressClickUntil.current = performance.now() + 250;
      updatePins();
    }
    gesture.current = pointers.current.size ? { ...sample(), view: view.current, rotate: false } : null;
  }

  function rotate(degrees: number) {
    draw({ ...view.current, rotation: view.current.rotation + degrees, scale: 1 });
    updatePins();
  }

  function reset() {
    draw(initialView);
    updatePins();
  }

  function keyboard(event: KeyboardEvent<HTMLDivElement>) {
    const step = 60;
    const deltas: Record<string, Point> = {
      ArrowLeft: { x: step, y: 0 }, ArrowRight: { x: -step, y: 0 },
      ArrowUp: { x: 0, y: step }, ArrowDown: { x: 0, y: -step },
    };
    const delta = deltas[event.key];
    if (!delta && !["[", "]", "Home"].includes(event.key)) return;
    event.preventDefault();
    if (delta) {
      draw({ ...view.current, x: view.current.x + delta.x, y: view.current.y + delta.y, scale: Math.max(1.14, view.current.scale) });
      updatePins();
    } else if (event.key === "Home") reset();
    else rotate(event.key === "[" ? -15 : 15);
  }

  return {
    overviewTransform, updatePins, rotate, reset,
    handlers: {
      onPointerDown: begin, onPointerMove: move, onPointerUp: end, onPointerCancel: end,
      onLostPointerCapture: (event: PointerEvent<HTMLDivElement>) => {
        if (event.target === event.currentTarget) end(event);
      },
      onPointerLeave: (event: PointerEvent<HTMLDivElement>) => {
        if (!event.currentTarget.hasPointerCapture(event.pointerId)) end(event);
      },
      onKeyDown: keyboard,
      onClickCapture: (event: { detail: number; stopPropagation(): void }) => {
        if (event.detail > 0 && performance.now() < suppressClickUntil.current) event.stopPropagation();
      },
    },
  };
}
