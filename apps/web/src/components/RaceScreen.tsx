import React, { useMemo, useState } from 'react';
import {
  formatLapTime,
  getDriverById,
  getTeamById,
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
  onExitRace: () => void;
}

type RaceTab = 'STRATEGY' | 'TIMING' | 'RADIO';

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
  onExitRace,
}) => {
  const [activeTab, setActiveTab] = useState<RaceTab>('STRATEGY');
  const [pitModalDriverId, setPitModalDriverId] = useState<string | null>(null);
  const [previewCompounds, setPreviewCompounds] = useState<Record<string, TireCompound>>({});
  const [pinnedPreviewDriverId, setPinnedPreviewDriverId] = useState<string | null>(null);

  const playerTeam = getTeamById(raceState.playerTeamId);
  const sortedCars = useMemo(
    () => [...raceState.cars].sort((a, b) => a.position - b.position),
    [raceState.cars]
  );
  const playerCars = useMemo(
    () => sortedCars.filter((c) => c.teamId === raceState.playerTeamId),
    [sortedCars, raceState.playerTeamId]
  );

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
            title="Zurück zur Teamauswahl"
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
              const isCliff = car.tireLife <= tireSpec.cliffThreshold;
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
                      <span
                        className="tire-dot"
                        style={{ background: tireSpec.color, color: tireSpec.textColor }}
                        title={tireSpec.label}
                      >
                        {tireSpec.shortLabel}
                      </span>
                      <span className="mono" style={{ fontSize: '0.67rem', fontWeight: 800, color: 'var(--text-muted)' }}>
                        {car.pitPhase !== 'NONE' ? 'IN BOX' : `${car.speedKmh} km/h`}
                      </span>
                    </div>
                  </div>

                  {/* Tire Wear & ERS Bars */}
                  <div className="telemetry-bars">
                    <div className="bar-block">
                      <div className="bar-label-row">
                        <span>Reifen ({tireSpec.label})</span>
                        <span className="mono" style={{ color: isCliff ? 'var(--red)' : 'inherit' }}>
                          {Math.round(car.tireLife)}% {isCliff ? '⚠️' : ''}
                        </span>
                      </div>
                      <div className="bar-track">
                        <div
                          className="bar-fill"
                          style={{
                            width: `${car.tireLife}%`,
                            background: isCliff ? '#DC2626' : car.tireLife < 45 ? '#F59E0B' : '#22C55E',
                          }}
                        />
                      </div>
                    </div>

                    <div className="bar-block">
                      <div className="bar-label-row">
                        <span>ERS-Batterie</span>
                        <span className="mono">{Math.round(car.ersBattery)}%</span>
                      </div>
                      <div className="bar-track">
                        <div
                          className="bar-fill"
                          style={{
                            width: `${car.ersBattery}%`,
                            background: '#38BDF8',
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
                        : car.pitRequested
                          ? `✅ Box geplant (${TIRE_SPECS[car.nextPitCompound].shortLabel}) → P${livePred?.projectedPosition ?? '?'}`
                          : `🔧 Box & Undercut ${livePred ? `(→ P${livePred.projectedPosition}${livePred.undercutLevel === 'STRONG' ? ' 🔥' : ''})` : ''}`}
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
            {sortedCars.map((car) => {
              const driver = getDriverById(car.driverId);
              const team = getTeamById(car.teamId);
              const tireSpec = TIRE_SPECS[car.compound];
              const isPlayer = car.teamId === raceState.playerTeamId;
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
                        ↳ 🎯 {getDriverById(activePrediction.driverId).code} Rejoin ca. P{activePrediction.projectedPosition}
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
                      <strong style={{ fontSize: '0.82rem' }}>{driver.code}</strong>
                      <span
                        style={{
                          fontSize: '0.68rem',
                          color: 'var(--text-muted)',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {team.shortName}
                      </span>
                      {car.pitPhase !== 'NONE' && (
                        <span className="comic-badge" style={{ background: '#FACC15', padding: '0 5px', fontSize: '0.62rem' }}>
                          BOX
                        </span>
                      )}
                    </div>
                    <span className="mono" style={{ textAlign: 'right', fontSize: '0.73rem' }}>
                      {car.position === 1 ? 'LEADER' : `+${car.gapToLeader.toFixed(1)}s`}
                    </span>
                    <span className="mono" style={{ textAlign: 'right', fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                      {Math.round(car.tireLife)}%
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
