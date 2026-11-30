import React from 'react';
import {
  DRIVERS,
  TEAMS,
  TIRE_SPECS,
  type Team,
  type TireCompound,
} from '@owm/sim-core';
import { ComicPortrait } from './ComicPortrait';
import { SponsorBadge } from './SponsorBadge';

interface TeamSelectScreenProps {
  selectedTeamId: string;
  onSelectTeam: (teamId: string) => void;
  totalLaps: number;
  onChangeLaps: (laps: number) => void;
  startingCompounds: Record<string, TireCompound>;
  onChangeStartingCompound: (driverId: string, compound: TireCompound) => void;
  onStartRace: () => void;
}

const COMPOUNDS: TireCompound[] = ['SOFT', 'MEDIUM', 'HARD'];

function ratingToStars(rating: number): string {
  const stars = Math.max(1, Math.min(5, Math.round((rating - 68) / 5.5)));
  return '★'.repeat(stars) + '☆'.repeat(5 - stars);
}

export const TeamSelectScreen: React.FC<TeamSelectScreenProps> = ({
  selectedTeamId,
  onSelectTeam,
  totalLaps,
  onChangeLaps,
  startingCompounds,
  onChangeStartingCompound,
  onStartRace,
}) => {
  const selectedTeam: Team = TEAMS.find((t) => t.id === selectedTeamId) ?? TEAMS[0];
  const teamDrivers = DRIVERS.filter((d) => d.teamId === selectedTeam.id);

  return (
    <>
      <header className="team-header">
        <div>
          <h1 className="header-title">Open Wheel Manager</h1>
          <div className="header-subtitle">Rennstall wählen & Strategie starten</div>
        </div>
        <span
          className="comic-badge"
          style={{ background: '#FFFFFF', color: '#14161F' }}
        >
          v0.1 MVP
        </span>
      </header>
      <div className="team-header-stripe" />

      <main className="screen-content">
        {/* Selected Team Showcase */}
        <section className="comic-card showcase-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <div>
              <div style={{ fontSize: '1.12rem', fontWeight: 900, lineHeight: 1.1 }}>{selectedTeam.name}</div>
              <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', marginTop: 2 }}>
                Auto-Pace <span className="mono">{selectedTeam.carPerformance}</span> · Boxencrew{' '}
                <span className="mono">{selectedTeam.pitStopBaseSeconds.toFixed(2)}s</span>
              </div>
            </div>
            <div className="star-row" style={{ fontSize: '0.95rem' }}>
              {ratingToStars(selectedTeam.carPerformance)}
            </div>
          </div>

          <div className="sponsor-row">
            {selectedTeam.sponsors.map((sp) => (
              <SponsorBadge key={sp.id} sponsor={sp} />
            ))}
          </div>

          <div>
            <div className="section-label">Deine Fahrer & Startreifen</div>
            <div className="driver-setup-grid">
              {teamDrivers.map((driver) => {
                const activeComp = startingCompounds[driver.id] ?? 'MEDIUM';
                return (
                  <div key={driver.id} className="driver-setup-box">
                    <div className="driver-setup-head">
                      <ComicPortrait driver={driver} team={selectedTeam} size={48} />
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: 900, fontSize: '0.82rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {driver.firstName} {driver.lastName}
                        </div>
                        <div style={{ fontSize: '0.7rem', fontWeight: 800, color: 'var(--text-muted)' }}>
                          #{driver.number} · Pace <span className="mono">{driver.pace}</span>
                        </div>
                      </div>
                    </div>

                    <div className="compound-selector">
                      {COMPOUNDS.map((comp) => {
                        const spec = TIRE_SPECS[comp];
                        const isActive = activeComp === comp;
                        return (
                          <button
                            key={comp}
                            type="button"
                            className={`compound-pill ${isActive ? 'active' : ''}`}
                            style={{
                              background: isActive ? spec.color : '#FFFFFF',
                              color: isActive ? spec.textColor : '#14161F',
                            }}
                            onClick={() => onChangeStartingCompound(driver.id, comp)}
                          >
                            {spec.shortLabel}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div>
            <div className="section-label">Renndistanz · Autodromo del Sole</div>
            <div className="laps-row">
              {[
                { laps: 12, label: '12 Rd. Sprint' },
                { laps: 20, label: '20 Rd. GP' },
                { laps: 35, label: '35 Rd. Lang' },
              ].map((opt) => (
                <button
                  key={opt.laps}
                  type="button"
                  className={`comic-btn ${totalLaps === opt.laps ? 'comic-btn-primary' : 'comic-btn-secondary'}`}
                  style={{ padding: '7px 6px', fontSize: '0.76rem' }}
                  onClick={() => onChangeLaps(opt.laps)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            className="comic-btn comic-btn-primary comic-btn-lg"
            onClick={onStartRace}
          >
            🏁 Rennen Starten!
          </button>
        </section>

        {/* All 10 Teams Grid */}
        <section>
          <div className="section-label">Rennstall auswählen (10 Teams)</div>
          <div className="team-grid">
            {TEAMS.map((team) => {
              const isSelected = team.id === selectedTeam.id;
              return (
                <button
                  key={team.id}
                  type="button"
                  className={`team-tile ${isSelected ? 'selected' : ''}`}
                  onClick={() => onSelectTeam(team.id)}
                >
                  <div
                    className="team-tile-bar"
                    style={{
                      background: `linear-gradient(90deg, ${team.primaryColor} 72%, ${team.secondaryColor} 72%)`,
                    }}
                  />
                  <div className="team-tile-name">{team.name}</div>
                  <div className="team-tile-meta">
                    <span className="star-row">{ratingToStars(team.carPerformance)}</span>
                    <span className="mono">{team.carPerformance}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </main>
    </>
  );
};
