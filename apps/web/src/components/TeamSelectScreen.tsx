import React from 'react';
import {
  DRIVERS,
  TEAMS,
  TIRE_SPECS,
  TRACKS,
  type Team,
  type TireCompound,
} from '@owm/sim-core';
import { ComicPortrait } from './ComicPortrait';
import { SponsorBadge } from './SponsorBadge';

interface TeamSelectScreenProps {
  selectedTeamId: string;
  onSelectTeam: (teamId: string) => void;
  selectedTrackId: string;
  onSelectTrack: (trackId: string) => void;
  totalLaps: number;
  onChangeLaps: (laps: number) => void;
  startingCompounds: Record<string, TireCompound>;
  onChangeStartingCompound: (driverId: string, compound: TireCompound) => void;
  savedCareerSummary: { teamName: string; season: number; round: number; totalRounds: number } | null;
  onContinueCareer: () => void;
  onStartNewCareer: () => void;
  onStartWeekend: () => void;
  onStartQuickRace: () => void;
  onQuickSimStandalone: () => void;
}

const COMPOUNDS: TireCompound[] = ['SOFT', 'MEDIUM', 'HARD'];

function ratingToStars(rating: number): string {
  const stars = Math.max(1, Math.min(5, Math.round((rating - 68) / 5.5)));
  return '★'.repeat(stars) + '☆'.repeat(5 - stars);
}

export const TeamSelectScreen: React.FC<TeamSelectScreenProps> = ({
  selectedTeamId,
  onSelectTeam,
  selectedTrackId,
  onSelectTrack,
  totalLaps,
  onChangeLaps,
  startingCompounds,
  onChangeStartingCompound,
  savedCareerSummary,
  onContinueCareer,
  onStartNewCareer,
  onStartWeekend,
  onStartQuickRace,
  onQuickSimStandalone,
}) => {
  const selectedTeam: Team = TEAMS.find((t) => t.id === selectedTeamId) ?? TEAMS[0];
  const teamDrivers = DRIVERS.filter((d) => d.teamId === selectedTeam.id);

  return (
    <>
      <header className="team-header">
        <div>
          <h1 className="header-title">Open Wheel Manager</h1>
          <div className="header-subtitle">Karriere & Grand-Prix-Modus</div>
        </div>
        <span
          className="comic-badge"
          style={{ background: '#FFFFFF', color: '#14161F' }}
        >
          v0.3.0
        </span>
      </header>
      <div className="team-header-stripe" />

      <main className="screen-content">
        {/* Saved Career Banner */}
        {savedCareerSummary && (
          <section
            className="comic-card"
            style={{ padding: 11, background: '#FEF08A', display: 'flex', flexDirection: 'column', gap: 7 }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div style={{ fontWeight: 900, fontSize: '0.92rem' }}>
                  🏆 Gespeicherte Karriere
                </div>
                <div style={{ fontSize: '0.74rem', fontWeight: 700 }}>
                  {savedCareerSummary.teamName} · Saison {savedCareerSummary.season} · GP {savedCareerSummary.round}/{savedCareerSummary.totalRounds}
                </div>
              </div>
              <button
                type="button"
                className="comic-btn comic-btn-dark"
                style={{ fontSize: '0.78rem', padding: '8px 12px' }}
                onClick={onContinueCareer}
              >
                ▶ Weiter
              </button>
            </div>
          </section>
        )}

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
            <div className="section-label">Deine Fahrer & Standard-Startreifen</div>
            <div className="driver-setup-grid">
              {teamDrivers.map((driver) => {
                const activeComp = startingCompounds[driver.id] ?? 'MEDIUM';
                return (
                  <div key={driver.id} className="driver-setup-box">
                    <div className="driver-setup-head">
                      <ComicPortrait driver={driver} team={selectedTeam} size={46} />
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
            <div className="section-label">Renndistanz</div>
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

          <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
            <button
              type="button"
              className="comic-btn comic-btn-primary comic-btn-lg"
              onClick={onStartNewCareer}
            >
              🏆 Neue Karriere starten (12-Rennen-WM)
            </button>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
              <button
                type="button"
                className="comic-btn comic-btn-secondary"
                style={{ padding: '8px 6px', fontSize: '0.74rem' }}
                onClick={onStartWeekend}
              >
                🗓️ Einzel-Wochenende
              </button>
              <button
                type="button"
                className="comic-btn comic-btn-secondary"
                style={{ padding: '8px 6px', fontSize: '0.74rem' }}
                onClick={onStartQuickRace}
              >
                ⚡ Live-Schnellrennen
              </button>
            </div>
            <button
              type="button"
              className="comic-btn comic-btn-secondary"
              style={{ width: '100%', padding: '7px 10px', fontSize: '0.72rem' }}
              onClick={onQuickSimStandalone}
            >
              ⏩ Einzelrennen sofort berechnen (Auto-Sim)
            </button>
          </div>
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

        {/* Track Selector (12 Circuits for Single Race / Weekend) */}
        <section>
          <div className="section-label">Strecke für Einzelrennen ({TRACKS.length} Grand-Prix-Kurse)</div>
          <div className="track-grid">
            {TRACKS.map((trk) => {
              const isSel = trk.id === selectedTrackId;
              return (
                <button
                  key={trk.id}
                  type="button"
                  className={`track-card ${isSel ? 'selected' : ''}`}
                  onClick={() => onSelectTrack(trk.id)}
                >
                  <div style={{ fontWeight: 900, fontSize: '0.78rem', lineHeight: 1.15 }}>
                    {trk.flag} {trk.name}
                  </div>
                  <div style={{ fontSize: '0.63rem', fontWeight: 700, color: 'var(--text-muted)' }}>
                    {trk.tagline}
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
