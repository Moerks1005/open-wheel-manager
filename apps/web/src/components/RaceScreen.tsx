import React, { useMemo, useState } from 'react';
import {
  formatLapTime,
  getDriverById,
  getTeamById,
  getTirePerformanceInfo,
  hasSatisfiedCompoundRule,
  predictPitRejoin,
  TIRE_SPECS,
  type ErsMode,
  type PaceMode,
  type PitRejoinPrediction,
  type RaceState,
  type TireCompound,
} from '@owm/sim-core';
import { ComicPortrait } from './ComicPortrait';
import { PitPlannerModal } from './PitPlannerModal';
import { TrackCanvas } from './TrackCanvas';

interface RaceScreenProps {
  raceState: RaceState;
  speed: number;
  paused: boolean;
  onSetSpeed: (speed: number) => void;
  onTogglePause: () => void;
  onSetPace: (driverId: string, mode: PaceMode) => void;
  onSetErs: (driverId: string, mode: ErsMode) => void;
  onRequestPit: (driverId: string, compound: TireCompound) => void;
  onCancelPit: (driverId: string) => void;
  onFastForwardFinish?: () => void;
  onExitRace: () => void;
}

type RaceTab = 'STRATEGY' | 'TIMING' | 'RADIO';
type TimingViewMode = 'LAPS' | 'TIRES';

function getLossColors(lossSec: number, isInCliff: boolean): { bg: string; fg: string } {
  if (isInCliff || lossSec >= 1.8) return { bg: '#FEE2E2', fg: '#991B1B' };
  if (lossSec >= 0.8) return { bg: '#FEF3C7', fg: '#92400E' };
  return { bg: '#DCFCE7', fg: '#166534' };
}

const PACE_OPTIONS: Array<{ id: PaceMode; label: string; activeClass: string }> = [
  { id: 'CONSERVE', label: 'Schon.', activeClass: 'active-conserve' },
  { id: 'NORMAL', label: 'Normal', activeClass: 'active' },
  { id: 'PUSH', label: 'Push', activeClass: 'active-push' },
  { id: 'ATTACK', label: 'Attacke', activeClass: 'active-attack' },
];

const ERS_OPTIONS: Array<{ id: ErsMode; label: string }> = [
  { id: 'HARVEST', label: '⚡ Laden' },
  { id: 'BALANCED', label: 'Ausgl.' },
  { id: 'OVERTAKE', label: '🚀 Boost' },
];

export const RaceScreen: React.FC<RaceScreenProps> = ({
  raceState,
  speed,
  paused,
  onSetSpeed,
  onTogglePause,
  onSetPace,
  onSetErs,
  onRequestPit,
  onCancelPit,
  onFastForwardFinish,
  onExitRace,
}) => {
  const [activeTab, setActiveTab] = useState<RaceTab>('STRATEGY');
  const [timingView, setTimingView] = useState<TimingViewMode>('LAPS');
  const [pitModalDriverId, setPitModalDriverId] = useState<string | null>(null);
  const [previewCompounds, setPreviewCompounds] = useState<Record<string, TireCompound>>({});
  const [pinnedPreviewDriverId, setPinnedPreviewDriverId] = useState<string | null>(null);

  const playerTeam = getTeamById(raceState.playerTeamId);
  const sortedCars = useMemo(
    () => [...raceState.cars].sort((a, b) => a.position - b.position),
    [raceState.cars]
  );
  const playerCars = useMemo(() => {
    const teamCars = raceState.cars.filter((c) => c.teamId === raceState.playerTeamId);
    // Keep player's 2 driver cards in a fixed order (Car #1 top, Car #2 bottom) so controls never jump
    return teamCars.sort((a, b) => a.driverId.localeCompare(b.driverId));
  }, [raceState.cars, raceState.playerTeamId]);

  // Determine which driver's pit rejoin ghost marker to show on the 2D track
  const activeGhostDriverId =
    pitModalDriverId ??
    pinnedPreviewDriverId ??
    playerCars.find((c) => c.pitRequested)?.driverId ??
    null;

  const activePrediction: PitRejoinPrediction | null = useMemo(() => {
    if (!activeGhostDriverId) return null;
    const car = raceState.cars.find((c) => c.driverId === activeGhostDriverId);
    if (!car || car.finished || car.pitPhase !== 'NONE') return null;
    const comp = previewCompounds[activeGhostDriverId] ?? car.nextPitCompound;
    return predictPitRejoin(raceState, activeGhostDriverId, comp);
  }, [activeGhostDriverId, raceState, previewCompounds]);

  const modalCar = pitModalDriverId
    ? raceState.cars.find((c) => c.driverId === pitModalDriverId) ?? null
    : null;
  const modalCompound: TireCompound = modalCar
    ? previewCompounds[modalCar.driverId] ?? modalCar.nextPitCompound
    : 'MEDIUM';
  const modalPrediction =
    modalCar && modalCar.pitPhase === 'NONE'
      ? predictPitRejoin(raceState, modalCar.driverId, modalCompound)
      : null;

  return (
    <>
      {/* Team-Colored Race Header */}
      <header className="team-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button
            type="button"
            className="speed-btn"
            onClick={onExitRace}
            title="Zurück"
          >
            ←
          </button>
          <div>
            <div className="header-title mono">
              RUNDE {raceState.currentLeaderLap}/{raceState.totalLaps}
            </div>
            <div className="header-subtitle">{playerTeam.shortName} · Live-Rennen</div>
          </div>
        </div>

        <div className="speed-controls">
          <button
            type="button"
            className={`speed-btn ${paused ? 'active' : ''}`}
            onClick={onTogglePause}
            aria-label={paused ? 'Fortsetzen' : 'Pause'}
          >
            {paused ? '▶' : '⏸'}
          </button>
          {[1, 2, 4].map((s) => (
            <button
              key={s}
              type="button"
              className={`speed-btn ${!paused && speed === s ? 'active' : ''}`}
              onClick={() => {
                if (paused) onTogglePause();
                onSetSpeed(s);
              }}
            >
              {s}x
            </button>
          ))}
          {onFastForwardFinish && (
            <button
              type="button"
              className="speed-btn"
              onClick={onFastForwardFinish}
              title="Rest des Rennens sofort berechnen"
            >
              ⏭️
            </button>
          )}
        </div>
      </header>
      <div className="team-header-stripe" />

      {/* 2D Comic Track Map */}
      <section className="track-stage">
        <TrackCanvas raceState={raceState} activePrediction={activePrediction} />
      </section>

      {/* Mobile Tab Navigation */}
      <nav className="race-tabs">
        <button
          type="button"
          className={`race-tab-btn ${activeTab === 'STRATEGY' ? 'active' : ''}`}
          onClick={() => setActiveTab('STRATEGY')}
        >
          🎛️ Strategie
        </button>
        <button
          type="button"
          className={`race-tab-btn ${activeTab === 'TIMING' ? 'active' : ''}`}
          onClick={() => setActiveTab('TIMING')}
        >
          ⏱️ Live-Timing
        </button>
        <button
          type="button"
          className={`race-tab-btn ${activeTab === 'RADIO' ? 'active' : ''}`}
          onClick={() => setActiveTab('RADIO')}
        >
          📻 Funk ({raceState.events.length})
        </button>
      </nav>

      {/* Active Tab Content */}
      <main className="race-panel">
        {activeTab === 'STRATEGY' && (
          <>
            {playerCars.map((car) => {
              const driver = getDriverById(car.driverId);
              const tireSpec = TIRE_SPECS[car.compound];
              const tireInfo = getTirePerformanceInfo(car, raceState);
              const isCliff = tireInfo.isInCliff;
              const isHot = tireInfo.isOverheating;
              const combinedTireLoss =
                tireInfo.wearLossSeconds + tireInfo.overheatLossSeconds + tireInfo.weatherMismatchSeconds;
              const lossColors = getLossColors(
                combinedTireLoss,
                isCliff || isHot || tireInfo.isWrongTireForWeather
              );
              const ruleSatisfied = hasSatisfiedCompoundRule(car, raceState);
              const livePred =
                car.pitPhase === 'NONE' && !car.finished
                  ? predictPitRejoin(
                      raceState,
                      car.driverId,
                      previewCompounds[car.driverId] ?? car.nextPitCompound
                    )
                  : null;
              const isGhostPinned = pinnedPreviewDriverId === car.driverId;

              return (
                <article key={car.driverId} className="comic-card driver-card">
                  <div className="driver-card-top">
                    <div className="driver-identity">
                      <span className="pos-chip mono">P{car.position}</span>
                      <ComicPortrait driver={driver} team={playerTeam} size={46} />
                      <div>
                        <div style={{ fontWeight: 900, fontSize: '0.9rem', lineHeight: 1.1 }}>
                          {driver.firstName} {driver.lastName}
                        </div>
                        <div className="mono" style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-muted)' }}>
                          {car.position === 1
                            ? 'FÜHREND'
                            : `+${car.gapToLeader.toFixed(1)}s (Int +${car.intervalToAhead.toFixed(1)}s)`}
                        </div>
                      </div>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 3 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                        {!raceState.hadWetConditions && (
                          <span
                            className="comic-badge"
                            style={{
                              background: ruleSatisfied ? '#DCFCE7' : '#FEF3C7',
                              color: '#14161F',
                              fontSize: '0.6rem',
                              padding: '1px 5px',
                            }}
                            title={
                              ruleSatisfied
                                ? '2-Reifen-Regel erfüllt'
                                : 'Trockenrennen: 2. Trockenmischung noch nötig (+20s Strafe sonst)'
                            }
                          >
                            {ruleSatisfied ? '✓ 2M' : '⚠️ 2.M'}
                          </span>
                        )}
                        <span
                          className="tire-dot"
                          style={{ background: tireSpec.color, color: tireSpec.textColor }}
                          title={tireSpec.label}
                        >
                          {tireSpec.shortLabel}
                        </span>
                      </div>
                      <span className="mono" style={{ fontSize: '0.67rem', fontWeight: 800, color: 'var(--text-muted)' }}>
                        {car.pitPhase !== 'NONE' ? 'IN BOX' : `${car.speedKmh} km/h`}
                      </span>
                    </div>
                  </div>

                  {/* Lap Times & Tire Pace Loss Strip */}
                  <div className="lap-telemetry-strip">
                    <div className="lap-metric">
                      <span className="lap-metric-lbl">Letzte Rd.</span>
                      <span className="mono">
                        {car.lastLapTime ? formatLapTime(car.lastLapTime) : `~${formatLapTime(tireInfo.estimatedLapTime)}`}
                      </span>
                    </div>
                    <div className="lap-metric">
                      <span className="lap-metric-lbl">Beste / Pace</span>
                      <span className="mono">
                        {car.bestLapTime ? formatLapTime(car.bestLapTime) : `~${formatLapTime(tireInfo.estimatedLapTime)}`}
                      </span>
                    </div>
                    <span
                      className="loss-pill mono"
                      style={{ background: lossColors.bg, color: lossColors.fg }}
                      title="Aktueller Zeitverlust pro Runde durch Verschleiß, Temperatur & Wetter"
                    >
                      {tireInfo.isWrongTireForWeather ? '🌧️ ' : isHot ? '🔥 ' : '🛞 '}
                      {isCliff && !isHot && !tireInfo.isWrongTireForWeather ? '⚠️ ' : ''}+{combinedTireLoss.toFixed(1)}s/Rd.
                    </span>
                  </div>

                  {/* Tire Wear, Temp & ERS Bars */}
                  <div className="telemetry-bars">
                    <div className="bar-block">
                      <div className="bar-label-row">
                        <span style={{ color: isHot ? 'var(--red)' : 'inherit' }}>
                          {tireSpec.label} · <span className="mono">{Math.round(car.tireTempC)}°C</span>
                          {isHot ? ' 🔥' : ''}
                        </span>
                        <span className="mono" style={{ color: isCliff ? 'var(--red)' : 'inherit' }}>
                          {Math.round(car.tireLife)}% {isCliff ? '⚠️' : ''}
                        </span>
                      </div>
                      <div className="bar-track">
                        <div
                          className="bar-fill"
                          style={{
                            width: `${Math.max(0, Math.min(100, car.tireLife))}%`,
                            background: isCliff || isHot ? '#DC2626' : car.tireLife < 45 ? '#F59E0B' : '#22C55E',
                          }}
                        />
                      </div>
                    </div>

                    <div className="bar-block">
                      <div className="bar-label-row">
                        <span>
                          ERS-Batterie{car.ersMode === 'OVERTAKE' ? ' 🚀' : car.ersMode === 'HARVEST' ? ' ⚡' : ''}
                        </span>
                        <span className="mono" style={{ color: car.ersBattery <= 15 ? 'var(--red)' : 'inherit' }}>
                          {Math.round(car.ersBattery)}%
                        </span>
                      </div>
                      <div className="bar-track">
                        <div
                          className="bar-fill"
                          style={{
                            width: `${Math.max(0, Math.min(100, car.ersBattery))}%`,
                            background:
                              car.ersBattery <= 15
                                ? '#DC2626'
                                : car.ersMode === 'OVERTAKE'
                                  ? '#F59E0B'
                                  : car.ersMode === 'HARVEST'
                                    ? '#22C55E'
                                    : '#38BDF8',
                          }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Pace & ERS Controls */}
                  <div className="control-row">
                    <div className="segmented-4">
                      {PACE_OPTIONS.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          className={`seg-btn ${car.paceMode === opt.id ? opt.activeClass : ''}`}
                          onClick={() => onSetPace(car.driverId, opt.id)}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>

                    <div className="segmented-3">
                      {ERS_OPTIONS.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          className={`seg-btn ${car.ersMode === opt.id ? 'active-ers' : ''}`}
                          onClick={() => onSetErs(car.driverId, opt.id)}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Pit Planner & Live Rejoin Ghost Toggle */}
                  <div className="pit-action-row">
                    <button
                      type="button"
                      className={`comic-btn ${car.pitRequested ? 'comic-btn-dark' : 'comic-btn-primary'}`}
                      style={{ flex: 1, fontSize: '0.78rem', padding: '8px 10px' }}
                      disabled={car.pitPhase !== 'NONE' || car.finished}
                      onClick={() => setPitModalDriverId(car.driverId)}
                    >
                      {car.pitPhase !== 'NONE'
                        ? '🔧 Fahrzeug in der Boxengasse...'
                        : (() => {
                            const posRange = livePred
                              ? livePred.bestProjectedPosition === livePred.worstProjectedPosition
                                ? `P${livePred.projectedPosition}`
                                : `P${livePred.bestProjectedPosition}–P${livePred.worstProjectedPosition}`
                              : 'P?';
                            return car.pitRequested
                              ? `✅ Box geplant (${TIRE_SPECS[car.nextPitCompound].shortLabel}) → ${posRange}`
                              : `🔧 Box & Undercut ${livePred ? `(→ ${posRange}${livePred.undercutLevel === 'STRONG' ? ' 🔥' : ''})` : ''}`;
                          })()}
                    </button>

                    {livePred && (
                      <button
                        type="button"
                        className={`comic-btn ${isGhostPinned ? 'comic-btn-dark' : 'comic-btn-secondary'}`}
                        style={{ fontSize: '0.74rem', padding: '8px 9px' }}
                        onClick={() =>
                          setPinnedPreviewDriverId((prev) => (prev === car.driverId ? null : car.driverId))
                        }
                        title="Rejoin-Geistermarker auf Strecke ein-/ausblenden"
                      >
                        🎯
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </>
        )}

        {activeTab === 'TIMING' && (
          <div className="timing-list">
            {/* Sub-mode switcher: Lap Times vs. Tire Degradation Analysis */}
            <div className="timing-subtabs">
              <button
                type="button"
                className={`comic-btn ${timingView === 'LAPS' ? 'comic-btn-dark' : 'comic-btn-secondary'}`}
                style={{ fontSize: '0.74rem', padding: '6px 8px' }}
                onClick={() => setTimingView('LAPS')}
              >
                ⏱️ Rundenzeiten
              </button>
              <button
                type="button"
                className={`comic-btn ${timingView === 'TIRES' ? 'comic-btn-dark' : 'comic-btn-secondary'}`}
                style={{ fontSize: '0.74rem', padding: '6px 8px' }}
                onClick={() => setTimingView('TIRES')}
              >
                🛞 Reifen-Verlust
              </button>
            </div>

            {timingView === 'LAPS' ? (
              <>
                <div className="timing-col-header">
                  <span>#</span>
                  <span />
                  <span>Fahrer</span>
                  <span style={{ textAlign: 'right' }}>Letzte Rd.</span>
                  <span style={{ textAlign: 'right' }}>Abstand</span>
                  <span style={{ textAlign: 'right' }}>Rfn</span>
                </div>

                {sortedCars.map((car) => {
                  const driver = getDriverById(car.driverId);
                  const team = getTeamById(car.teamId);
                  const tireSpec = TIRE_SPECS[car.compound];
                  const tireInfo = getTirePerformanceInfo(car, raceState);
                  const isPlayer = car.teamId === raceState.playerTeamId;
                  const isFastestLap =
                    raceState.fastestLapDriverId === car.driverId &&
                    car.lastLapTime !== null &&
                    raceState.fastestLapTime !== null &&
                    Math.abs(car.lastLapTime - raceState.fastestLapTime) < 0.01;
                  const isPersonalBest =
                    !isFastestLap &&
                    car.lastLapTime !== null &&
                    car.bestLapTime !== null &&
                    Math.abs(car.lastLapTime - car.bestLapTime) < 0.01;
                  const showRejoinBefore =
                    activePrediction &&
                    activePrediction.driverId !== car.driverId &&
                    activePrediction.projectedPosition === car.position;

                  return (
                    <React.Fragment key={car.driverId}>
                      {showRejoinBefore && activePrediction && (
                        <div
                          className="timing-rejoin-marker"
                          style={{
                            background: activePrediction.inTraffic ? '#FFEDD5' : '#DCFCE7',
                          }}
                        >
                          <span>
                            ↳ 🎯 {getDriverById(activePrediction.driverId).code} Rejoin{' '}
                            {activePrediction.bestProjectedPosition === activePrediction.worstProjectedPosition
                              ? `ca. P${activePrediction.projectedPosition}`
                              : `P${activePrediction.bestProjectedPosition}–P${activePrediction.worstProjectedPosition}`}
                          </span>
                          <span>{activePrediction.trafficLabel}</span>
                        </div>
                      )}

                      <div className={`timing-row ${isPlayer ? 'is-player' : ''}`}>
                        <span className="mono" style={{ fontWeight: 900 }}>
                          {car.position}
                        </span>
                        <span
                          style={{
                            width: 6,
                            height: 20,
                            borderRadius: 3,
                            background: team.primaryColor,
                            border: '1.5px solid #14161F',
                          }}
                        />
                        <div style={{ display: 'flex', alignItems: 'center', gap: 5, minWidth: 0 }}>
                          <strong style={{ fontSize: '0.8rem' }}>{driver.code}</strong>
                          <span
                            style={{
                              fontSize: '0.66rem',
                              color: 'var(--text-muted)',
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                            }}
                          >
                            {team.shortName}
                          </span>
                          {car.pitPhase !== 'NONE' && (
                            <span className="comic-badge" style={{ background: '#FACC15', padding: '0 5px', fontSize: '0.6rem' }}>
                              BOX
                            </span>
                          )}
                        </div>
                        <span
                          className="mono"
                          style={{
                            textAlign: 'right',
                            fontSize: '0.71rem',
                            fontWeight: 800,
                            color: isFastestLap ? '#7E22CE' : isPersonalBest ? '#15803D' : car.lastLapTime ? 'var(--ink)' : 'var(--text-muted)',
                          }}
                        >
                          {car.lastLapTime ? formatLapTime(car.lastLapTime) : `~${formatLapTime(tireInfo.estimatedLapTime)}`}
                        </span>
                        <span className="mono" style={{ textAlign: 'right', fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                          {car.position === 1 ? 'LEAD' : `+${car.gapToLeader.toFixed(1)}s`}
                        </span>
                        <span
                          className="tire-dot"
                          style={{ background: tireSpec.color, color: tireSpec.textColor, justifySelf: 'end' }}
                        >
                          {tireSpec.shortLabel}
                        </span>
                      </div>
                    </React.Fragment>
                  );
                })}
              </>
            ) : (
              <>
                <div
                  className="comic-card-sm"
                  style={{ padding: '6px 9px', fontSize: '0.71rem', fontWeight: 700, background: '#FEF9C3', marginBottom: 2 }}
                >
                  🛞 Zeigt pro Fahrer den aktuellen <strong>Zeitverlust durch Reifenverschleiß</strong> (vs. frische Reifen) & die aktuelle Pace.
                </div>

                {sortedCars.map((car) => {
                  const driver = getDriverById(car.driverId);
                  const team = getTeamById(car.teamId);
                  const tireSpec = TIRE_SPECS[car.compound];
                  const tireInfo = getTirePerformanceInfo(car, raceState);
                  const combinedLoss =
                    tireInfo.wearLossSeconds + tireInfo.overheatLossSeconds + tireInfo.weatherMismatchSeconds;
                  const lossColors = getLossColors(
                    combinedLoss,
                    tireInfo.isInCliff || tireInfo.isOverheating || tireInfo.isWrongTireForWeather
                  );
                  const isPlayer = car.teamId === raceState.playerTeamId;
                  const barPct = Math.min(100, (combinedLoss / 4.5) * 100);

                  return (
                    <div key={car.driverId} className={`tire-analysis-row ${isPlayer ? 'is-player' : ''}`}>
                      <div className="tire-analysis-top">
                        <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                          <span className="mono" style={{ fontWeight: 900, minWidth: 20 }}>
                            P{car.position}
                          </span>
                          <span
                            style={{
                              width: 6,
                              height: 16,
                              borderRadius: 3,
                              background: team.primaryColor,
                              border: '1.5px solid #14161F',
                            }}
                          />
                          <strong>{driver.code}</strong>
                          <span
                            className="tire-dot"
                            style={{
                              width: 19,
                              height: 19,
                              fontSize: '0.64rem',
                              background: tireSpec.color,
                              color: tireSpec.textColor,
                            }}
                          >
                            {tireSpec.shortLabel}
                          </span>
                          <span className="mono" style={{ fontSize: '0.66rem', color: tireInfo.isOverheating ? 'var(--red)' : 'var(--text-muted)' }}>
                            {Math.round(car.tireLife)}% · {Math.round(car.tireTempC)}°C{tireInfo.isOverheating ? '🔥' : ''}
                          </span>
                        </div>

                        <span className="mono" style={{ fontSize: '0.71rem', fontWeight: 800 }}>
                          ~{formatLapTime(tireInfo.estimatedLapTime)}
                        </span>
                      </div>

                      <div className="tire-analysis-bottom">
                        <div className="loss-bar-track">
                          <div
                            className="loss-bar-fill"
                            style={{
                              width: `${barPct}%`,
                              background:
                                tireInfo.isInCliff || tireInfo.isOverheating || combinedLoss >= 1.8
                                  ? '#DC2626'
                                  : combinedLoss >= 0.8
                                    ? '#F59E0B'
                                    : '#22C55E',
                            }}
                          />
                        </div>
                        <span
                          className="loss-pill mono"
                          style={{ background: lossColors.bg, color: lossColors.fg, padding: '1px 6px', fontSize: '0.68rem' }}
                        >
                          {tireInfo.isOverheating ? '🔥 ' : tireInfo.isInCliff ? '⚠️ ' : ''}+{combinedLoss.toFixed(1)}s/Rd.
                        </span>
                        <span className="mono" style={{ fontSize: '0.64rem', color: 'var(--text-muted)' }}>
                          vs. Soft +{tireInfo.totalLossVsFreshSoft.toFixed(1)}s
                        </span>
                      </div>
                    </div>
                  );
                })}
              </>
            )}

            {raceState.fastestLapDriverId && raceState.fastestLapTime && (
              <div
                className="comic-card-sm"
                style={{ padding: '7px 10px', marginTop: 4, fontSize: '0.76rem', fontWeight: 800, background: '#F3E8FF' }}
              >
                ⏱️ Schnellste Runde: {getDriverById(raceState.fastestLapDriverId).code} —{' '}
                <span className="mono">{formatLapTime(raceState.fastestLapTime)}</span>
              </div>
            )}
          </div>
        )}

        {activeTab === 'RADIO' && (
          <div className="event-list">
            {raceState.events.map((ev) => (
              <div key={ev.id} className="event-bubble">
                <span>{ev.message}</span>
                <span className="mono" style={{ fontSize: '0.68rem', color: 'var(--text-muted)', flexShrink: 0 }}>
                  R{ev.lap}
                </span>
              </div>
            ))}
          </div>
        )}
      </main>

      {/* Pit-Stop & Undercut Planner Modal */}
      {modalCar && modalPrediction && (
        <PitPlannerModal
          car={modalCar}
          tireLossSeconds={
            getTirePerformanceInfo(modalCar, raceState).wearLossSeconds +
            getTirePerformanceInfo(modalCar, raceState).overheatLossSeconds +
            getTirePerformanceInfo(modalCar, raceState).weatherMismatchSeconds
          }
          trackWetness={raceState.weather.trackWetness}
          needsSecondDryCompound={!hasSatisfiedCompoundRule(modalCar, raceState)}
          selectedCompound={modalCompound}
          onSelectCompound={(comp) =>
            setPreviewCompounds((prev) => ({ ...prev, [modalCar.driverId]: comp }))
          }
          prediction={modalPrediction}
          onConfirmPit={() => {
            onRequestPit(modalCar.driverId, modalCompound);
            setPitModalDriverId(null);
          }}
          onCancelPit={() => {
            onCancelPit(modalCar.driverId);
            setPitModalDriverId(null);
          }}
          onClose={() => setPitModalDriverId(null)}
        />
      )}
    </>
  );
};
