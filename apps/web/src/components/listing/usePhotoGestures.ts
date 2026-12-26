import { useEffect, useRef, useState, type PointerEvent } from "react";

type Point = { x: number; y: number };
type View = Point & { scale: number };
const normal: View = { x: 0, y: 0, scale: 1 };
const distance = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.y - a.y);
const midpoint = (a: Point, b: Point) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const clamp = (n: number, limit: number) => Math.max(-limit, Math.min(limit, n));

export function usePhotoGestures(step: (delta: number) => void, canZoom: boolean) {
  const frame = useRef<HTMLButtonElement>(null);
  const pointers = useRef(new Map<number, Point>());
  const start = useRef<Point>({ x: 0, y: 0 });
  const moved = useRef(false);
  const pinched = useRef(false);
  const lastTap = useRef<{ point: Point; time: number } | null>(null);
  const [view, setView] = useState(normal);

  function reset() {
    pointers.current.clear();
    lastTap.current = null;
    setView(normal);
  }

  function toggleZoom() {
    if (!canZoom) return;
    setView(prev => prev.scale > 1 ? normal : { ...normal, scale: 2.2 });
  }

  // O quadro tem as proporções reais da foto, sem as margens de object-fit.
  function move(from: Point, to: Point, factor = 1) {
    const rect = frame.current?.getBoundingClientRect();
    if (!rect) return;
    setView(prev => {
      const scale = Math.min(4, Math.max(1, prev.scale * factor));
      if (scale === 1) return normal;
      // Mantém o ponto sob o centro da pinça durante a mudança de escala.
      const ratio = scale / prev.scale;
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      return {
        scale,
        x: clamp(to.x - cx - (from.x - cx - prev.x) * ratio, rect.width * (scale - 1) / 2),
        y: clamp(to.y - cy - (from.y - cy - prev.y) * ratio, rect.height * (scale - 1) / 2),
      };
    });
  }

  useEffect(() => {
    if (!frame.current) return;
    const observer = new ResizeObserver(() => move(normal, normal));
    observer.observe(frame.current);
    return () => observer.disconnect();
  }, []);

  function onPointerDown(e: PointerEvent<HTMLButtonElement>) {
    const points = pointers.current;
    if (e.button !== 0 || points.size >= 2) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const point = { x: e.clientX, y: e.clientY };
    if (!points.size) {
      start.current = point;
      moved.current = false;
      pinched.current = false;
    } else {
      pinched.current = true;
      lastTap.current = null;
    }
    points.set(e.pointerId, point);
  }

  function onPointerMove(e: PointerEvent<HTMLButtonElement>) {
    const points = pointers.current;
    const prev = points.get(e.pointerId);
    if (!prev) return;
    const point = { x: e.clientX, y: e.clientY };
    points.set(e.pointerId, point);
    if (points.size === 2) {
      if (!canZoom) return;
      const [a, b] = points.values();
      const other = a === point ? b : a;
      move(midpoint(prev, other), midpoint(point, other), distance(point, other) / Math.max(1, distance(prev, other)));
    } else if (pinched.current || moved.current || distance(start.current, point) > 6) {
      moved.current = true;
      if (view.scale > 1 || pinched.current) move(prev, point);
    }
  }

  function onPointerUp(e: PointerEvent<HTMLButtonElement>) {
    if (!pointers.current.delete(e.pointerId) || pinched.current) return;
    const point = { x: e.clientX, y: e.clientY };
    const dx = point.x - start.current.x;
    const dy = point.y - start.current.y;
    if (moved.current || distance(start.current, point) > 6) {
      lastTap.current = null;
      if (view.scale === 1 && Math.abs(dx) > Math.max(44, Math.abs(dy) * 1.4)) step(dx < 0 ? 1 : -1);
      return;
    }
    if (e.pointerType === "touch") {
      const tap = lastTap.current;
      if (!tap || e.timeStamp - tap.time > 300 || distance(tap.point, point) > 30) {
        lastTap.current = { point, time: e.timeStamp };
        return;
      }
    }
    lastTap.current = null;
    toggleZoom();
  }

  function cancel(e: PointerEvent<HTMLButtonElement>) {
    pointers.current.delete(e.pointerId);
  }

  return {
    view, reset, toggleZoom,
    handlers: {
      ref: frame,
      onPointerDown, onPointerMove, onPointerUp,
      onPointerCancel: cancel, onLostPointerCapture: cancel,
      // O clique sintetizado após pointerup também ocorre ao arrastar.
      onClick: (event: React.MouseEvent) => { if (event.detail === 0) toggleZoom(); },
    },
  };
}
