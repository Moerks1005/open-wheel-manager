import { DRIVERS, getDriverById, getTeamById, getTrackById, TIRE_SPECS } from './data.js';
import type {
  CarSetup,
  QualifyingEntry,
  QualifyingState,
  SetupFeedback,
  TireCompound,
  WeatherCondition,
} from './types.js';

function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function getHint(value: number, ideal: number, lowText: string, highText: string): string {
  const diff = value - ideal;
  if (Math.abs(diff) <= 6) return '😍 Perfekt!';
  if (Math.abs(diff) <= 14) return diff < 0 ? `👍 Fast (${lowText})` : `👍 Fast (${highText})`;
  return diff < 0 ? `😬 ${lowText}` : `😬 ${highText}`;
}

/**
 * Evaluates a driver's practice setup against the track's ideal setup (slightly personalized per driver).
 */
export function evaluateDriverSetup(
  trackId: string,
  driverId: string,
  setup: CarSetup
): SetupFeedback {
  const track = getTrackById(trackId);
  const driver = getDriverById(driverId);

  // Subtle driver preference offset (-5..+5) based on driver number so teammates feel unique
  const driverOffset = ((driver.number % 7) - 3) * 1.5;
  const idealWings = Math.max(10, Math.min(90, track.idealSetup.wings + driverOffset));
  const idealSusp = Math.max(10, Math.min(90, track.idealSetup.suspension - driverOffset * 0.7));
  const idealGear = Math.max(10, Math.min(90, track.idealSetup.gearing + driverOffset * 0.5));

  const errWings = Math.abs(setup.wings - idealWings);
  const errSusp = Math.abs(setup.suspension - idealSusp);
  const errGear = Math.abs(setup.gearing - idealGear);

  const avgErr = (errWings + errSusp + errGear) / 3;
  const matchScore = Math.max(0, Math.min(100, Math.round(100 - avgErr * 1.85)));

  // 100% setup = -0.65s/lap bonus, 50% = 0.0s, 0% = +0.55s penalty
  const lapBonusSeconds = Number(((55 - matchScore) * 0.014).toFixed(2));

  return {
    wingsHint: getHint(setup.wings, idealWings, 'Mehr Abtrieb', 'Weniger Abtrieb'),
    suspensionHint: getHint(setup.suspension, idealSusp, 'Härter stellen', 'Weicher stellen'),
    gearingHint: getHint(setup.gearing, idealGear, 'Längere Gänge', 'Kürzere Gänge'),
    matchScore,
    lapBonusSeconds,
  };
}

export function createQualifyingState(
  trackId: string,
  seed = Date.now(),
  driverTeamOverrides?: Record<string, string>
): QualifyingState {
  const track = getTrackById(trackId);
  const rng = createRng(seed);
  const r = rng();
  const weather: WeatherCondition =
    r < track.rainChance * 0.28 ? 'RAIN' : r < track.rainChance * 0.52 ? 'LIGHT_RAIN' : 'DRY';

  const roster = driverTeamOverrides
    ? Object.entries(driverTeamOverrides).map(([driverId, teamId]) => ({ driverId, teamId }))
    : DRIVERS.map((d) => ({ driverId: d.id, teamId: d.teamId }));

  const entries: QualifyingEntry[] = roster.map((item, idx) => ({
    driverId: item.driverId,
    teamId: item.teamId,
    bestTime: null,
    compound: weather === 'DRY' ? 'SOFT' : 'INTER',
    eliminatedIn: null,
    gridPosition: idx + 1,
  }));

  return {
    trackId,
    weather,
    round: 'Q1',
    entries,
  };
}

/**
 * Simulates one Qualifying round (Q1 -> Q2 -> Q3 -> DONE) with setup bonuses and tire choice.
 */
export function runQualifyingRound(
  state: QualifyingState,
  playerTeamId: string,
  playerCompounds: Record<string, TireCompound>,
  setupBonuses: Record<string, number>,
  seed = Date.now(),
  teamOverrides?: Record<string, { carPerformance: number }>
): QualifyingState {
  if (state.round === 'DONE') return state;

  const track = getTrackById(state.trackId);
  const rng = createRng(seed + (state.round === 'Q1' ? 11 : state.round === 'Q2' ? 22 : 33));
  const currentRound = state.round;

  const updatedEntries = state.entries.map((entry) => {
    // Already eliminated drivers keep their previous result
    if (entry.eliminatedIn !== null) return { ...entry };

    const driver = getDriverById(entry.driverId);
    const team = getTeamById(entry.teamId);
    const teamPerf = teamOverrides?.[entry.teamId]?.carPerformance ?? team.carPerformance;
    const isPlayer = entry.teamId === playerTeamId;
    const compound: TireCompound = isPlayer
      ? (playerCompounds[entry.driverId] ?? (state.weather === 'DRY' ? 'SOFT' : 'INTER'))
      : state.weather === 'DRY'
        ? 'SOFT'
        : 'INTER';

    const carDelta = (85 - teamPerf) * 0.088;
    const driverDelta = (85 - driver.pace) * 0.048;
    const setupBonus = isPlayer ? (setupBonuses[entry.driverId] ?? 0) : -0.25 + (rng() - 0.5) * 0.3;

    // Weather & compound effect in qualifying
    let tireAndWeatherDelta = TIRE_SPECS[compound].paceDeltaSeconds;
    if (state.weather === 'DRY' && TIRE_SPECS[compound].isWet) {
      tireAndWeatherDelta += 5.5;
    } else if (state.weather !== 'DRY' && !TIRE_SPECS[compound].isWet) {
      tireAndWeatherDelta += state.weather === 'RAIN' ? 7.2 : 3.4;
    } else if (state.weather !== 'DRY') {
      tireAndWeatherDelta += state.weather === 'RAIN' ? 4.2 : 2.1;
    }

    // Track evolution (Q3 is slightly faster than Q1)
    const evoBonus = currentRound === 'Q3' ? -0.45 : currentRound === 'Q2' ? -0.22 : 0;
    const noise = (rng() - 0.5) * ((105 - driver.consistency) * 0.032);

    const lapTime = Number(
      (track.baseLapTimeSeconds - 2.2 + carDelta + driverDelta + setupBonus + tireAndWeatherDelta + evoBonus + noise).toFixed(3)
    );

    return {
      ...entry,
      compound,
      bestTime: lapTime,
    };
  });

  // Sort active drivers by lap time, keep eliminated drivers in their locked bottom slots
  const active = updatedEntries
    .filter((e) => e.eliminatedIn === null)
    .sort((a, b) => (a.bestTime ?? 999) - (b.bestTime ?? 999));
  const eliminatedQ2 = updatedEntries
    .filter((e) => e.eliminatedIn === 'Q2')
    .sort((a, b) => a.gridPosition - b.gridPosition);
  const eliminatedQ1 = updatedEntries
    .filter((e) => e.eliminatedIn === 'Q1')
    .sort((a, b) => a.gridPosition - b.gridPosition);

  if (currentRound === 'Q1') {
    for (let i = 15; i < active.length; i++) {
      active[i].eliminatedIn = 'Q1';
    }
  } else if (currentRound === 'Q2') {
    for (let i = 10; i < active.length; i++) {
      active[i].eliminatedIn = 'Q2';
    }
  }

  const combined = [...active, ...eliminatedQ2, ...eliminatedQ1].map((e, idx) => ({
    ...e,
    gridPosition: idx + 1,
  }));

  const nextRound = currentRound === 'Q1' ? 'Q2' : currentRound === 'Q2' ? 'Q3' : 'DONE';

  return {
    ...state,
    round: nextRound,
    entries: combined,
  };
}
