import React, { useEffect, useRef } from 'react';
import {
  getDriverById,
  getTeamById,
  getTrackById,
  samplePitPoint,
  sampleTrackPoint,
  type PitRejoinPrediction,
  type RaceState,
} from '@owm/sim-core';

interface TrackCanvasProps {
  raceState: RaceState;
  activePrediction: PitRejoinPrediction | null;
}

const WIDTH = 1000;
const HEIGHT = 560;
const INK = '#14161F';

export const TrackCanvas: React.FC<TrackCanvasProps> = ({ raceState, activePrediction }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== WIDTH * dpr || canvas.height !== HEIGHT * dpr) {
      canvas.width = WIDTH * dpr;
      canvas.height = HEIGHT * dpr;
    }

    ctx.save();
    ctx.scale(dpr, dpr);

    const track = getTrackById(raceState.trackId);

    // 1. Comic grass background with subtle mowed diagonal stripes
    ctx.fillStyle = '#79C95A';
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.fillStyle = '#6EBF4E';
    for (let i = -HEIGHT; i < WIDTH + HEIGHT; i += 44) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 22, 0);
      ctx.lineTo(i - 220, HEIGHT);
      ctx.lineTo(i - 242, HEIGHT);
      ctx.closePath();
      ctx.fill();
    }

    // 2. Comic Decorations (trees, grandstands, tents, flags)
    for (const dec of track.decorations) {
      if (dec.type === 'tree') {
        ctx.fillStyle = 'rgba(20,22,31,0.18)';
        ctx.beginPath();
        ctx.ellipse(dec.x + 4, dec.y + 6, 18, 13, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#38983C';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(dec.x, dec.y, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#52B748';
        ctx.beginPath();
        ctx.arc(dec.x - 4, dec.y - 4, 7, 0, Math.PI * 2);
        ctx.fill();
      } else if (dec.type === 'grandstand') {
        ctx.fillStyle = '#FFFFFF';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3;
        ctx.fillRect(dec.x - 52, dec.y - 16, 104, 30);
        ctx.strokeRect(dec.x - 52, dec.y - 16, 104, 30);
        // Colorful comic roof stripe
        ctx.fillStyle = '#EF4444';
        ctx.fillRect(dec.x - 52, dec.y - 16, 104, 10);
        ctx.strokeRect(dec.x - 52, dec.y - 16, 104, 10);
      } else if (dec.type === 'tent') {
        ctx.fillStyle = '#FEF08A';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.rect(dec.x - 18, dec.y - 14, 36, 28);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(dec.x - 18, dec.y - 14);
        ctx.lineTo(dec.x + 18, dec.y + 14);
        ctx.moveTo(dec.x + 18, dec.y - 14);
        ctx.lineTo(dec.x - 18, dec.y + 14);
        ctx.stroke();
      }
    }

    // Pre-sample track spline
    const samples = 220;
    const pts = Array.from({ length: samples }, (_, i) => sampleTrackPoint(track, i / samples));

    const traceTrackPath = () => {
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) {
        ctx.lineTo(pts[i].x, pts[i].y);
      }
      ctx.closePath();
    };

    // 3. Pitlane asphalt (under main track edges)
    const pitSamples = 40;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    for (let i = 0; i <= pitSamples; i++) {
      const p = samplePitPoint(track, i / pitSamples);
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.strokeStyle = INK;
    ctx.lineWidth = 22;
    ctx.stroke();
    ctx.strokeStyle = '#64748B';
    ctx.lineWidth = 15;
    ctx.stroke();

    // Pitlane dashed center line
    ctx.save();
    ctx.setLineDash([7, 7]);
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.restore();

    // 4. Track gravel/runoff border + Comic Kerbs + Dark Ink Outline + Asphalt
    traceTrackPath();
    ctx.strokeStyle = '#E5D3B3';
    ctx.lineWidth = 48;
    ctx.stroke();

    // Red/White comic kerbs
    traceTrackPath();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 40;
    ctx.stroke();
    ctx.save();
    ctx.setLineDash([12, 12]);
    ctx.strokeStyle = '#EF4444';
    ctx.lineWidth = 40;
    ctx.stroke();
    ctx.restore();

    // Bold dark comic outline around asphalt
    traceTrackPath();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 34;
    ctx.stroke();

    // Asphalt surface
    traceTrackPath();
    ctx.strokeStyle = '#3B4252';
    ctx.lineWidth = 28;
    ctx.stroke();

    // Subtle racing line dash
    ctx.save();
    traceTrackPath();
    ctx.setLineDash([10, 14]);
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

    // 5. Start/Finish checkered strip
    const sf = sampleTrackPoint(track, 0);
    ctx.save();
    ctx.translate(sf.x, sf.y);
    ctx.rotate(Math.atan2(sf.tangentY, sf.tangentX));
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(-5, -14, 10, 28);
    ctx.fillStyle = INK;
    for (let row = 0; row < 4; row++) {
      ctx.fillRect(-5 + (row % 2) * 5, -14 + row * 7, 5, 7);
    }
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.strokeRect(-5, -14, 10, 28);
    ctx.restore();

    // PIT label
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.font = '900 12px Rubik, sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeText('BOXENGASSE', 475, 412);
    ctx.fillText('BOXENGASSE', 475, 412);

    // 6. Projected Rejoin Ghost Marker (Signature Undercut Feature!)
    if (activePrediction) {
      const ghostPt = sampleTrackPoint(track, activePrediction.rejoinTrackProgress);
      const pulse = 0.5 + 0.5 * Math.sin(Date.now() / 180);
      const ghostColor = activePrediction.inTraffic ? '#F97316' : '#22C55E';

      // Pulsing target ring
      ctx.save();
      ctx.beginPath();
      ctx.arc(ghostPt.x, ghostPt.y, 17 + pulse * 6, 0, Math.PI * 2);
      ctx.fillStyle = activePrediction.inTraffic ? 'rgba(249, 115, 22, 0.25)' : 'rgba(34, 197, 94, 0.25)';
      ctx.fill();
      ctx.setLineDash([5, 4]);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.restore();

      // Ghost inner dot
      ctx.beginPath();
      ctx.arc(ghostPt.x, ghostPt.y, 9, 0, Math.PI * 2);
      ctx.fillStyle = ghostColor;
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Speech-bubble callout
      const label = `REJOIN P${activePrediction.projectedPosition}`;
      ctx.font = '900 12px Rubik, sans-serif';
      const tw = ctx.measureText(label).width + 16;
      const bx = Math.max(12, Math.min(WIDTH - tw - 12, ghostPt.x - tw / 2));
      const by = ghostPt.y > 70 ? ghostPt.y - 42 : ghostPt.y + 22;

      ctx.fillStyle = ghostColor;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(bx, by, tw, 22, 7);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, bx + tw / 2, by + 11.5);
    }

    // 7. Draw all 20 cars (AI first, then Player cars on top so they're always crystal clear!)
    const drawOrder = [...raceState.cars].sort((a, b) => {
      const aPlayer = a.teamId === raceState.playerTeamId ? 1 : 0;
      const bPlayer = b.teamId === raceState.playerTeamId ? 1 : 0;
      return aPlayer - bPlayer;
    });

    for (const car of drawOrder) {
      const team = getTeamById(car.teamId);
      const driver = getDriverById(car.driverId);
      const isPlayer = car.teamId === raceState.playerTeamId;

      let cx: number;
      let cy: number;

      if (car.pitPhase !== 'NONE') {
        // Map pit progress to pitlane spline
        let pitT = 0.5;
        if (car.pitPhase === 'ENTERING') {
          pitT = Math.min(0.5, Math.max(0, (car.lapProgress - track.pitEntryProgress) / (0.985 - track.pitEntryProgress)) * 0.5);
        } else if (car.pitPhase === 'IN_BOX') {
          pitT = 0.5;
        } else {
          const exitProg = car.lapProgress > 0.5 ? car.lapProgress - 1 : car.lapProgress;
          pitT = 0.5 + Math.min(0.5, Math.max(0, (exitProg + 0.015) / (track.pitExitProgress + 0.015)) * 0.5);
        }
        const pp = samplePitPoint(track, pitT);
        cx = pp.x;
        cy = pp.y;
      } else {
        const pt = sampleTrackPoint(track, car.lapProgress);
        const offsetPx = car.lateralOffset * 7;
        cx = pt.x + pt.normalX * offsetPx;
        cy = pt.y + pt.normalY * offsetPx;
      }

      const radius = isPlayer ? 11.5 : 8.5;

      // Hard comic shadow under car token
      ctx.beginPath();
      ctx.arc(cx + 2, cy + 2.5, radius, 0, Math.PI * 2);
      ctx.fillStyle = INK;
      ctx.fill();

      // Car dot with team primary & crisp outline
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fillStyle = team.primaryColor;
      ctx.fill();
      ctx.strokeStyle = isPlayer ? '#FFFFFF' : INK;
      ctx.lineWidth = isPlayer ? 3 : 2.2;
      ctx.stroke();

      if (isPlayer) {
        // Outer ink ring around white highlight
        ctx.beginPath();
        ctx.arc(cx, cy, radius + 1.5, 0, Math.PI * 2);
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      // Inner secondary color dot
      ctx.beginPath();
      ctx.arc(cx, cy, radius * 0.36, 0, Math.PI * 2);
      ctx.fillStyle = team.secondaryColor;
      ctx.fill();

      // Floating comic code pill for player drivers (and race leader)
      if (isPlayer || car.position === 1) {
        const tag = `${driver.code}`;
        ctx.font = isPlayer ? '900 11px Rubik, sans-serif' : '800 10px Rubik, sans-serif';
        const w = ctx.measureText(tag).width + 10;
        const tx = cx - w / 2;
        const ty = cy - radius - 20;

        ctx.fillStyle = isPlayer ? team.primaryColor : '#FFFFFF';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(tx, ty, w, 16, 5);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = isPlayer ? team.textOnPrimary : INK;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(tag, cx, ty + 8.5);
      }
    }

    ctx.restore();
  }, [raceState, activePrediction]);

  return (
    <div className="track-frame">
      <canvas ref={canvasRef} className="track-canvas" />
      <div className="track-overlay-pill">
        🏁 {getTrackById(raceState.trackId).name}
      </div>
      {activePrediction && (
        <div
          className="track-rejoin-banner"
          style={{
            background: activePrediction.inTraffic ? '#FFEDD5' : '#DCFCE7',
            color: '#14161F',
          }}
        >
          <span>
            🎯 Rejoin {getDriverById(activePrediction.driverId).code}: <strong>P{activePrediction.projectedPosition}</strong> ({activePrediction.trafficLabel})
          </span>
          <span className="mono">-{activePrediction.totalPitLossSeconds}s</span>
        </div>
      )}
    </div>
  );
};
