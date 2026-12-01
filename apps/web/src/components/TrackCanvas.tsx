import React, { useEffect, useRef } from 'react';
import {
  getDriverById,
  getTeamById,
  getTrackById,
  samplePitPoint,
  sampleTrackPoint,
  WEATHER_LABELS,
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
    const wetness = raceState.weather.trackWetness;
    const isRaining = raceState.weather.current !== 'DRY';

    // 1. Comic grass background (slightly cooler/darker when wet!)
    ctx.fillStyle = wetness > 35 ? '#5BA84E' : '#79C95A';
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.fillStyle = wetness > 35 ? '#529C46' : '#6EBF4E';
    for (let i = -HEIGHT; i < WIDTH + HEIGHT; i += 44) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 22, 0);
      ctx.lineTo(i - 220, HEIGHT);
      ctx.lineTo(i - 242, HEIGHT);
      ctx.closePath();
      ctx.fill();
    }

    // 2. Comic Decorations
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

    // 3. Pitlane asphalt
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

    ctx.save();
    ctx.setLineDash([7, 7]);
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.restore();

    // 4. Runoff + Comic Kerbs + Asphalt (darkens with wetness!)
    traceTrackPath();
    ctx.strokeStyle = '#E5D3B3';
    ctx.lineWidth = 48;
    ctx.stroke();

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

    traceTrackPath();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 34;
    ctx.stroke();

    // Asphalt turns glossy dark blue-slate when wet
    traceTrackPath();
    ctx.strokeStyle = wetness > 55 ? '#1E293B' : wetness > 20 ? '#2C3748' : '#3B4252';
    ctx.lineWidth = 28;
    ctx.stroke();

    ctx.save();
    traceTrackPath();
    ctx.setLineDash([10, 14]);
    ctx.strokeStyle = wetness > 30 ? 'rgba(147,197,253,0.38)' : 'rgba(255,255,255,0.22)';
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

    // 6. Physical Comic Safety Car on track when SC is active
    if (raceState.safetyCar.status === 'SC') {
      const scPt = sampleTrackPoint(track, raceState.safetyCar.scProgress);
      ctx.beginPath();
      ctx.arc(scPt.x, scPt.y, 12, 0, Math.PI * 2);
      ctx.fillStyle = '#FACC15';
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.font = '900 10px Rubik, sans-serif';
      ctx.fillStyle = INK;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('SC', scPt.x, scPt.y + 0.5);
    }

    // 7. Projected Rejoin Window (Arc) & Ghost Marker
    if (activePrediction) {
      const ghostPt = sampleTrackPoint(track, activePrediction.rejoinTrackProgress);
      const pulse = 0.5 + 0.5 * Math.sin(Date.now() / 180);
      const ghostColor = activePrediction.inTraffic ? '#F97316' : '#22C55E';

      // Draw highlighted Rejoin Window band along the track spline (slow stop .. fast stop)
      const windowSpan =
        ((activePrediction.rejoinTrackProgressMax - activePrediction.rejoinTrackProgressMin) % 1 + 1) % 1;
      if (windowSpan > 0.002 && windowSpan < 0.35) {
        const arcSteps = Math.max(8, Math.ceil(windowSpan * 220));
        ctx.save();
        ctx.beginPath();
        for (let i = 0; i <= arcSteps; i++) {
          const prog = (activePrediction.rejoinTrackProgressMin + (windowSpan * i) / arcSteps) % 1;
          const p = sampleTrackPoint(track, prog);
          if (i === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        }
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = activePrediction.inTraffic ? 'rgba(249, 115, 22, 0.34)' : 'rgba(34, 197, 94, 0.34)';
        ctx.lineWidth = 30;
        ctx.stroke();

        ctx.setLineDash([6, 5]);
        ctx.strokeStyle = ghostColor;
        ctx.lineWidth = 4;
        ctx.stroke();
        ctx.restore();
      }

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

      ctx.beginPath();
      ctx.arc(ghostPt.x, ghostPt.y, 9, 0, Math.PI * 2);
      ctx.fillStyle = ghostColor;
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.5;
      ctx.stroke();

      const label =
        activePrediction.bestProjectedPosition === activePrediction.worstProjectedPosition
          ? `REJOIN P${activePrediction.projectedPosition}`
          : `REJOIN P${activePrediction.bestProjectedPosition}–P${activePrediction.worstProjectedPosition}`;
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

    // 8. Draw all 20 cars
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

      ctx.beginPath();
      ctx.arc(cx + 2, cy + 2.5, radius, 0, Math.PI * 2);
      ctx.fillStyle = INK;
      ctx.fill();

      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fillStyle = team.primaryColor;
      ctx.fill();
      ctx.strokeStyle = isPlayer ? '#FFFFFF' : INK;
      ctx.lineWidth = isPlayer ? 3 : 2.2;
      ctx.stroke();

      if (isPlayer) {
        ctx.beginPath();
        ctx.arc(cx, cy, radius + 1.5, 0, Math.PI * 2);
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      ctx.beginPath();
      ctx.arc(cx, cy, radius * 0.36, 0, Math.PI * 2);
      ctx.fillStyle = team.secondaryColor;
      ctx.fill();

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

    // 9. Comic Rain Streaks Overlay when raining!
    if (isRaining) {
      const dropCount = raceState.weather.current === 'HEAVY_RAIN' ? 75 : raceState.weather.current === 'RAIN' ? 45 : 22;
      const tAnim = (Date.now() / 16) % 60;
      ctx.strokeStyle = 'rgba(219, 234, 254, 0.72)';
      ctx.lineWidth = 2.2;
      ctx.lineCap = 'round';
      for (let i = 0; i < dropCount; i++) {
        const rx = ((i * 137 + tAnim * 9) % (WIDTH + 80)) - 40;
        const ry = ((i * 89 + tAnim * 14) % (HEIGHT + 60)) - 30;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 9, ry + 18);
        ctx.stroke();
      }
    }

    ctx.restore();
  }, [raceState, activePrediction]);

  const track = getTrackById(raceState.trackId);
  const wInfo = WEATHER_LABELS[raceState.weather.current];
  const forecast = raceState.weather.forecast;

  return (
    <div className="track-frame">
      <canvas ref={canvasRef} className="track-canvas" />
      <div className="track-overlay-pill">
        {track.flag} {track.name}
      </div>

      {/* Weather Radar Pill */}
      <div className="track-weather-pill">
        {wInfo.icon} {Math.round(raceState.weather.trackWetness)}% Nässe
        {forecast && (
          <span style={{ marginLeft: 5, color: '#2563EB' }}>
            → {WEATHER_LABELS[forecast.condition].icon} in ~{forecast.inLaps}R ({forecast.confidence}%)
          </span>
        )}
      </div>

      {/* Safety Car / VSC Banner */}
      {raceState.safetyCar.status !== 'NONE' && (
        <div className="track-sc-banner">
          {raceState.safetyCar.status === 'SC' ? '🚗 SAFETY CAR' : '🟡 VIRTUAL SAFETY CAR'} ·{' '}
          {raceState.safetyCar.reason} (Günstiges Boxenfenster!)
        </div>
      )}

      {activePrediction && (
        <div
          className="track-rejoin-banner"
          style={{
            background: activePrediction.inTraffic ? '#FFEDD5' : '#DCFCE7',
            color: '#14161F',
          }}
        >
          <span>
            🎯 Rejoin {getDriverById(activePrediction.driverId).code}:{' '}
            <strong>
              {activePrediction.bestProjectedPosition === activePrediction.worstProjectedPosition
                ? `P${activePrediction.projectedPosition}`
                : `P${activePrediction.bestProjectedPosition}–P${activePrediction.worstProjectedPosition}`}
            </strong>{' '}
            ({activePrediction.trafficLabel})
          </span>
          <span className="mono">
            {activePrediction.isCheapPitWindow ? '🟡 ' : ''}-{activePrediction.minPitLossSeconds}–{activePrediction.maxPitLossSeconds}s
          </span>
        </div>
      )}
    </div>
  );
};
