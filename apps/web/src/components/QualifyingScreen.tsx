import React from 'react';
import {
  DRIVERS,
  formatLapTime,
  getDriverById,
  getTeamById,
  getTrackById,
  TIRE_SPECS,
  WEATHER_LABELS,
  type QualifyingState,
  type TireCompound,
} from '@owm/sim-core';
import { ComicPortrait } from './ComicPortrait';

interface QualifyingScreenProps {
  teamId: string;
  playerDriverIds?: string[];
  qualiState: QualifyingState;
  playerCompounds: Record<string, TireCompound>;
  onChangeCompound: (driverId: string, compound: TireCompound) => void;
  onRunNextRound: () => void;
  onProceedToRace: () => void;
  onQuickSimRace: () => void;
}

const QUALI_COMPOUNDS: TireCompound[] = ['SOFT', 'MEDIUM', 'HARD', 'INTER', 'WET'];

export const QualifyingScreen: React.FC<QualifyingScreenProps> = ({
  teamId,
  playerDriverIds,
  qualiState,
  playerCompounds,
  onChangeCompound,
  onRunNextRound,
  onProceedToRace,
  onQuickSimRace,
}) => {
  const team = getTeamById(teamId);
  const track = getTrackById(qualiState.trackId);
  const weatherInfo = WEATHER_LABELS[qualiState.weather];
  const playerDrivers = playerDriverIds
    ? playerDriverIds.map((id) => getDriverById(id))
    : DRIVERS.filter((d) => d.teamId === teamId);
  const bestOverall = qualiState.entries[0]?.bestTime ?? null;

  const roundBtnLabel =
    qualiState.round === 'Q1'
      ? '🚀 Q1 fahren (Top 15 weiter)'
      : qualiState.round === 'Q2'
        ? '🚀 Q2 fahren (Top 10 weiter)'
        : '🔥 Q3 Pole-Shootout starten!';

  return (
    <>
      <header className="team-header">
        <div>
          <h1 className="header-title">
            Qualifying · {qualiState.round === 'DONE' ? 'Startaufstellung' : qualiState.round}
          </h1>
          <div className="header-subtitle">
            {track.flag} {track.name} · {weatherInfo.icon} {weatherInfo.label}
          </div>
        </div>
        <span className="comic-badge" style={{ background: '#FFFFFF', color: '#14161F' }}>
          Schritt 2/3
        </span>
      </header>
      <div className="team-header-stripe" />

      <main className="screen-content">
        {/* Player Qualifying Tire Selector */}
        {qualiState.round !== 'DONE' && (
          <section className="comic-card" style={{ padding: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontWeight: 900, fontSize: '0.84rem' }}>
                Reifenwahl für {qualiState.round}
              </span>
              <span className="comic-badge" style={{ background: '#FEF3C7' }}>
                {weatherInfo.icon} {weatherInfo.label}
              </span>
            </div>

            {playerDrivers.map((d) => {
              const entry = qualiState.entries.find((e) => e.driverId === d.id);
              const isOut = entry?.eliminatedIn !== null;
              const selectedComp = playerCompounds[d.id] ?? (qualiState.weather === 'DRY' ? 'SOFT' : 'INTER');

              return (
                <div
                  key={d.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    padding: '6px 8px',
                    background: 'var(--paper)',
                    border: '2px solid var(--ink)',
                    borderRadius: 9,
                    opacity: isOut ? 0.55 : 1,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                    <ComicPortrait driver={d} team={team} size={38} />
                    <div>
                      <div style={{ fontWeight: 900, fontSize: '0.82rem' }}>{d.code}</div>
                      <div style={{ fontSize: '0.67rem', fontWeight: 800, color: 'var(--text-muted)' }}>
                        {isOut ? `Ausgeschieden (${entry?.eliminatedIn} · P${entry?.gridPosition})` : `Aktiv in ${qualiState.round}`}
                      </div>
                    </div>
                  </div>

                  {!isOut && (
                    <div className="compound-grid-5" style={{ width: 165 }}>
                      {QUALI_COMPOUNDS.map((comp) => {
                        const spec = TIRE_SPECS[comp];
                        const isActive = selectedComp === comp;
                        return (
                          <button
                            key={comp}
                            type="button"
                            className={`compound-pill ${isActive ? 'active' : ''}`}
                            style={{
                              background: isActive ? spec.color : '#FFFFFF',
                              color: isActive ? spec.textColor : '#14161F',
                              padding: '4px 1px',
                            }}
                            onClick={() => onChangeCompound(d.id, comp)}
                          >
                            {spec.shortLabel}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}

            <button
              type="button"
              className="comic-btn comic-btn-primary comic-btn-lg"
              onClick={onRunNextRound}
            >
              {roundBtnLabel}
            </button>
          </section>
        )}

        {qualiState.round === 'DONE' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
            <button
              type="button"
              className="comic-btn comic-btn-primary comic-btn-lg"
              onClick={onProceedToRace}
            >
              🏁 Live ins Rennen starten!
            </button>
            <button
              type="button"
              className="comic-btn comic-btn-secondary"
              style={{ width: '100%', padding: '9px 12px', fontSize: '0.8rem' }}
              onClick={onQuickSimRace}
            >
              ⚡ Rennen jetzt schnell berechnen (Auto-Sim)
            </button>
          </div>
        )}

        {/* Qualifying Classification Table */}
        <section>
          <div className="section-label">
            {qualiState.round === 'DONE' ? 'Offizielle Startaufstellung' : 'Aktuelle Qualifying-Zeiten'}
          </div>
          <div className="timing-list">
            {qualiState.entries.map((entry, idx) => {
              const driver = getDriverById(entry.driverId);
              const dTeam = getTeamById(entry.teamId);
              const isPlayer = entry.teamId === teamId;
              const tireSpec = TIRE_SPECS[entry.compound];
              const delta =
                entry.bestTime !== null && bestOverall !== null && idx > 0
                  ? `+${(entry.bestTime - bestOverall).toFixed(2)}s`
                  : idx === 0 && entry.bestTime !== null
                    ? 'POLE'
                    : '—';

              return (
                <React.Fragment key={entry.driverId}>
                  {idx === 10 && qualiState.round !== 'Q1' && (
                    <div className="quali-cutoff">✂️ Q2-Cut (Top 10 ins Q3)</div>
                  )}
                  {idx === 15 && qualiState.round !== 'Q1' && (
                    <div className="quali-cutoff">✂️ Q1-Cut (Top 15 ins Q2)</div>
                  )}

                  <div
                    className={`timing-row ${isPlayer ? 'is-player' : ''}`}
                    style={{ opacity: entry.eliminatedIn ? 0.72 : 1 }}
                  >
                    <span className="mono" style={{ fontWeight: 900 }}>
                      {entry.gridPosition}
                    </span>
                    <span
                      style={{
                        width: 6,
                        height: 20,
                        borderRadius: 3,
                        background: dTeam.primaryColor,
                        border: '1.5px solid #14161F',
                      }}
                    />
                    <div style={{ display: 'flex', alignItems: 'center', gap: 5, minWidth: 0 }}>
                      <strong style={{ fontSize: '0.8rem' }}>{driver.code}</strong>
                      <span style={{ fontSize: '0.66rem', color: 'var(--text-muted)' }}>
                        {dTeam.shortName}
                      </span>
                      {entry.eliminatedIn && (
                        <span className="comic-badge" style={{ background: '#FEE2E2', fontSize: '0.58rem', padding: '0 4px' }}>
                          {entry.eliminatedIn}
                        </span>
                      )}
                    </div>
                    <span className="mono" style={{ textAlign: 'right', fontSize: '0.71rem', fontWeight: 800 }}>
                      {entry.bestTime ? formatLapTime(entry.bestTime) : '—'}
                    </span>
                    <span
                      className="mono"
                      style={{
                        textAlign: 'right',
                        fontSize: '0.68rem',
                        fontWeight: idx === 0 ? 900 : 700,
                        color: idx === 0 ? '#7E22CE' : 'var(--text-muted)',
                      }}
                    >
                      {delta}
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
          </div>
        </section>
      </main>
    </>
  );
};
