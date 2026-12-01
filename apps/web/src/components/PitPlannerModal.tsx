import React from 'react';
import {
  getDriverById,
  getTeamById,
  TIRE_SPECS,
  type CarState,
  type PitRejoinPrediction,
  type TireCompound,
} from '@owm/sim-core';
import { ComicPortrait } from './ComicPortrait';

interface PitPlannerModalProps {
  car: CarState;
  tireLossSeconds: number;
  trackWetness: number;
  needsSecondDryCompound: boolean;
  selectedCompound: TireCompound;
  onSelectCompound: (compound: TireCompound) => void;
  prediction: PitRejoinPrediction;
  onConfirmPit: () => void;
  onCancelPit: () => void;
  onClose: () => void;
}

const COMPOUNDS: TireCompound[] = ['SOFT', 'MEDIUM', 'HARD', 'INTER', 'WET'];

export const PitPlannerModal: React.FC<PitPlannerModalProps> = ({
  car,
  tireLossSeconds,
  trackWetness,
  needsSecondDryCompound,
  selectedCompound,
  onSelectCompound,
  prediction,
  onConfirmPit,
  onCancelPit,
  onClose,
}) => {
  const driver = getDriverById(car.driverId);
  const team = getTeamById(car.teamId);

  const recommendedHint =
    trackWetness >= 65
      ? 'Empfohlen: 🔵 Full Wet (sehr nass)'
      : trackWetness >= 20
        ? 'Empfohlen: 🟢 Inter (feuchte Strecke)'
        : 'Empfohlen: Slicks (trocken)';

  const sameDryWarning =
    needsSecondDryCompound &&
    !TIRE_SPECS[selectedCompound].isWet &&
    car.compoundsUsed.includes(selectedCompound);

  const undercutBg =
    prediction.undercutLevel === 'STRONG'
      ? '#DCFCE7'
      : prediction.undercutLevel === 'POSSIBLE'
        ? '#FEF3C7'
        : '#F1F5F9';

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <ComicPortrait driver={driver} team={team} size={46} />
            <div>
              <div style={{ fontWeight: 900, fontSize: '1rem' }}>
                Boxenstopp-Planer · {driver.code}
              </div>
              <div style={{ fontSize: '0.73rem', fontWeight: 700, color: 'var(--text-muted)' }}>
                P{car.position} · {TIRE_SPECS[car.compound].label} {Math.round(car.tireLife)}% ({Math.round(car.tireTempC)}°C) ·{' '}
                <strong style={{ color: tireLossSeconds >= 1.5 ? '#DC2626' : '#14161F' }}>
                  +{tireLossSeconds.toFixed(1)}s/Rd.
                </strong>
              </div>
            </div>
          </div>
          <button type="button" className="comic-btn comic-btn-secondary" onClick={onClose} aria-label="Schließen">
            ✕
          </button>
        </div>

        {/* Next Tire Compound Picker (all 5 compounds!) */}
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
            <span className="section-label" style={{ margin: 0 }}>Reifenmischung wählen</span>
            <span style={{ fontSize: '0.67rem', fontWeight: 800, color: '#2563EB' }}>
              {recommendedHint}
            </span>
          </div>
          <div className="compound-grid-5">
            {COMPOUNDS.map((comp) => {
              const spec = TIRE_SPECS[comp];
              const isSelected = selectedCompound === comp;
              return (
                <button
                  key={comp}
                  type="button"
                  className="comic-card-sm"
                  onClick={() => onSelectCompound(comp)}
                  style={{
                    padding: '8px 3px',
                    textAlign: 'center',
                    background: isSelected ? spec.color : '#FFFFFF',
                    color: isSelected ? spec.textColor : '#14161F',
                    borderWidth: isSelected ? 3 : 2,
                    transform: isSelected ? 'translate(-1px, -1px)' : 'none',
                  }}
                >
                  <div style={{ fontWeight: 900, fontSize: '0.88rem' }}>{spec.shortLabel}</div>
                  <div style={{ fontSize: '0.6rem', fontWeight: 800, opacity: 0.85, marginTop: 1 }}>
                    {spec.label}
                  </div>
                </button>
              );
            })}
          </div>
          {sameDryWarning && (
            <div
              style={{
                marginTop: 6,
                padding: '5px 8px',
                background: '#FEF3C7',
                border: '2px solid #14161F',
                borderRadius: 7,
                fontSize: '0.7rem',
                fontWeight: 800,
              }}
            >
              ⚖️ Hinweis: {TIRE_SPECS[selectedCompound].label} wurde schon genutzt – für die 2-Mischungen-Regel im Trockenen brauchst du noch eine andere Mischung!
            </div>
          )}
        </div>

        {/* Live Rejoin & Undercut Forecast */}
        <div className="forecast-box">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
            <span style={{ fontWeight: 900, fontSize: '0.84rem' }}>🎯 Live-Rejoin-Vorhersage</span>
            <span
              className="comic-badge"
              style={{
                background: prediction.inTraffic ? '#FFEDD5' : '#DCFCE7',
                color: '#14161F',
              }}
            >
              {prediction.trafficLabel}
            </span>
          </div>

          <div className="forecast-grid">
            <div className="forecast-metric">
              <div className="forecast-metric-val mono">P{prediction.currentPosition}</div>
              <div className="forecast-metric-lbl">Aktuell</div>
            </div>
            <div className="forecast-metric" style={{ background: prediction.inTraffic ? '#FFEDD5' : '#DCFCE7' }}>
              <div className="forecast-metric-val mono">
                {prediction.bestProjectedPosition === prediction.worstProjectedPosition
                  ? `P${prediction.projectedPosition}`
                  : `P${prediction.bestProjectedPosition}–${prediction.worstProjectedPosition}`}
              </div>
              <div className="forecast-metric-lbl">
                Rejoin-Rahmen (Ø P{prediction.projectedPosition})
              </div>
            </div>
            <div
              className="forecast-metric"
              style={{ background: prediction.isCheapPitWindow ? '#FEF08A' : 'var(--paper)' }}
            >
              <div className="forecast-metric-val mono" style={{ fontSize: '0.84rem' }}>
                -{prediction.minPitLossSeconds}–{prediction.maxPitLossSeconds}s
              </div>
              <div className="forecast-metric-lbl">
                {prediction.isCheapPitWindow ? 'SC-Rabatt!' : `Ø -${prediction.totalPitLossSeconds}s`}
              </div>
            </div>
          </div>

          <div
            style={{
              fontSize: '0.67rem',
              fontWeight: 700,
              color: 'var(--text-muted)',
              lineHeight: 1.3,
            }}
          >
            ⏱️ Rahmen inkl. normaler Stopp-Streuung – bei einem seltenen Boxenpatzer (+2–5s) kann der Rejoin dahinter liegen.
          </div>

          <div
            style={{
              padding: '8px 10px',
              background: undercutBg,
              border: '2px solid #14161F',
              borderRadius: '8px',
              fontSize: '0.78rem',
              fontWeight: 800,
            }}
          >
            {prediction.undercutLevel === 'STRONG' && '🔥 '}
            {prediction.undercutLevel === 'POSSIBLE' && '⚡ '}
            {prediction.undercutSummary}
          </div>

          {prediction.doubleStackWarning && (
            <div
              style={{
                padding: '7px 10px',
                background: '#FEE2E2',
                border: '2px solid #14161F',
                borderRadius: '8px',
                fontSize: '0.75rem',
                fontWeight: 800,
                color: '#991B1B',
              }}
            >
              ⚠️ Double-Stack-Warnung! Teamkollege stoppt gleichzeitig (+{prediction.doubleStackExtraLoss}s Wartezeit in der Box).
            </div>
          )}
        </div>

        <div style={{ display: 'flex', gap: 8 }}>
          {car.pitRequested ? (
            <button
              type="button"
              className="comic-btn comic-btn-secondary comic-btn-lg"
              style={{ background: '#FEE2E2' }}
              onClick={onCancelPit}
            >
              ✖ Stopp abbrechen
            </button>
          ) : (
            <button
              type="button"
              className="comic-btn comic-btn-primary comic-btn-lg"
              onClick={onConfirmPit}
            >
              🔧 Boxenstopp ({TIRE_SPECS[selectedCompound].label}) anfordern!
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
