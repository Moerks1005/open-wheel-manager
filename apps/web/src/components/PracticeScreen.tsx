import React, { useState } from 'react';
import {
  DRIVERS,
  evaluateDriverSetup,
  getDriverById,
  getTeamById,
  getTrackById,
  type CarSetup,
  type SetupFeedback,
} from '@owm/sim-core';
import { ComicPortrait } from './ComicPortrait';

interface PracticeScreenProps {
  teamId: string;
  trackId: string;
  playerDriverIds?: string[];
  setups: Record<string, CarSetup>;
  feedbacks: Record<string, SetupFeedback | null>;
  stintsLeft: Record<string, number>;
  onChangeSetup: (driverId: string, setup: CarSetup) => void;
  onRunStint: (driverId: string) => void;
  onCopyToTeammate: (fromDriverId: string, toDriverId: string) => void;
  onContinueToQualifying: () => void;
  onBack: () => void;
}

export const PracticeScreen: React.FC<PracticeScreenProps> = ({
  teamId,
  trackId,
  playerDriverIds,
  setups,
  feedbacks,
  stintsLeft,
  onChangeSetup,
  onRunStint,
  onCopyToTeammate,
  onContinueToQualifying,
  onBack,
}) => {
  const team = getTeamById(teamId);
  const track = getTrackById(trackId);
  const teamDrivers = playerDriverIds
    ? playerDriverIds.map((id) => getDriverById(id))
    : DRIVERS.filter((d) => d.teamId === teamId);
  const [activeDriverId, setActiveDriverId] = useState<string>(teamDrivers[0].id);

  const activeDriver = teamDrivers.find((d) => d.id === activeDriverId) ?? teamDrivers[0];
  const otherDriver = teamDrivers.find((d) => d.id !== activeDriver.id) ?? teamDrivers[1];
  const setup = setups[activeDriver.id] ?? { wings: 50, suspension: 50, gearing: 50 };
  const fb = feedbacks[activeDriver.id] ?? null;
  const remaining = stintsLeft[activeDriver.id] ?? 3;

  const scoreBg =
    !fb ? '#F1F5F9' : fb.matchScore >= 85 ? '#DCFCE7' : fb.matchScore >= 65 ? '#FEF3C7' : '#FEE2E2';

  return (
    <>
      <header className="team-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button type="button" className="speed-btn" onClick={onBack}>
            ←
          </button>
          <div>
            <h1 className="header-title">Freies Training</h1>
            <div className="header-subtitle">
              {track.flag} {track.name} · Setup-Findung
            </div>
          </div>
        </div>
        <span className="comic-badge" style={{ background: '#FFFFFF', color: '#14161F' }}>
          Schritt 1/3
        </span>
      </header>
      <div className="team-header-stripe" />

      <main className="screen-content">
        {/* Driver Switcher */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          {teamDrivers.map((d) => {
            const isSel = d.id === activeDriver.id;
            const dFb = feedbacks[d.id];
            return (
              <button
                key={d.id}
                type="button"
                className={`comic-card-sm`}
                onClick={() => setActiveDriverId(d.id)}
                style={{
                  padding: '8px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 7,
                  background: isSel ? 'color-mix(in srgb, var(--team-primary) 22%, white)' : '#FFFFFF',
                  borderWidth: isSel ? 3 : 2,
                }}
              >
                <ComicPortrait driver={d} team={team} size={40} />
                <div style={{ textAlign: 'left', minWidth: 0 }}>
                  <div style={{ fontWeight: 900, fontSize: '0.82rem' }}>{d.code}</div>
                  <div className="mono" style={{ fontSize: '0.68rem', fontWeight: 800, color: 'var(--text-muted)' }}>
                    {dFb ? `Setup ${dFb.matchScore}%` : 'Noch kein Test'}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Track Hint & Match Score */}
        <section className="comic-card" style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <div>
              <div style={{ fontWeight: 900, fontSize: '0.94rem' }}>
                Setup für {activeDriver.firstName} {activeDriver.lastName}
              </div>
              <div style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-muted)' }}>
                {track.tagline}
              </div>
            </div>
            <div
              className="comic-badge mono"
              style={{ background: scoreBg, color: '#14161F', fontSize: '0.8rem', padding: '4px 9px' }}
            >
              {fb ? `${fb.matchScore}% (${fb.lapBonusSeconds <= 0 ? '' : '+'}${fb.lapBonusSeconds.toFixed(2)}s)` : '—%'}
            </div>
          </div>

          {/* 3 Setup Sliders */}
          <div className="setup-slider-block">
            <div className="setup-slider-head">
              <span>🪽 Abtrieb (Flügel): <strong className="mono">{setup.wings}</strong></span>
              <span style={{ fontSize: '0.72rem' }}>{fb ? fb.wingsHint : 'Noch nicht getestet'}</span>
            </div>
            <input
              type="range"
              min={10}
              max={90}
              value={setup.wings}
              className="comic-range"
              onChange={(e) => onChangeSetup(activeDriver.id, { ...setup, wings: Number(e.target.value) })}
            />
            <div className="setup-ends">
              <span>Top-Speed (Wenig Flügel)</span>
              <span>Kurvengrip (Viel Flügel)</span>
            </div>
          </div>

          <div className="setup-slider-block">
            <div className="setup-slider-head">
              <span>🛞 Fahrwerk: <strong className="mono">{setup.suspension}</strong></span>
              <span style={{ fontSize: '0.72rem' }}>{fb ? fb.suspensionHint : 'Noch nicht getestet'}</span>
            </div>
            <input
              type="range"
              min={10}
              max={90}
              value={setup.suspension}
              className="comic-range"
              onChange={(e) => onChangeSetup(activeDriver.id, { ...setup, suspension: Number(e.target.value) })}
            />
            <div className="setup-ends">
              <span>Weich (Bodenwellen)</span>
              <span>Hart (Direktes Einlenken)</span>
            </div>
          </div>

          <div className="setup-slider-block">
            <div className="setup-slider-head">
              <span>⚙️ Getriebe: <strong className="mono">{setup.gearing}</strong></span>
              <span style={{ fontSize: '0.72rem' }}>{fb ? fb.gearingHint : 'Noch nicht getestet'}</span>
            </div>
            <input
              type="range"
              min={10}
              max={90}
              value={setup.gearing}
              className="comic-range"
              onChange={(e) => onChangeSetup(activeDriver.id, { ...setup, gearing: Number(e.target.value) })}
            />
            <div className="setup-ends">
              <span>Kurz (Beschleunigung)</span>
              <span>Lang (Höchstgeschwindigkeit)</span>
            </div>
          </div>

          {/* Stint Actions */}
          <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr', gap: 8 }}>
            <button
              type="button"
              className="comic-btn comic-btn-primary"
              style={{ padding: '10px 8px', fontSize: '0.8rem' }}
              disabled={remaining <= 0}
              onClick={() => onRunStint(activeDriver.id)}
            >
              🧪 Test-Stint fahren ({remaining} übrig)
            </button>
            <button
              type="button"
              className="comic-btn comic-btn-secondary"
              style={{ padding: '10px 8px', fontSize: '0.74rem' }}
              onClick={() => onCopyToTeammate(activeDriver.id, otherDriver.id)}
            >
              📋 Auf {otherDriver.code} kopieren
            </button>
          </div>
        </section>

        <button
          type="button"
          className="comic-btn comic-btn-dark comic-btn-lg"
          onClick={onContinueToQualifying}
        >
          ⏱️ Weiter zum Qualifying (Q1–Q3) →
        </button>

        {/* Subtle helper note */}
        <div style={{ textAlign: 'center', fontSize: '0.7rem', fontWeight: 700, color: 'var(--text-muted)' }}>
          Tipp: Ein Setup über 85% bringt bis zu −0,65s pro Runde in Qualifying & Rennen!
          {/* Touch evaluateDriverSetup type reference cleanly */}
          {(() => {
            void evaluateDriverSetup;
            return null;
          })()}
        </div>
      </main>
    </>
  );
};
