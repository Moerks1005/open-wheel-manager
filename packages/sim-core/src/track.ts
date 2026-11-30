import type { SampledTrackPoint, TrackControlPoint, TrackDefinition } from './types.js';

function catmullRom(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
  );
}

function catmullRomDerivative(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const t2 = t * t;
  return (
    0.5 *
    ((-p0 + p2) +
      2 * (2 * p0 - 5 * p1 + 4 * p2 - p3) * t +
      3 * (-p0 + 3 * p1 - 3 * p2 + p3) * t2)
  );
}

/**
 * Evaluates a closed Catmull-Rom spline for a track at normalized progress [0, 1).
 */
export function sampleTrackPoint(track: TrackDefinition, rawProgress: number): SampledTrackPoint {
  const pts: TrackControlPoint[] = track.controlPoints;
  const n = pts.length;
  const progress = ((rawProgress % 1) + 1) % 1;
  const scaled = progress * n;
  const idx = Math.floor(scaled) % n;
  const t = scaled - Math.floor(scaled);

  const p0 = pts[(idx - 1 + n) % n];
  const p1 = pts[idx];
  const p2 = pts[(idx + 1) % n];
  const p3 = pts[(idx + 2) % n];

  const x = catmullRom(p0.x, p1.x, p2.x, p3.x, t);
  const y = catmullRom(p0.y, p1.y, p2.y, p3.y, t);

  const dx = catmullRomDerivative(p0.x, p1.x, p2.x, p3.x, t);
  const dy = catmullRomDerivative(p0.y, p1.y, p2.y, p3.y, t);
  const len = Math.hypot(dx, dy) || 1;
  const tangentX = dx / len;
  const tangentY = dy / len;
  const normalX = -tangentY;
  const normalY = tangentX;

  const speedFactor = p1.speedFactor + (p2.speedFactor - p1.speedFactor) * t;
  const isDrsZone = Boolean(p1.isDrsZone);

  return { x, y, tangentX, tangentY, normalX, normalY, speedFactor, isDrsZone };
}

/**
 * Evaluates an open polyline/spline for the pitlane at normalized pit progress [0, 1].
 */
export function samplePitPoint(track: TrackDefinition, rawT: number): { x: number; y: number } {
  const pts = track.pitControlPoints;
  const tClamped = Math.max(0, Math.min(1, rawT));
  const segCount = pts.length - 1;
  const scaled = tClamped * segCount;
  const idx = Math.min(segCount - 1, Math.floor(scaled));
  const localT = scaled - idx;

  const p0 = pts[Math.max(0, idx - 1)];
  const p1 = pts[idx];
  const p2 = pts[Math.min(pts.length - 1, idx + 1)];
  const p3 = pts[Math.min(pts.length - 1, idx + 2)];

  return {
    x: catmullRom(p0.x, p1.x, p2.x, p3.x, localT),
    y: catmullRom(p0.y, p1.y, p2.y, p3.y, localT),
  };
}
