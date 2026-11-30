import React from 'react';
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
  onRematch: () => void;
  onChangeTeam: () => void;
}

const POINTS_TABLE = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1];

export const PostRaceScreen: React.FC<PostRaceScreenProps> = ({
  raceState,
  onRematch,
  onChangeTeam,
}) => {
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

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          <button type="button" className="comic-btn comic-btn-primary comic-btn-lg" onClick={onRematch}>
            🔁 Nochmal
          </button>
          <button type="button" className="comic-btn comic-btn-secondary comic-btn-lg" onClick={onChangeTeam}>
            🏎️ Team wechseln
          </button>
        </div>

        {/* Full Classification */}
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
      </main>
    </>
  );
};
