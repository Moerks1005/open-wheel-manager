import React, { useMemo, useState } from 'react';
import {
  DEV_AREA_META,
  DEV_RISK_SPECS,
  getCareerTeamPerformance,
  getDriverById,
  getTeamById,
  getTrackById,
  type CareerState,
  type DevArea,
  type DevRisk,
} from '@owm/sim-core';
import { ComicPortrait } from './ComicPortrait';
import { SponsorBadge } from './SponsorBadge';

interface CareerHubScreenProps {
  career: CareerState;
  onStartWeekend: () => void;
  onQuickSimRace: () => void;
  onStartDev: (area: DevArea, risk: DevRisk) => void;
  onSignSponsor: (offerId: string) => void;
  onResolveInbox: (messageId: string, choiceId: string) => void;
  onRenewDriver: (driverId: string) => void;
  onSignTransfer: (replaceDriverId: string, newDriverId: string) => void;
  onAdvanceSeason: () => void;
  onExitToMenu: () => void;
  onExportSave: () => void;
}

type HubTab = 'HQ' | 'DEV' | 'FINANCE' | 'DRIVERS' | 'STANDINGS';
type StandingsSub = 'TEAMS' | 'DRIVERS' | 'CALENDAR';

const DEV_AREAS: DevArea[] = ['ENGINE', 'AERO', 'CHASSIS', 'TIRES', 'PITCREW'];
const DEV_RISKS: DevRisk[] = ['SAFE', 'BALANCED', 'RISKY'];

export const CareerHubScreen: React.FC<CareerHubScreenProps> = ({
  career,
  onStartWeekend,
  onQuickSimRace,
  onStartDev,
  onSignSponsor,
  onResolveInbox,
  onRenewDriver,
  onSignTransfer,
  onAdvanceSeason,
  onExitToMenu,
  onExportSave,
}) => {
  const [tab, setTab] = useState<HubTab>('HQ');
  const [standingsSub, setStandingsSub] = useState<StandingsSub>('TEAMS');
  const [replaceTargetId, setReplaceTargetId] = useState<string | null>(null);

  const playerTeamStatic = getTeamById(career.playerTeamId);
  const playerTeam = career.teams.find((t) => t.teamId === career.playerTeamId)!;
  const playerDrivers = useMemo(
    () => career.drivers.filter((d) => d.teamId === career.playerTeamId),
    [career.drivers, career.playerTeamId]
  );
  const marketDrivers = useMemo(
    () =>
      career.drivers
        .filter((d) => d.teamId !== career.playerTeamId)
        .sort((a, b) => {
          // Free agents first, then sorted by pace
          const aFree = a.teamId === null ? 0 : 1;
          const bFree = b.teamId === null ? 0 : 1;
          if (aFree !== bFree) return aFree - bFree;
          return getDriverById(b.driverId).pace - getDriverById(a.driverId).pace;
        }),
    [career.drivers, career.playerTeamId]
  );

  const sortedTeams = useMemo(
    () => [...career.teams].sort((a, b) => b.points - a.points),
    [career.teams]
  );
  const sortedDrivers = useMemo(
    () =>
      career.drivers
        .filter((d) => d.teamId !== null || d.points > 0)
        .sort((a, b) => b.points - a.points),
    [career.drivers]
  );

  const kwmPos = sortedTeams.findIndex((t) => t.teamId === career.playerTeamId) + 1;
  const nextTrackId = career.calendarTrackIds[Math.min(career.currentRound - 1, career.calendarTrackIds.length - 1)];
  const nextTrack = getTrackById(nextTrackId);
  const unreadEvents = career.inbox.filter((m) => !m.resolved).length;

  const hasTitleSponsor = career.sponsors.some((s) => s.slot === 'TITLE');
  const secondarySponsorCount = career.sponsors.filter((s) => s.slot === 'SECONDARY').length;
  const baseIncomePerRace = career.sponsors.reduce((s, sp) => s + sp.basePayPerRaceM, 0);
  const salariesPerRace = playerDrivers.reduce((s, d) => s + d.salaryPerRaceM, 0);

  return (
    <>
      <header className="team-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button type="button" className="speed-btn" onClick={onExitToMenu} title="Hauptmenü">
            ☰
          </button>
          <div>
            <h1 className="header-title">{playerTeamStatic.shortName} HQ</h1>
            <div className="header-subtitle">
              Saison {career.season} · {career.seasonFinished ? 'Saisonende' : `GP ${career.currentRound}/${career.calendarTrackIds.length}`} · KWM P{kwmPos}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
          <span className="comic-badge mono" style={{ background: '#FFFFFF', color: '#14161F' }}>
            €{playerTeam.budgetM.toFixed(1)}M
          </span>
          <button type="button" className="speed-btn" onClick={onExportSave} title="Spielstand kopieren">
            💾
          </button>
        </div>
      </header>
      <div className="team-header-stripe" />

      <main className="career-body">
        {/* ==================== TAB 1: HQ & INBOX ==================== */}
        {tab === 'HQ' && (
          <>
            {career.seasonFinished ? (
              <section className="comic-card" style={{ padding: 14, background: '#FEF08A', display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ fontWeight: 900, fontSize: '1.1rem' }}>
                  🏆 Saison {career.season} abgeschlossen!
                </div>
                <div style={{ fontSize: '0.82rem', fontWeight: 700 }}>
                  Konstrukteurs-WM: <strong>Platz {kwmPos}</strong> ({playerTeam.points} Pkt.) · Vorstandsziel: Platz {career.boardTargetPos}
                </div>
                <div style={{ fontSize: '0.78rem', fontWeight: 700 }}>
                  WM-Prämie für nächste Saison: <strong>+€{Math.max(4, 15 - kwmPos)} Mio.</strong>
                </div>
                <button
                  type="button"
                  className="comic-btn comic-btn-primary comic-btn-lg"
                  onClick={onAdvanceSeason}
                >
                  🎉 Saison {career.season + 1} starten!
                </button>
              </section>
            ) : (
              <section className="comic-card" style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 9 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <div className="section-label" style={{ margin: 0 }}>
                      Nächster Grand Prix · Runde {career.currentRound}/{career.calendarTrackIds.length}
                    </div>
                    <div style={{ fontWeight: 900, fontSize: '1.05rem', marginTop: 2 }}>
                      {nextTrack.flag} {nextTrack.name}
                    </div>
                    <div style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-muted)' }}>
                      {nextTrack.tagline} · 🌧️ {Math.round(nextTrack.rainChance * 100)}% · 🚗 SC {Math.round(nextTrack.safetyCarChance * 100)}%
                    </div>
                  </div>
                  <span className="comic-badge mono" style={{ background: '#FEF3C7' }}>
                    Auto {getCareerTeamPerformance(playerTeam)}
                  </span>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <button
                    type="button"
                    className="comic-btn comic-btn-primary comic-btn-lg"
                    onClick={onStartWeekend}
                  >
                    🏁 Rennwochenende starten
                  </button>
                  <button
                    type="button"
                    className="comic-btn comic-btn-secondary"
                    style={{ width: '100%', padding: '9px 12px', fontSize: '0.8rem' }}
                    onClick={onQuickSimRace}
                  >
                    ⚡ Rennen schnell berechnen (Auto-Sim)
                  </button>
                </div>
              </section>
            )}

            {/* Board Confidence */}
            <section className="comic-card-sm" style={{ padding: '9px 11px', display: 'flex', flexDirection: 'column', gap: 5 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.76rem', fontWeight: 800 }}>
                <span>🎯 Vorstandsziel: KWM Top {career.boardTargetPos} (Aktuell P{kwmPos})</span>
                <span className="mono">Vertrauen {career.boardConfidence}%</span>
              </div>
              <div className="bar-track">
                <div
                  className="bar-fill"
                  style={{
                    width: `${career.boardConfidence}%`,
                    background: career.boardConfidence >= 65 ? '#22C55E' : career.boardConfidence >= 40 ? '#F59E0B' : '#DC2626',
                  }}
                />
              </div>
            </section>

            {/* Comic Inbox */}
            <section style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div className="section-label">📬 Comic-Postfach ({unreadEvents > 0 ? `${unreadEvents} offen` : 'Alles erledigt'})</div>
              {career.inbox.map((msg) => (
                <article key={msg.id} className={`comic-card-sm inbox-card ${!msg.resolved ? 'unread' : ''}`}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6 }}>
                    <strong style={{ fontSize: '0.84rem' }}>
                      {msg.icon} {msg.title}
                    </strong>
                    <span className="mono" style={{ fontSize: '0.66rem', color: 'var(--text-muted)' }}>
                      GP {msg.round}
                    </span>
                  </div>
                  <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)' }}>
                    {msg.body}
                  </div>
                  {!msg.resolved && msg.choices && (
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginTop: 3 }}>
                      {msg.choices.map((ch) => (
                        <button
                          key={ch.id}
                          type="button"
                          className="comic-btn comic-btn-primary"
                          style={{ flexDirection: 'column', padding: '7px 6px', fontSize: '0.72rem', gap: 1 }}
                          onClick={() => onResolveInbox(msg.id, ch.id)}
                        >
                          <span>{ch.label}</span>
                          <span style={{ fontSize: '0.62rem', opacity: 0.85 }}>{ch.hint}</span>
                        </button>
                      ))}
                    </div>
                  )}
                  {msg.resolved && msg.chosenLabel && (
                    <div style={{ fontSize: '0.69rem', fontWeight: 800, color: '#15803D' }}>
                      ✓ Gewählt: {msg.chosenLabel}
                    </div>
                  )}
                </article>
              ))}
            </section>
          </>
        )}

        {/* ==================== TAB 2: DEVELOPMENT ==================== */}
        {tab === 'DEV' && (
          <>
            <section className="comic-card-sm" style={{ padding: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 900, fontSize: '0.84rem' }}>
                <span>🔬 Aktive Projekte ({career.activeProjects.length}/2)</span>
                <span className="mono">Budget: €{playerTeam.budgetM.toFixed(1)}M</span>
              </div>
              {career.activeProjects.length === 0 ? (
                <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginTop: 4, fontWeight: 700 }}>
                  Keine laufenden Upgrades. Starte unten bis zu 2 Projekte gleichzeitig!
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 7 }}>
                  {career.activeProjects.map((p) => (
                    <div
                      key={p.id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '6px 8px',
                        background: 'var(--paper)',
                        border: '2px solid var(--ink)',
                        borderRadius: 8,
                        fontSize: '0.75rem',
                        fontWeight: 800,
                      }}
                    >
                      <span>
                        {DEV_AREA_META[p.area].icon} {p.title}
                      </span>
                      <span className="comic-badge mono" style={{ background: '#FEF3C7' }}>
                        noch {p.racesRemaining} GP
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {DEV_AREAS.map((area) => {
              const meta = DEV_AREA_META[area];
              const currentVal =
                area === 'ENGINE'
                  ? playerTeam.engine
                  : area === 'AERO'
                    ? playerTeam.aero
                    : area === 'CHASSIS'
                      ? playerTeam.chassis
                      : area === 'TIRES'
                        ? playerTeam.tireWearRating
                        : playerTeam.pitStopBaseSeconds;
              const barPct =
                area === 'PITCREW'
                  ? Math.max(10, Math.min(100, ((3.1 - currentVal) / 1.25) * 100))
                  : currentVal;
              const slotsFull = career.activeProjects.length >= 2;

              return (
                <article key={area} className="comic-card dev-area-card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <strong style={{ fontSize: '0.88rem' }}>
                        {meta.icon} {meta.label}
                      </strong>
                      <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 700 }}>
                        {meta.description}
                      </div>
                    </div>
                    <span className="comic-badge mono" style={{ background: 'var(--paper)' }}>
                      {area === 'PITCREW' ? `${currentVal.toFixed(2)}s` : `${currentVal}/99`}
                    </span>
                  </div>

                  <div className="bar-track">
                    <div
                      className="bar-fill"
                      style={{ width: `${barPct}%`, background: 'var(--team-primary)' }}
                    />
                  </div>

                  <div className="risk-row">
                    {DEV_RISKS.map((risk) => {
                      const spec = DEV_RISK_SPECS[risk];
                      const canAfford = playerTeam.budgetM >= spec.costM;
                      const gainText = area === 'PITCREW' ? `-${spec.pitGainSec}s` : `+${spec.gain}`;
                      return (
                        <button
                          key={risk}
                          type="button"
                          className="risk-btn"
                          disabled={slotsFull || !canAfford}
                          onClick={() => onStartDev(area, risk)}
                        >
                          <span>{spec.label} ({gainText})</span>
                          <span className="mono" style={{ color: 'var(--text-muted)' }}>
                            €{spec.costM}M · {spec.races} GP
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </article>
              );
            })}
          </>
        )}

        {/* ==================== TAB 3: FINANCES & SPONSORS ==================== */}
        {tab === 'FINANCE' && (
          <>
            <section className="comic-card" style={{ padding: 11, display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ fontWeight: 900, fontSize: '0.92rem' }}>💰 Finanz-Übersicht pro Rennen</div>
              <div className="forecast-grid">
                <div className="forecast-metric" style={{ background: '#DCFCE7' }}>
                  <div className="forecast-metric-val mono">+€{baseIncomePerRace.toFixed(2)}M</div>
                  <div className="forecast-metric-lbl">Sponsoren fix</div>
                </div>
                <div className="forecast-metric" style={{ background: '#FEE2E2' }}>
                  <div className="forecast-metric-val mono">-€{(salariesPerRace + 0.65).toFixed(2)}M</div>
                  <div className="forecast-metric-lbl">Gehalt & Ops</div>
                </div>
                <div className="forecast-metric">
                  <div className="forecast-metric-val mono">€{playerTeam.budgetM.toFixed(1)}M</div>
                  <div className="forecast-metric-lbl">Kontostand</div>
                </div>
              </div>
            </section>

            <section style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
              <div className="section-label">
                Aktive Sponsoren ({career.sponsors.length}/3 · 1 Haupt + 2 Neben)
              </div>
              {career.sponsors.map((sp) => (
                <div key={sp.id} className="comic-card-sm" style={{ padding: 9, display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <SponsorBadge sponsor={sp.sponsor} />
                    <span className="comic-badge mono" style={{ background: '#FEF3C7' }}>
                      {sp.slot === 'TITLE' ? 'Hauptsponsor' : 'Nebensponsor'} · {sp.racesRemaining} GP
                    </span>
                  </div>
                  <div style={{ fontSize: '0.73rem', fontWeight: 700 }}>
                    Fix: <strong className="mono">€{sp.basePayPerRaceM}M/GP</strong> · Ziel-Bonus:{' '}
                    <strong className="mono">+€{sp.bonusPayM}M</strong> ({sp.objectiveLabel})
                  </div>
                </div>
              ))}
            </section>

            <section style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
              <div className="section-label">Neue Sponsoren-Angebote</div>
              {career.sponsorOffers.map((offer) => {
                const slotFree =
                  offer.slot === 'TITLE' ? !hasTitleSponsor : secondarySponsorCount < 2;
                return (
                  <div key={offer.id} className="comic-card-sm" style={{ padding: 9, display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <SponsorBadge sponsor={offer.sponsor} />
                      <button
                        type="button"
                        className="comic-btn comic-btn-primary"
                        style={{ fontSize: '0.72rem', padding: '5px 9px', opacity: slotFree ? 1 : 0.45 }}
                        disabled={!slotFree}
                        onClick={() => onSignSponsor(offer.id)}
                      >
                        {slotFree ? '✍️ Unterschreiben' : 'Slot belegt'}
                      </button>
                    </div>
                    <div style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-muted)' }}>
                      {offer.slot === 'TITLE' ? 'Hauptsponsor' : 'Nebensponsor'} ({offer.racesRemaining} GP) · Fix €{offer.basePayPerRaceM}M · Bonus +€{offer.bonusPayM}M ({offer.objectiveLabel})
                    </div>
                  </div>
                );
              })}
            </section>
          </>
        )}

        {/* ==================== TAB 4: DRIVERS & TRANSFER MARKET ==================== */}
        {tab === 'DRIVERS' && (
          <>
            <section style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div className="section-label">Deine Stammfahrer</div>
              {playerDrivers.map((dState) => {
                const drv = getDriverById(dState.driverId);
                const isSelectedForReplace = replaceTargetId === dState.driverId;
                return (
                  <div key={dState.driverId} className="comic-card" style={{ padding: 10, display: 'flex', flexDirection: 'column', gap: 7 }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <ComicPortrait driver={drv} team={playerTeamStatic} size={48} />
                        <div>
                          <div style={{ fontWeight: 900, fontSize: '0.9rem' }}>
                            {drv.firstName} {drv.lastName} ({drv.code})
                          </div>
                          <div className="mono" style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--text-muted)' }}>
                            Pace {drv.pace} · Reifen {drv.tireManagement} · Moral {dState.morale}%
                          </div>
                          <div className="mono" style={{ fontSize: '0.7rem', fontWeight: 800 }}>
                            €{dState.salaryPerRaceM}M/GP · Vertrag: {dState.contractSeasonsLeft} Saison(s)
                          </div>
                        </div>
                      </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                      <button
                        type="button"
                        className="comic-btn comic-btn-secondary"
                        style={{ fontSize: '0.72rem', padding: '6px 8px' }}
                        disabled={playerTeam.budgetM < 0.5}
                        onClick={() => onRenewDriver(dState.driverId)}
                      >
                        ✍️ Verlängern (+2J · €0,5M)
                      </button>
                      <button
                        type="button"
                        className={`comic-btn ${isSelectedForReplace ? 'comic-btn-dark' : 'comic-btn-primary'}`}
                        style={{ fontSize: '0.72rem', padding: '6px 8px' }}
                        onClick={() =>
                          setReplaceTargetId((prev) => (prev === dState.driverId ? null : dState.driverId))
                        }
                      >
                        {isSelectedForReplace ? '✓ Cockpit gewählt' : '🔄 Cockpit ersetzen'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </section>

            <section style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div className="section-label">
                Transfermarkt {replaceTargetId ? `(Ersatz für ${getDriverById(replaceTargetId).code} wählen)` : '– wähle oben erst ein Cockpit zum Ersetzen'}
              </div>
              {marketDrivers.slice(0, 12).map((dState) => {
                const drv = getDriverById(dState.driverId);
                const curTeam = dState.teamId ? getTeamById(dState.teamId) : null;
                const canSign = Boolean(replaceTargetId) && playerTeam.budgetM >= dState.buyoutM;

                return (
                  <div
                    key={dState.driverId}
                    className="comic-card-sm"
                    style={{ padding: '7px 9px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <ComicPortrait driver={drv} team={curTeam ?? playerTeamStatic} size={40} />
                      <div>
                        <div style={{ fontWeight: 900, fontSize: '0.82rem' }}>
                          {drv.firstName} {drv.lastName}{' '}
                          <span className="comic-badge" style={{ background: curTeam ? '#F1F5F9' : '#DCFCE7', fontSize: '0.6rem', padding: '1px 5px' }}>
                            {curTeam ? curTeam.shortName : 'FREI'}
                          </span>
                        </div>
                        <div className="mono" style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 700 }}>
                          Pace {drv.pace} · Reifen {drv.tireManagement} · €{dState.salaryPerRaceM}M/GP
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      className="comic-btn comic-btn-primary"
                      style={{ fontSize: '0.69rem', padding: '5px 8px', opacity: canSign ? 1 : 0.45 }}
                      disabled={!canSign}
                      onClick={() => {
                        if (replaceTargetId) {
                          onSignTransfer(replaceTargetId, dState.driverId);
                          setReplaceTargetId(null);
                        }
                      }}
                    >
                      €{dState.buyoutM}M
                    </button>
                  </div>
                );
              })}
            </section>
          </>
        )}

        {/* ==================== TAB 5: STANDINGS & 12-RACE CALENDAR ==================== */}
        {tab === 'STANDINGS' && (
          <>
            <div className="segmented-3">
              <button
                type="button"
                className={`comic-btn ${standingsSub === 'TEAMS' ? 'comic-btn-dark' : 'comic-btn-secondary'}`}
                style={{ fontSize: '0.73rem', padding: '6px 4px' }}
                onClick={() => setStandingsSub('TEAMS')}
              >
                🏭 KWM
              </button>
              <button
                type="button"
                className={`comic-btn ${standingsSub === 'DRIVERS' ? 'comic-btn-dark' : 'comic-btn-secondary'}`}
                style={{ fontSize: '0.73rem', padding: '6px 4px' }}
                onClick={() => setStandingsSub('DRIVERS')}
              >
                🧑‍✈️ Fahrer-WM
              </button>
              <button
                type="button"
                className={`comic-btn ${standingsSub === 'CALENDAR' ? 'comic-btn-dark' : 'comic-btn-secondary'}`}
                style={{ fontSize: '0.73rem', padding: '6px 4px' }}
                onClick={() => setStandingsSub('CALENDAR')}
              >
                🗓️ Kalender
              </button>
            </div>

            {standingsSub === 'TEAMS' && (
              <div className="timing-list">
                {sortedTeams.map((tState, idx) => {
                  const t = getTeamById(tState.teamId);
                  const isPlayer = t.id === career.playerTeamId;
                  return (
                    <div key={t.id} className={`timing-row ${isPlayer ? 'is-player' : ''}`} style={{ gridTemplateColumns: '26px 8px 1fr 58px 52px' }}>
                      <span className="mono" style={{ fontWeight: 900 }}>{idx + 1}</span>
                      <span style={{ width: 7, height: 20, borderRadius: 3, background: t.primaryColor, border: '1.5px solid #14161F' }} />
                      <strong>{t.name}</strong>
                      <span className="mono" style={{ textAlign: 'right', fontSize: '0.68rem', color: 'var(--text-muted)' }}>
                        Auto {getCareerTeamPerformance(tState)}
                      </span>
                      <span className="mono" style={{ textAlign: 'right', fontWeight: 900 }}>
                        {tState.points} Pkt
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            {standingsSub === 'DRIVERS' && (
              <div className="timing-list">
                {sortedDrivers.map((dState, idx) => {
                  const drv = getDriverById(dState.driverId);
                  const t = dState.teamId ? getTeamById(dState.teamId) : null;
                  const isPlayer = dState.teamId === career.playerTeamId;
                  return (
                    <div key={drv.id} className={`timing-row ${isPlayer ? 'is-player' : ''}`} style={{ gridTemplateColumns: '26px 8px 1fr 56px' }}>
                      <span className="mono" style={{ fontWeight: 900 }}>{idx + 1}</span>
                      <span style={{ width: 7, height: 20, borderRadius: 3, background: t?.primaryColor ?? '#94A3B8', border: '1.5px solid #14161F' }} />
                      <div>
                        <strong>{drv.firstName} {drv.lastName}</strong>{' '}
                        <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>{t?.shortName ?? 'FREI'}</span>
                      </div>
                      <span className="mono" style={{ textAlign: 'right', fontWeight: 900 }}>
                        {dState.points} Pkt
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            {standingsSub === 'CALENDAR' && (
              <div className="timing-list">
                {career.calendarTrackIds.map((trkId, idx) => {
                  const roundNum = idx + 1;
                  const trk = getTrackById(trkId);
                  const hist = career.history.find((h) => h.round === roundNum);
                  const isNext = !career.seasonFinished && roundNum === career.currentRound;
                  return (
                    <div
                      key={trkId}
                      className={`comic-card-sm ${isNext ? 'is-player' : ''}`}
                      style={{
                        padding: '7px 9px',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        background: isNext ? 'color-mix(in srgb, var(--team-primary) 18%, white)' : '#FFFFFF',
                      }}
                    >
                      <div>
                        <strong style={{ fontSize: '0.8rem' }}>
                          R{roundNum} · {trk.flag} {trk.name}
                        </strong>
                        <div style={{ fontSize: '0.66rem', color: 'var(--text-muted)', fontWeight: 700 }}>
                          {trk.tagline}
                        </div>
                      </div>
                      <span className="comic-badge mono" style={{ background: hist ? '#DCFCE7' : isNext ? '#FEF08A' : '#F1F5F9' }}>
                        {hist ? `🏆 ${getDriverById(hist.winnerDriverId).code}` : isNext ? 'NÄCHSTER' : 'Offen'}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}
      </main>

      {/* Mobile-First Sticky Bottom Navigation */}
      <nav className="bottom-nav">
        {[
          { id: 'HQ' as HubTab, icon: '🏠', label: unreadEvents > 0 ? `HQ (${unreadEvents})` : 'HQ' },
          { id: 'DEV' as HubTab, icon: '🔧', label: 'Auto' },
          { id: 'FINANCE' as HubTab, icon: '💰', label: 'Finanzen' },
          { id: 'DRIVERS' as HubTab, icon: '🧑‍✈️', label: 'Fahrer' },
          { id: 'STANDINGS' as HubTab, icon: '🏆', label: 'WM' },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            className={`bottom-nav-btn ${tab === item.id ? 'active' : ''}`}
            onClick={() => setTab(item.id)}
          >
            <span style={{ fontSize: '1.05rem', lineHeight: 1 }}>{item.icon}</span>
            <span>{item.label}</span>
          </button>
        ))}
      </nav>
    </>
  );
};
