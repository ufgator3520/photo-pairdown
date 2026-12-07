import { useRef, type PointerEvent } from "react";

/** Zoom level, and the shift as a fraction of the pane, so two panes can share one view. */
export interface View {
  s: number;
  x: number;
  y: number;
}

export const NO_ZOOM: View = { s: 1, x: 0, y: 0 };

function clamp(v: View): View {
  const s = Math.min(8, Math.max(1, v.s));
  const max = (s - 1) / 2;
  return {
    s,
    x: Math.min(max, Math.max(-max, v.x)),
    y: Math.min(max, Math.max(-max, v.y)),
  };
}

interface Point {
  x: number;
  y: number;
}

export function ZoomPane({
  src,
  label,
  view,
  onView,
  onPick,
}: {
  src: string;
  label: string;
  view: View;
  onView: (update: (v: View) => View) => void;
  onPick: () => void;
}) {
  const pointers = useRef(new Map<number, Point>());
  const moved = useRef(false);
  const travel = useRef(0);

  function down(e: PointerEvent<HTMLDivElement>) {
    if (pointers.current.size === 0) {
      moved.current = false;
      travel.current = 0;
    } else {
      moved.current = true; // a second finger means zooming, never choosing
    }
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function move(e: PointerEvent<HTMLDivElement>) {
    const before = pointers.current.get(e.pointerId);
    if (!before) return;
    const box = e.currentTarget.getBoundingClientRect();
    const now = { x: e.clientX, y: e.clientY };

    if (pointers.current.size === 1) {
      const dx = now.x - before.x;
      const dy = now.y - before.y;
      travel.current += Math.abs(dx) + Math.abs(dy);
      if (travel.current > 10) moved.current = true;
      onView((v) =>
        v.s > 1 ? clamp({ s: v.s, x: v.x + dx / box.width, y: v.y + dy / box.height }) : v,
      );
    } else if (pointers.current.size === 2) {
      const other = [...pointers.current.entries()].find(([id]) => id !== e.pointerId)?.[1];
      if (other) {
        // Position of a screen point as a fraction of the pane, measured from its centre.
        const at = (p: Point, q: Point) => ({
          x: ((p.x + q.x) / 2 - box.left) / box.width - 0.5,
          y: ((p.y + q.y) / 2 - box.top) / box.height - 0.5,
        });
        const gap = (p: Point, q: Point) => Math.hypot(p.x - q.x, p.y - q.y) || 1;
        const from = at(before, other);
        const to = at(now, other);
        const ratio = gap(now, other) / gap(before, other);
        onView((v) => {
          const s = Math.min(8, Math.max(1, v.s * ratio));
          const r = s / v.s;
          // Keep the spot between the fingers under the fingers.
          return clamp({ s, x: to.x - (from.x - v.x) * r, y: to.y - (from.y - v.y) * r });
        });
      }
    }
    pointers.current.set(e.pointerId, now);
  }

  function up(e: PointerEvent<HTMLDivElement>) {
    pointers.current.delete(e.pointerId);
  }

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={label}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      // Choosing happens on the click, not on lifting the finger: the browser sends its click
      // after the finger lifts, and it would otherwise land on whatever screen comes next.
      onClick={() => {
        if (!moved.current) onPick();
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onPick();
        }
      }}
      className="relative min-h-0 min-w-0 flex-1 cursor-pointer touch-none overflow-hidden rounded-lg bg-card outline-hidden select-none focus-visible:ring-3 focus-visible:ring-ring"
    >
      <img
        src={src}
        alt=""
        draggable={false}
        decoding="async"
        className="pointer-events-none size-full object-contain"
        style={{
          transform: `translate(${view.x * 100}%, ${view.y * 100}%) scale(${view.s})`,
        }}
      />
    </div>
  );
}
