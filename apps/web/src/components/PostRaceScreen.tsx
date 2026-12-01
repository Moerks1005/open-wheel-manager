import React, { useState } from 'react';
import {
  formatLapTime,
  getDriverById,
  getTeamById,
  TIRE_SPECS,
  type RaceState,
} from '@owm/sim-core';
import { ComicPortrait } from './ComicPortrait';

interface PostRaceScreenProps {
  raceState: RaceState;
  isCareerMode?: boolean;
  onReturnToCareerHq?: () => void;
  onRematch: () => void;
  onChangeTeam: () => void;
}

type PostRaceTab = 'RESULTS' | 'STINTS';

const POINTS_TABLE = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1];

export const PostRaceScreen: React.FC<PostRaceScreenProps> = ({
  raceState,
  isCareerMode,
  onReturnToCareerHq,
  onRematch,
  onChangeTeam,
}) => {
  const [activeTab, setActiveTab] = useState<PostRaceTab>('RESULTS');
  const ordered = [...raceState.cars].sort((a, b) => a.position - b.position);
  const podium = [ordered[1], ordered[0], ordered[2]].filter(Boolean);
  const playerTeam = getTeamById(raceState.playerTeamId);

  const playerPoints = ordered
    .filter((c) => c.teamId === raceState.playerTeamId)
    .reduce((sum, c) => sum + (POINTS_TABLE[c.position - 1] ?? 0), 0);

  return (
    <>
      <header className="team-header">
        <div>
          <h1 className="header-title">🏁 Rennergebnis</h1>
          <div className="header-subtitle">
            {playerTeam.name} · +{playerPoints} WM-Punkte
          </div>
        </div>
        <span className="comic-badge" style={{ background: '#FFFFFF', color: '#14161F' }}>
          {raceState.totalLaps} Runden
        </span>
      </header>
      <div className="team-header-stripe" />

      <main className="screen-content">
        {/* Comic Podium */}
        <section className="podium-grid">
          {podium.map((car) => {
            const driver = getDriverById(car.driverId);
            const team = getTeamById(car.teamId);
            const medal = car.position === 1 ? '🥇 P1' : car.position === 2 ? '🥈 P2' : '🥉 P3';
            return (
              <div key={car.driverId} className={`podium-step ${car.position === 1 ? 'p1' : ''}`}>
                <span className="comic-badge" style={{ background: team.primaryColor, color: team.textOnPrimary }}>
                  {medal}
                </span>
                <ComicPortrait driver={driver} team={team} size={car.position === 1 ? 64 : 52} />
                <div style={{ fontWeight: 900, fontSize: '0.82rem', lineHeight: 1.1 }}>
                  {driver.firstName} {driver.lastName}
                </div>
                <div style={{ fontSize: '0.68rem', fontWeight: 700, color: 'var(--text-muted)' }}>
                  {team.shortName}
                </div>
              </div>
            );
          })}
        </section>

        {raceState.fastestLapDriverId && raceState.fastestLapTime && (
          <div
            className="comic-card-sm"
            style={{ padding: '8px 12px', background: '#F3E8FF', fontWeight: 800, fontSize: '0.8rem', textAlign: 'center' }}
          >
            ⏱️ Schnellste Rennrunde: {getDriverById(raceState.fastestLapDriverId).firstName}{' '}
            {getDriverById(raceState.fastestLapDriverId).lastName} ({formatLapTime(raceState.fastestLapTime)})
          </div>
        )}

        {isCareerMode && onReturnToCareerHq ? (
          <button
            type="button"
            className="comic-btn comic-btn-primary comic-btn-lg"
            onClick={onReturnToCareerHq}
          >
            🏢 Weiter ins Team-HQ (Abrechnung & nächster GP) →
          </button>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <button type="button" className="comic-btn comic-btn-primary comic-btn-lg" onClick={onRematch}>
              🔁 Nochmal
            </button>
            <button type="button" className="comic-btn comic-btn-secondary comic-btn-lg" onClick={onChangeTeam}>
              🏎️ Menü
            </button>
          </div>
        )}

        {/* View Switcher: Classification vs. Tire Stints & Pit Stops */}
        <div className="post-race-tabs">
          <button
            type="button"
            className={`comic-btn ${activeTab === 'RESULTS' ? 'comic-btn-dark' : 'comic-btn-secondary'}`}
            style={{ fontSize: '0.78rem', padding: '7px 8px' }}
            onClick={() => setActiveTab('RESULTS')}
          >
            🏁 Gesamtklassement
          </button>
          <button
            type="button"
            className={`comic-btn ${activeTab === 'STINTS' ? 'comic-btn-dark' : 'comic-btn-secondary'}`}
            style={{ fontSize: '0.78rem', padding: '7px 8px' }}
            onClick={() => setActiveTab('STINTS')}
          >
            🛞 Reifen & Stopps
          </button>
        </div>

        {activeTab === 'RESULTS' ? (
          <section>
            <div className="section-label">Gesamtklassement</div>
            <div className="timing-list">
              {ordered.map((car) => {
                const driver = getDriverById(car.driverId);
                const team = getTeamById(car.teamId);
                const pts = POINTS_TABLE[car.position - 1] ?? 0;
                const isPlayer = car.teamId === raceState.playerTeamId;
                return (
                  <div key={car.driverId} className={`timing-row ${isPlayer ? 'is-player' : ''}`}>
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
                    <div>
                      <strong>{driver.code}</strong>{' '}
                      <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>{driver.lastName}</span>
                      {car.compoundRulePenaltyApplied && (
                        <span
                          className="comic-badge"
                          style={{ marginLeft: 5, background: '#FEE2E2', color: '#991B1B', fontSize: '0.58rem', padding: '0 4px' }}
                          title="+20s Strafe: Nur 1 Trockenreifen-Mischung genutzt"
                        >
                          +20s
                        </span>
                      )}
                    </div>
                    <span className="mono" style={{ textAlign: 'right', fontSize: '0.72rem' }}>
                      {car.position === 1 ? 'SIEGER' : `+${car.gapToLeader.toFixed(1)}s`}
                    </span>
                    <span className="mono" style={{ textAlign: 'right', fontSize: '0.72rem', fontWeight: 900 }}>
                      {pts > 0 ? `+${pts}` : '—'}
                    </span>
                    <span
                      className="tire-dot"
                      style={{
                        background: TIRE_SPECS[car.compound].color,
                        color: TIRE_SPECS[car.compound].textColor,
                        justifySelf: 'end',
                      }}
                    >
                      {car.pitStopsCompleted}P
                    </span>
                  </div>
                );
              })}
            </div>
          </section>
        ) : (
          <section>
            <div className="section-label">
              Reifen-Stints & Boxenstopps ({raceState.totalLaps} Runden)
            </div>
            <div className="stint-card-list">
              {ordered.map((car) => {
                const driver = getDriverById(car.driverId);
                const team = getTeamById(car.teamId);
                const isPlayer = car.teamId === raceState.playerTeamId;
                const stints = car.stints.filter((s) => s.laps > 0);
                const pitStops = stints.filter((s) => s.pitLap !== undefined);
                const totalStintLaps = Math.max(
                  1,
                  stints.reduce((sum, s) => sum + s.laps, 0)
                );

                return (
                  <div key={car.driverId} className={`stint-row ${isPlayer ? 'is-player' : ''}`}>
                    <div className="stint-row-head">
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span className="mono" style={{ fontWeight: 900, minWidth: 22 }}>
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
                        <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
                          {driver.lastName}
                        </span>
                      </div>
                      <span className="mono" style={{ fontSize: '0.68rem', fontWeight: 800, color: 'var(--text-muted)' }}>
                        {car.pitStopsCompleted === 0
                          ? '0 Stopps'
                          : car.pitStopsCompleted === 1
                            ? '1 Stopp'
                            : `${car.pitStopsCompleted} Stopps`}
                      </span>
                    </div>

                    {/* Proportional Tire Stint Bar */}
                    <div className="stint-bar">
                      {stints.map((stint, idx) => {
                        const spec = TIRE_SPECS[stint.compound];
                        const widthPct = (stint.laps / totalStintLaps) * 100;
                        return (
                          <div
                            key={`${car.driverId}-stint-${idx}`}
                            className="stint-seg mono"
                            style={{
                              width: `${widthPct}%`,
                              background: spec.color,
                              color: spec.textColor,
                            }}
                            title={`${spec.label}: Runde ${stint.startLap}–${stint.endLap} (${stint.laps} Rd.)`}
                          >
                            {widthPct >= 14 ? `${spec.shortLabel} ${stint.laps}R` : spec.shortLabel}
                          </div>
                        );
                      })}
                    </div>

                    {/* Detailed Stints & Pit Stop Laps */}
                    <div className="stint-pit-list">
                      {pitStops.length === 0 ? (
                        <span className="stint-pit-pill">
                          Durchgefahren ({TIRE_SPECS[car.compound].label}, {raceState.totalLaps} Rd.)
                        </span>
                      ) : (
                        pitStops.map((stint, idx) => {
                          const nextStint = stints[idx + 1];
                          const nextLabel = nextStint ? TIRE_SPECS[nextStint.compound].shortLabel : '?';
                          return (
                            <span
                              key={`${car.driverId}-pit-${idx}`}
                              className={`stint-pit-pill mono ${stint.pitMistake ? 'mistake' : ''}`}
                              title={
                                stint.pitMistake
                                  ? `Boxenstopp-Patzer in Runde ${stint.pitLap} (${stint.pitStopDurationSeconds}s Standzeit)`
                                  : `Boxenstopp in Runde ${stint.pitLap}`
                              }
                            >
                              🔧 R{stint.pitLap} ({TIRE_SPECS[stint.compound].shortLabel}→{nextLabel}
                              {stint.pitStopDurationSeconds !== undefined ? ` · ${stint.pitStopDurationSeconds.toFixed(1)}s` : ''}
                              {stint.pitMistake ? ' ⚠️' : ''})
                            </span>
                          );
                        })
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </main>
    </>
  );
};
