import {
  DRIVERS,
  getDriverById,
  getTeamById,
  getTrackById,
  TIRE_SPECS,
} from './data.js';
import { sampleTrackPoint } from './track.js';
import type {
  AiStrategyArchetype,
  CarState,
  ErsMode,
  PaceMode,
  PitRejoinPrediction,
  RaceConfig,
  RaceEvent,
  RaceState,
  SafetyCarStatus,
  TireCompound,
  TirePerformanceInfo,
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

const PACE_MODIFIERS: Record<PaceMode, { lapDelta: number; wearMult: number; targetTempC: number }> = {
  CONSERVE: { lapDelta: 0.72, wearMult: 0.72, targetTempC: 84 },
  NORMAL: { lapDelta: 0.0, wearMult: 1.0, targetTempC: 94 },
  PUSH: { lapDelta: -0.52, wearMult: 1.32, targetTempC: 104 },
  ATTACK: { lapDelta: -0.92, wearMult: 1.68, targetTempC: 115 },
};

const ERS_MODIFIERS: Record<ErsMode, { lapDelta: number; batteryPerSec: number }> = {
  HARVEST: { lapDelta: 0.45, batteryPerSec: 1.45 },
  BALANCED: { lapDelta: 0.0, batteryPerSec: 0.15 },
  OVERTAKE: { lapDelta: -0.75, batteryPerSec: -2.4 },
};

export const WEATHER_LABELS: Record<WeatherCondition, { label: string; icon: string }> = {
  DRY: { label: 'Trocken', icon: '☀️' },
  LIGHT_RAIN: { label: 'Leichter Regen', icon: '🌦️' },
  RAIN: { label: 'Regen', icon: '🌧️' },
  HEAVY_RAIN: { label: 'Starkregen', icon: '⛈️' },
};

function computeTireWearPenalty(compound: TireCompound, tireLife: number): number {
  const tireSpec = TIRE_SPECS[compound];
  const usedFraction = (100 - tireLife) / 100;
  let wearPenalty = usedFraction * 1.45;
  if (tireLife < tireSpec.cliffThreshold) {
    const cliffDepth = (tireSpec.cliffThreshold - tireLife) / tireSpec.cliffThreshold;
    wearPenalty += cliffDepth * cliffDepth * 4.8;
  }
  return wearPenalty;
}

/**
 * Extra seconds/lap lost when tires overheat (>108°C blistering) or are too cold (<78°C).
 */
export function computeTireTempPenalty(tireTempC: number): number {
  if (tireTempC > 108) {
    const excess = tireTempC - 108;
    return excess * 0.075 + (excess * excess) * 0.0045;
  }
  if (tireTempC < 78) {
    return (78 - tireTempC) * 0.04;
  }
  return 0;
}

/**
 * F1 Dry-Race Rule: Drivers must use at least 2 different dry compounds unless wet conditions occurred.
 */
export function hasSatisfiedCompoundRule(car: CarState, state: RaceState): boolean {
  if (state.hadWetConditions) return true;
  const distinctDry = new Set(car.compoundsUsed.filter((c) => !TIRE_SPECS[c].isWet));
  return distinctDry.size >= 2;
}

/**
 * Extra seconds/lap lost when running the wrong tire for current track wetness (0..100).
 */
export function computeWeatherTirePenalty(compound: TireCompound, trackWetness: number): number {
  if (!TIRE_SPECS[compound].isWet) {
    if (trackWetness <= 18) return 0;
    const excess = (trackWetness - 18) / 82;
    return excess * excess * 11.5 + excess * 2.5;
  }
  if (compound === 'INTER') {
    if (trackWetness < 16) return ((16 - trackWetness) / 16) * 3.8;
    if (trackWetness > 72) return ((trackWetness - 72) / 28) * 3.6;
    return 0;
  }
  if (trackWetness < 58) {
    return ((58 - trackWetness) / 58) * 6.5;
  }
  return 0;
}

function computeEffectiveLapTime(
  car: CarState,
  baseLapTime: number,
  totalLaps: number,
  trackWetness: number
): number {
  const driver = getDriverById(car.driverId);
  const team = getTeamById(car.teamId);
  const tireSpec = TIRE_SPECS[car.compound];

  const carDelta = (85 - team.carPerformance) * 0.09;
  const driverDelta = (85 - driver.pace) * 0.045;
  const wearPenalty = computeTireWearPenalty(car.compound, car.tireLife);
  const overheatPenalty = computeTireTempPenalty(car.tireTempC);
  const weatherMismatch = computeWeatherTirePenalty(car.compound, trackWetness);

  const trackWetSlowdown = (trackWetness / 100) * 4.2;

  const lapsRemaining = Math.max(0, totalLaps - car.lap);
  const fuelPenalty = (lapsRemaining / Math.max(1, totalLaps)) * 1.1;

  const paceMod = PACE_MODIFIERS[car.paceMode].lapDelta;
  const ersMod = car.ersBattery > 2 || car.ersMode !== 'OVERTAKE' ? ERS_MODIFIERS[car.ersMode].lapDelta : 0;

  return Math.max(
    baseLapTime * 0.85,
    baseLapTime +
      carDelta +
      driverDelta +
      car.setupBonusSeconds +
      tireSpec.paceDeltaSeconds +
      wearPenalty +
      overheatPenalty +
      weatherMismatch +
      trackWetSlowdown +
      fuelPenalty +
      paceMod +
      ersMod
  );
}

export function getTirePerformanceInfo(car: CarState, state: RaceState): TirePerformanceInfo {
  const track = getTrackById(state.trackId);
  const tireSpec = TIRE_SPECS[car.compound];
  const wearLossSeconds = computeTireWearPenalty(car.compound, car.tireLife);
  const overheatLossSeconds = computeTireTempPenalty(car.tireTempC);
  const weatherMismatchSeconds = computeWeatherTirePenalty(car.compound, state.weather.trackWetness);
  const compoundDeltaVsSoft = tireSpec.paceDeltaSeconds - TIRE_SPECS.SOFT.paceDeltaSeconds;
  const totalLossVsFreshSoft =
    wearLossSeconds + overheatLossSeconds + weatherMismatchSeconds + compoundDeltaVsSoft;
  const estimatedLapTime = computeEffectiveLapTime(
    car,
    track.baseLapTimeSeconds,
    state.totalLaps,
    state.weather.trackWetness
  );

  return {
    wearLossSeconds,
    overheatLossSeconds,
    weatherMismatchSeconds,
    compoundDeltaVsSoft,
    totalLossVsFreshSoft,
    isInCliff: car.tireLife < tireSpec.cliffThreshold,
    isOverheating: car.tireTempC > 108,
    isWrongTireForWeather: weatherMismatchSeconds >= 2.2,
    estimatedLapTime,
  };
}

export class RaceSimulation {
  private state: RaceState;
  private rng: () => number;
  private eventCounter = 0;
  private displayOrder: string[] = [];
  private overtakeHoldTimers = new Map<string, number>();
  private teamOverrides: Record<
    string,
    { carPerformance: number; tireWearRating: number; pitStopBaseSeconds: number }
  >;
  private aiControlPlayerTeam: boolean;

  // Weather & Safety Car schedule
  private weatherSchedule: Array<{ triggerLap: number; condition: WeatherCondition; confidence: number }> = [];
  private nextWeatherIdx = 0;
  private lastScCheckLap = 1;
  private scCooldownLaps = 0;

  constructor(config: RaceConfig) {
    this.rng = createRng(config.seed ?? 202601);
    this.teamOverrides = config.teamOverrides ?? {};
    this.aiControlPlayerTeam = Boolean(config.aiControlPlayerTeam);
    const track = getTrackById(config.trackId);

    const initialWeather: WeatherCondition = config.initialWeather ?? 'DRY';
    const initialWetness =
      initialWeather === 'HEAVY_RAIN' ? 84 : initialWeather === 'RAIN' ? 58 : initialWeather === 'LIGHT_RAIN' ? 28 : 0;

    this.buildWeatherSchedule(config.totalLaps, track.rainChance, initialWeather);

    // Resolve active 20 drivers (supporting career transfers via driverTeamOverrides)
    const activeRoster = config.driverTeamOverrides
      ? Object.entries(config.driverTeamOverrides).map(([driverId, teamId]) => ({
          driver: getDriverById(driverId),
          teamId,
        }))
      : DRIVERS.map((d) => ({ driver: d, teamId: d.teamId }));

    const rosterMap = new Map(activeRoster.map((r) => [r.driver.id, r]));

    let orderedEntries = [...activeRoster];
    if (config.gridOrder && config.gridOrder.length === activeRoster.length) {
      orderedEntries = config.gridOrder
        .map((id) => rosterMap.get(id))
        .filter((x): x is { driver: ReturnType<typeof getDriverById>; teamId: string } => Boolean(x));
    } else {
      orderedEntries = activeRoster
        .map((entry) => {
          const perf = this.getTeamStats(entry.teamId).carPerformance;
          const score = perf * 0.68 + entry.driver.pace * 0.32 + (this.rng() - 0.5) * 4.2;
          return { ...entry, score };
        })
        .sort((a, b) => b.score - a.score);
    }

    const cars: CarState[] = orderedEntries.map(({ driver, teamId }, idx) => {
      const isPlayer = teamId === config.playerTeamId;
      let startCompound: TireCompound;

      if (isPlayer && !this.aiControlPlayerTeam && config.startingCompounds[driver.id]) {
        startCompound = config.startingCompounds[driver.id];
      } else if (initialWetness >= 60) {
        startCompound = 'WET';
      } else if (initialWetness >= 20) {
        startCompound = 'INTER';
      } else {
        const r = this.rng();
        startCompound = idx < 6 ? (r < 0.55 ? 'MEDIUM' : 'SOFT') : r < 0.35 ? 'SOFT' : r < 0.8 ? 'MEDIUM' : 'HARD';
      }

      const gridOffset = idx * 0.0042;
      const startProgress = ((1 - 0.01 - gridOffset) % 1 + 1) % 1;

      const archetypes: AiStrategyArchetype[] = [
        'AGGRESSIVE_TWO_STOP',
        'UNDERCUT_HUNTER',
        'BALANCED',
        'ONE_STOP_SAVER',
      ];
      const aiArchetype = archetypes[Math.floor(this.rng() * archetypes.length)];

      return {
        driverId: driver.id,
        teamId,
        position: idx + 1,
        gridPosition: idx + 1,
        lap: 1,
        lapProgress: startProgress,
        totalDistance: -0.01 - gridOffset,
        lateralOffset: idx % 2 === 0 ? -0.35 : 0.35,
        speedKmh: 0,
        compound: startCompound,
        tireLife: 100,
        tireTempC: 91,
        tireAgeLaps: 0,
        compoundsUsed: [startCompound],
        stints: [{ compound: startCompound, startLap: 1, endLap: 1, laps: 0 }],
        compoundRulePenaltyApplied: false,
        aiArchetype,
        ersBattery: 92,
        paceMode: 'NORMAL',
        ersMode: 'BALANCED',
        setupBonusSeconds: config.setupBonuses?.[driver.id] ?? 0,
        pitRequested: false,
        nextPitCompound: startCompound === 'SOFT' ? 'MEDIUM' : startCompound === 'INTER' ? 'INTER' : 'HARD',
        pitPhase: 'NONE',
        pitBoxTimer: 0,
        currentPitDurationSeconds: 0,
        currentPitMistake: false,
        currentPitLaneJitterSeconds: 0,
        pitStopsCompleted: 0,
        currentLapTime: 0,
        lastLapTime: null,
        bestLapTime: null,
        gapToLeader: idx * 0.25,
        intervalToAhead: idx === 0 ? 0 : 0.25,
        finished: false,
        finishTime: null,
        lastCliffWarned: false,
        lastWrongTireWarned: false,
        lastOverheatWarned: false,
      };
    });

    this.displayOrder = cars.map((c) => c.driverId);

    this.state = {
      status: 'READY',
      raceTime: 0,
      totalLaps: config.totalLaps,
      currentLeaderLap: 1,
      playerTeamId: config.playerTeamId,
      trackId: track.id,
      hadWetConditions: initialWeather !== 'DRY',
      weather: {
        current: initialWeather,
        trackWetness: initialWetness,
        forecast: this.computeForecast(1),
      },
      safetyCar: {
        status: 'NONE',
        lapsRemaining: 0,
        reason: '',
        scProgress: 0,
      },
      cars,
      events: [
        {
          id: this.nextEventId(),
          raceTime: 0,
          lap: 1,
          type: 'START',
          message: `${track.flag} Startaufstellung in ${track.name} (${WEATHER_LABELS[initialWeather].icon} ${WEATHER_LABELS[initialWeather].label}).`,
        },
      ],
      fastestLapDriverId: null,
      fastestLapTime: null,
    };
  }

  private buildWeatherSchedule(totalLaps: number, rainChance: number, initial: WeatherCondition): void {
    this.weatherSchedule = [];
    if (totalLaps < 8) return;

    if (initial === 'DRY') {
      if (this.rng() < rainChance) {
        const startLap = Math.max(3, Math.floor(totalLaps * (0.28 + this.rng() * 0.34)));
        const heavy = this.rng() < 0.35;
        this.weatherSchedule.push({
          triggerLap: startLap,
          condition: heavy ? 'RAIN' : 'LIGHT_RAIN',
          confidence: 70 + Math.floor(this.rng() * 21),
        });
        if (heavy && startLap + 3 < totalLaps - 2) {
          this.weatherSchedule.push({
            triggerLap: startLap + 3,
            condition: 'HEAVY_RAIN',
            confidence: 65 + Math.floor(this.rng() * 25),
          });
        }
        const clearLap = startLap + 5 + Math.floor(this.rng() * 4);
        if (clearLap < totalLaps - 1) {
          this.weatherSchedule.push({
            triggerLap: clearLap,
            condition: 'DRY',
            confidence: 75 + Math.floor(this.rng() * 18),
          });
        }
      }
    } else {
      // Started wet -> chance to dry out mid-race!
      const dryLap = Math.max(4, Math.floor(totalLaps * (0.35 + this.rng() * 0.3)));
      this.weatherSchedule.push({
        triggerLap: dryLap,
        condition: 'DRY',
        confidence: 72 + Math.floor(this.rng() * 20),
      });
    }
  }

  private computeForecast(currentLap: number) {
    const next = this.weatherSchedule[this.nextWeatherIdx];
    if (!next) return null;
    const inLaps = Math.max(1, next.triggerLap - currentLap);
    if (inLaps > 6) return null;
    return {
      condition: next.condition,
      inLaps,
      confidence: next.confidence,
    };
  }

  private nextEventId(): string {
    this.eventCounter += 1;
    return `ev-${this.eventCounter}`;
  }

  private pushEvent(event: Omit<RaceEvent, 'id'>): void {
    this.state.events.unshift({
      id: this.nextEventId(),
      ...event,
    });
    if (this.state.events.length > 70) {
      this.state.events.length = 70;
    }
  }

  public getState(): RaceState {
    return this.state;
  }

  public startRace(): void {
    if (this.state.status === 'READY') {
      this.state.status = 'RACING';
      this.pushEvent({
        raceTime: 0,
        lap: 1,
        type: 'START',
        message: '🏁 LICHTER AUS! Der Grand Prix läuft!',
      });
    }
  }

  public setDriverPace(driverId: string, paceMode: PaceMode): void {
    const car = this.state.cars.find((c) => c.driverId === driverId);
    if (car && !car.finished) car.paceMode = paceMode;
  }

  public setDriverErs(driverId: string, ersMode: ErsMode): void {
    const car = this.state.cars.find((c) => c.driverId === driverId);
    if (car && !car.finished) car.ersMode = ersMode;
  }

  public requestPitStop(driverId: string, nextCompound: TireCompound): void {
    const car = this.state.cars.find((c) => c.driverId === driverId);
    if (car && !car.finished && car.pitPhase === 'NONE') {
      car.pitRequested = true;
      car.nextPitCompound = nextCompound;
      const driver = getDriverById(driverId);
      this.pushEvent({
        raceTime: this.state.raceTime,
        lap: car.lap,
        type: 'PIT_IN',
        driverId,
        teamId: car.teamId,
        message: `🔧 Boxenstopp für ${driver.code} angefordert → ${TIRE_SPECS[nextCompound].label}!`,
      });
    }
  }

  public cancelPitStop(driverId: string): void {
    const car = this.state.cars.find((c) => c.driverId === driverId);
    if (car && car.pitPhase === 'NONE' && car.pitRequested) {
      car.pitRequested = false;
    }
  }

  public step(dtSeconds: number): RaceState {
    if (this.state.status !== 'RACING') return this.state;

    const maxSubStep = 0.2;
    let remaining = dtSeconds;
    while (remaining > 0.0001) {
      const dt = Math.min(remaining, maxSubStep);
      this.stepInternal(dt);
      remaining -= dt;
    }
    return this.state;
  }

  private stepWeather(dt: number): void {
    const next = this.weatherSchedule[this.nextWeatherIdx];
    if (next && this.state.currentLeaderLap >= next.triggerLap) {
      this.state.weather.current = next.condition;
      if (next.condition !== 'DRY') {
        this.state.hadWetConditions = true;
      }
      this.nextWeatherIdx += 1;
      const info = WEATHER_LABELS[next.condition];
      this.pushEvent({
        raceTime: this.state.raceTime,
        lap: this.state.currentLeaderLap,
        type: 'WEATHER',
        message: `${info.icon} Wetterwechsel! Jetzt: ${info.label} auf der Strecke!`,
      });
    }

    // Smoothly evolve track wetness
    const targetWetness =
      this.state.weather.current === 'HEAVY_RAIN'
        ? 92
        : this.state.weather.current === 'RAIN'
          ? 64
          : this.state.weather.current === 'LIGHT_RAIN'
            ? 34
            : 0;
    const rate = targetWetness > this.state.weather.trackWetness ? 0.55 : 0.32;
    const diff = targetWetness - this.state.weather.trackWetness;
    if (Math.abs(diff) > 0.05) {
      this.state.weather.trackWetness = Math.max(
        0,
        Math.min(100, this.state.weather.trackWetness + Math.sign(diff) * Math.min(Math.abs(diff), rate * dt))
      );
    }

    this.state.weather.forecast = this.computeForecast(this.state.currentLeaderLap);
  }

  private checkSafetyCarOnNewLap(leaderLap: number, track: ReturnType<typeof getTrackById>): void {
    if (leaderLap <= this.lastScCheckLap) return;
    this.lastScCheckLap = leaderLap;

    // Count down active SC / VSC
    if (this.state.safetyCar.status !== 'NONE') {
      this.state.safetyCar.lapsRemaining -= 1;
      if (this.state.safetyCar.lapsRemaining <= 0) {
        const was = this.state.safetyCar.status === 'SC' ? 'Safety Car' : 'Virtual Safety Car';
        this.state.safetyCar = { status: 'NONE', lapsRemaining: 0, reason: '', scProgress: 0 };
        this.scCooldownLaps = 5;
        this.pushEvent({
          raceTime: this.state.raceTime,
          lap: leaderLap,
          type: 'SAFETY_CAR',
          message: `🟢 ${was} kommt rein – RENNEN WIEDER FREIGEGEBEN!`,
        });
      }
      return;
    }

    if (this.scCooldownLaps > 0) {
      this.scCooldownLaps -= 1;
      return;
    }

    // No new SC on lap 1 or final 2 laps
    if (leaderLap < 3 || leaderLap > this.state.totalLaps - 2) return;

    const rainBoost = this.state.weather.trackWetness > 25 ? 1.55 : 1.0;
    const perLapChance = (track.safetyCarChance * 0.14 * rainBoost);
    if (this.rng() < perLapChance) {
      const isFullSc = this.rng() < 0.55;
      const reasons = [
        'Trümmerteile in Sektor 2',
        'Ausrutscher im Kiesbett',
        'Kollision im Mittelfeld',
        'Stehendes Fahrzeug am Streckenrand',
      ];
      const reason = reasons[Math.floor(this.rng() * reasons.length)];
      const leader = this.state.cars.find((c) => c.position === 1);
      this.state.safetyCar = {
        status: isFullSc ? 'SC' : 'VSC',
        lapsRemaining: isFullSc ? 3 : 2,
        reason,
        scProgress: leader ? (leader.lapProgress + 0.03) % 1 : 0,
      };
      this.pushEvent({
        raceTime: this.state.raceTime,
        lap: leaderLap,
        type: 'SAFETY_CAR',
        message: isFullSc
          ? `🚗 SAFETY CAR! ${reason} – Feld rückt zusammen! Günstiges Boxenfenster!`
          : `🟡 VIRTUAL SAFETY CAR! ${reason} – Tempo gedrosselt, günstiger Boxenstopp!`,
      });
    }
  }

  private getTeamStats(teamId: string) {
    const override = this.teamOverrides[teamId];
    if (override) return override;
    const base = getTeamById(teamId);
    return {
      carPerformance: base.carPerformance,
      tireWearRating: base.tireWearRating,
      pitStopBaseSeconds: base.pitStopBaseSeconds,
    };
  }

  private stepInternal(dt: number): void {
    const track = getTrackById(this.state.trackId);
    this.state.raceTime += dt;
    this.stepWeather(dt);

    const prevPos = new Map<string, number>();
    for (const car of this.state.cars) {
      prevPos.set(car.driverId, car.position);
    }

    const sorted = [...this.state.cars].sort((a, b) => b.totalDistance - a.totalDistance);
    const scStatus = this.state.safetyCar.status;
    const leaderDist = sorted[0]?.totalDistance ?? 0;

    if (scStatus === 'SC' && sorted[0]) {
      this.state.safetyCar.scProgress = (sorted[0].lapProgress + 0.025) % 1;
    }

    for (let rank = 0; rank < sorted.length; rank++) {
      const car = sorted[rank];
      if (car.finished) {
        car.speedKmh = 110;
        continue;
      }

      const driver = getDriverById(car.driverId);
      const teamStats = this.getTeamStats(car.teamId);
      const team = { ...getTeamById(car.teamId), ...teamStats };
      const tireSpec = TIRE_SPECS[car.compound];

      if (car.teamId !== this.state.playerTeamId || this.aiControlPlayerTeam) {
        this.runAiStrategy(car, sorted, rank, track.baseLapTimeSeconds);
      }

      const ersRate = ERS_MODIFIERS[car.ersMode].batteryPerSec;
      car.ersBattery = Math.max(0, Math.min(100, car.ersBattery + ersRate * dt));
      if (car.ersBattery <= 1 && car.ersMode === 'OVERTAKE') {
        car.ersMode = 'BALANCED';
      }

      car.currentLapTime += dt;

      if (car.pitPhase !== 'NONE') {
        this.stepPitCar(car, dt, track);
        continue;
      }

      // Update tire surface temperature (Softs heat up faster; SC/wetness cool tires)
      this.stepTireTemperature(car, dt, scStatus);

      let lapTime = computeEffectiveLapTime(
        car,
        track.baseLapTimeSeconds,
        this.state.totalLaps,
        this.state.weather.trackWetness
      );

      // Safety Car & VSC speed neutralization
      if (scStatus === 'VSC') {
        lapTime *= 1.38;
      } else if (scStatus === 'SC') {
        // Leader slows strongly, trailing cars catch up smoothly to form a tight queue
        const gapToLeaderLaps = leaderDist - car.totalDistance;
        if (rank === 0) {
          lapTime = track.baseLapTimeSeconds * 1.48;
        } else if (gapToLeaderLaps > rank * 0.008) {
          lapTime = track.baseLapTimeSeconds * 1.18;
        } else {
          lapTime = track.baseLapTimeSeconds * 1.48;
        }
      } else {
        lapTime += (this.rng() - 0.5) * ((100 - driver.consistency) * 0.012);
      }

      const carAhead = rank > 0 ? sorted[rank - 1] : null;
      const trackPt = sampleTrackPoint(track, car.lapProgress);

      // No overtaking under VSC / SC!
      if (scStatus !== 'NONE' && carAhead && carAhead.pitPhase === 'NONE' && !carAhead.finished) {
        const distGapLaps = carAhead.totalDistance - car.totalDistance;
        if (distGapLaps < 0.007) {
          lapTime = Math.max(lapTime, track.baseLapTimeSeconds * 1.5);
        }
        car.lateralOffset += (0 - car.lateralOffset) * Math.min(1, dt * 2);
      } else if (carAhead && carAhead.pitPhase === 'NONE' && !carAhead.finished) {
        const distGapLaps = carAhead.totalDistance - car.totalDistance;
        const timeGapSec = distGapLaps * track.baseLapTimeSeconds;

        if (timeGapSec > 0 && timeGapSec < 1.1) {
          if (trackPt.isDrsZone && this.state.weather.trackWetness < 25) {
            const overtakeSkill = (driver.overtaking - 80) * 0.025;
            lapTime -= 0.75 + Math.max(0, overtakeSkill);
            car.lateralOffset +=
              (carAhead.lateralOffset > 0 ? -0.55 - car.lateralOffset : 0.55 - car.lateralOffset) *
              Math.min(1, dt * 3);
          } else if (timeGapSec < 0.45) {
            const aheadLapTime = computeEffectiveLapTime(
              carAhead,
              track.baseLapTimeSeconds,
              this.state.totalLaps,
              this.state.weather.trackWetness
            );
            if (aheadLapTime - lapTime < 1.1) {
              lapTime = Math.max(lapTime, aheadLapTime + 0.15);
            }
          }
        } else {
          car.lateralOffset += (0 - car.lateralOffset) * Math.min(1, dt * 1.5);
        }
      } else {
        car.lateralOffset += (0 - car.lateralOffset) * Math.min(1, dt * 1.5);
      }

      const visualSpeedMod = 0.78 + trackPt.speedFactor * 0.28;
      const progressDelta = (dt / lapTime) * visualSpeedMod;
      const prevProgress = car.lapProgress;
      car.lapProgress += progressDelta;
      car.totalDistance += progressDelta;

      const scSpeedFactor = scStatus === 'SC' ? 0.62 : scStatus === 'VSC' ? 0.72 : 1.0;
      car.speedKmh = Math.round(
        (135 + trackPt.speedFactor * 195 + (car.ersMode === 'OVERTAKE' ? 14 : 0)) * scSpeedFactor
      );

      // Tire wear (with thermal blistering penalty if overheating > 108°C!)
      const teamWearFactor = 1.12 - (team.tireWearRating / 100) * 0.24;
      const driverWearFactor = 1.12 - (driver.tireManagement / 100) * 0.24;
      const paceWearMult = scStatus !== 'NONE' ? 0.45 : PACE_MODIFIERS[car.paceMode].wearMult;
      const dryWetOverheat = tireSpec.isWet && this.state.weather.trackWetness < 12 ? 1.85 : 1.0;
      const thermalWearMult =
        car.tireTempC > 108 ? 1 + Math.min(1.1, (car.tireTempC - 108) * 0.065) : 1.0;
      const wearDelta =
        tireSpec.baseWearPerLap *
        track.tireWearMultiplier *
        progressDelta *
        teamWearFactor *
        driverWearFactor *
        paceWearMult *
        dryWetOverheat *
        thermalWearMult;
      car.tireLife = Math.max(0, car.tireLife - wearDelta);

      // Player radio warnings: Tire cliff, overheating & wrong tire for weather
      if (car.teamId === this.state.playerTeamId) {
        if (!car.lastCliffWarned && car.tireLife <= tireSpec.cliffThreshold) {
          car.lastCliffWarned = true;
          this.pushEvent({
            raceTime: this.state.raceTime,
            lap: car.lap,
            type: 'TIRE_CLIFF',
            driverId: car.driverId,
            teamId: car.teamId,
            message: `⚠️ ${driver.code}: „Meine ${tireSpec.label}-Reifen bauen stark ab!“`,
          });
        }
        if (!car.lastOverheatWarned && car.tireTempC >= 112) {
          car.lastOverheatWarned = true;
          this.pushEvent({
            raceTime: this.state.raceTime,
            lap: car.lap,
            type: 'TIRE_CLIFF',
            driverId: car.driverId,
            teamId: car.teamId,
            message: `🔥 ${driver.code}: „Reifen überhitzen (${Math.round(car.tireTempC)} °C)! Kurz Tempo rausnehmen!“`,
          });
        } else if (car.tireTempC < 105) {
          car.lastOverheatWarned = false;
        }
        const weatherPen = computeWeatherTirePenalty(car.compound, this.state.weather.trackWetness);
        if (!car.lastWrongTireWarned && weatherPen >= 2.8) {
          car.lastWrongTireWarned = true;
          const suggestion =
            this.state.weather.trackWetness >= 65
              ? 'Full Wets'
              : this.state.weather.trackWetness >= 20
                ? 'Intermediates'
                : 'Slicks';
          this.pushEvent({
            raceTime: this.state.raceTime,
            lap: car.lap,
            type: 'WEATHER',
            driverId: car.driverId,
            teamId: car.teamId,
            message: `🌧️ ${driver.code}: „Falsche Reifen für diese Bedingungen! Wir brauchen ${suggestion}!“`,
          });
        } else if (weatherPen < 1.2) {
          car.lastWrongTireWarned = false;
        }
      }

      // Pitlane entry trigger
      if (
        car.pitRequested &&
        car.lap < this.state.totalLaps &&
        prevProgress < track.pitEntryProgress &&
        car.lapProgress >= track.pitEntryProgress
      ) {
        car.pitPhase = 'ENTERING';
        car.pitRequested = false;
        car.lateralOffset = -0.8;
        // Subtle per-stop pit lane transit variation (-0.4s to +0.5s)
        car.currentPitLaneJitterSeconds = (this.rng() - 0.45) * 0.9;
      }

      if (car.lapProgress >= 1.0) {
        car.lapProgress -= 1.0;
        if (car.totalDistance >= 0.5) {
          this.handleLapComplete(car, track);
        }
      }
    }

    this.updateStandings(prevPos, track.baseLapTimeSeconds, dt);

    if (this.state.cars.every((c) => c.finished)) {
      this.state.status = 'FINISHED';
    }
  }

  private stepTireTemperature(car: CarState, dt: number, scStatus: SafetyCarStatus): void {
    const compoundHeatBias =
      car.compound === 'SOFT' ? 4.0 : car.compound === 'MEDIUM' ? 1.0 : car.compound === 'HARD' ? -2.0 : -3.5;
    const wetCooling = (this.state.weather.trackWetness / 100) * 9.0;
    const dryWetOverheat = TIRE_SPECS[car.compound].isWet && this.state.weather.trackWetness < 12 ? 18 : 0;

    let targetTemp =
      scStatus !== 'NONE'
        ? 75
        : PACE_MODIFIERS[car.paceMode].targetTempC + compoundHeatBias - wetCooling + dryWetOverheat;

    // Slight heat boost when running in Overtake ERS
    if (car.ersMode === 'OVERTAKE' && scStatus === 'NONE') {
      targetTemp += 2.5;
    }

    // Realistic thermal inertia (~1.5-2.5 laps to overheat on ATTACK, ~0.5-1 lap to cool back down)
    const rate = targetTemp > car.tireTempC ? 0.018 : 0.022;
    car.tireTempC += (targetTemp - car.tireTempC) * Math.min(1, rate * dt);
  }

  private stepPitCar(car: CarState, dt: number, track: ReturnType<typeof getTrackById>): void {
    const team = getTeamById(car.teamId);
    const driver = getDriverById(car.driverId);

    const pitArcLaps = 1 - track.pitEntryProgress + track.pitExitProgress;
    const transitTime =
      pitArcLaps * track.baseLapTimeSeconds + track.pitLaneLossSeconds + car.currentPitLaneJitterSeconds;
    const pitProgressSpeed = pitArcLaps / Math.max(4, transitTime);

    if (car.pitPhase === 'ENTERING') {
      car.speedKmh = 80;
      const delta = pitProgressSpeed * dt;
      car.lapProgress += delta;
      car.totalDistance += delta;

      if (car.lapProgress >= 0.985) {
        car.pitPhase = 'IN_BOX';
        const teammateInBox = this.state.cars.some(
          (other) => other.teamId === car.teamId && other.driverId !== car.driverId && other.pitPhase === 'IN_BOX'
        );

        // Realistic pit stop distribution: normal variance + occasional minor/major crew mistakes
        const normalVar = (this.rng() - 0.35) * 1.1; // roughly -0.38s .. +0.72s
        const mistakeRoll = this.rng();
        let mistakePenalty = 0;
        let mistakeReason = '';
        if (mistakeRoll < 0.035) {
          // Rare major pit mistake (~3.5%)
          mistakePenalty = 2.8 + this.rng() * 2.0; // +2.8s .. +4.8s
          mistakeReason = this.rng() < 0.5 ? 'Radmutter klemmt!' : 'Wagenheber-Problem!';
        } else if (mistakeRoll < 0.13) {
          // Occasional minor fumble (~9.5%)
          mistakePenalty = 1.2 + this.rng() * 1.2; // +1.2s .. +2.4s
          mistakeReason = this.rng() < 0.5 ? 'Schlagschrauber hakt' : 'Verzögerung beim Reifenwechsel';
        }

        const doubleStackWait = teammateInBox ? 2.6 : 0;
        const stopDuration = Math.max(1.85, team.pitStopBaseSeconds + normalVar + mistakePenalty + doubleStackWait);
        car.pitBoxTimer = stopDuration;
        car.currentPitDurationSeconds = stopDuration;
        car.currentPitMistake = mistakePenalty > 0;

        if (mistakePenalty > 0 && (car.teamId === this.state.playerTeamId || car.position <= 6)) {
          this.pushEvent({
            raceTime: this.state.raceTime,
            lap: car.lap,
            type: 'PIT_IN',
            driverId: car.driverId,
            teamId: car.teamId,
            message: `⚠️ Boxenstopp-Patzer bei ${driver.code}! ${mistakeReason} (${stopDuration.toFixed(1)}s Standzeit!)`,
          });
        }
      }
    } else if (car.pitPhase === 'IN_BOX') {
      car.speedKmh = 0;
      car.pitBoxTimer -= dt;
      if (car.pitBoxTimer <= 0) {
        // Close out completed tire stint
        const currentStint = car.stints[car.stints.length - 1];
        if (currentStint) {
          currentStint.endLap = car.lap;
          currentStint.laps = Math.max(1, currentStint.endLap - currentStint.startLap + 1);
          currentStint.pitLap = car.lap;
          currentStint.pitStopDurationSeconds = Number(car.currentPitDurationSeconds.toFixed(1));
          currentStint.pitMistake = car.currentPitMistake;
        }

        car.compound = car.nextPitCompound;
        if (!car.compoundsUsed.includes(car.compound)) {
          car.compoundsUsed.push(car.compound);
        }
        if (TIRE_SPECS[car.compound].isWet) {
          this.state.hadWetConditions = true;
        }

        // Open new stint starting on the next lap (car crosses S/F while exiting pitlane)
        const nextStintStart = Math.min(this.state.totalLaps, car.lap + 1);
        car.stints.push({
          compound: car.compound,
          startLap: nextStintStart,
          endLap: nextStintStart,
          laps: 0,
        });

        car.tireLife = 100;
        car.tireTempC = 88; // Warm out of tire blankets
        car.tireAgeLaps = 0;
        car.lastCliffWarned = false;
        car.lastWrongTireWarned = false;
        car.lastOverheatWarned = false;
        car.pitStopsCompleted += 1;
        car.pitPhase = 'EXITING';
        if (car.teamId === this.state.playerTeamId || car.position <= 6) {
          const stopTag = `${car.currentPitDurationSeconds.toFixed(1)}s${car.currentPitMistake ? ' ⚠️' : ''}`;
          this.pushEvent({
            raceTime: this.state.raceTime,
            lap: car.lap,
            type: 'PIT_OUT',
            driverId: car.driverId,
            teamId: car.teamId,
            message: `🔧 ${driver.code} verlässt die Box (${stopTag}) auf ${TIRE_SPECS[car.compound].label}!`,
          });
        }
      }
    } else if (car.pitPhase === 'EXITING') {
      car.speedKmh = 80;
      const delta = pitProgressSpeed * dt;
      const prevProg = car.lapProgress;
      car.lapProgress += delta;
      car.totalDistance += delta;

      if (car.lapProgress >= 1.0) {
        car.lapProgress -= 1.0;
        this.handleLapComplete(car, track);
      }

      if (prevProg < track.pitExitProgress && car.lapProgress >= track.pitExitProgress && car.lapProgress < 0.5) {
        car.pitPhase = 'NONE';
        car.lateralOffset = 0;
        car.currentPitLaneJitterSeconds = 0;
      }
    }
  }

  private handleLapComplete(car: CarState, track: ReturnType<typeof getTrackById>): void {
    const driver = getDriverById(car.driverId);

    if (car.currentLapTime > 40) {
      car.lastLapTime = car.currentLapTime;
      if (car.bestLapTime === null || car.currentLapTime < car.bestLapTime) {
        car.bestLapTime = car.currentLapTime;
      }
      if (
        car.lap >= 2 &&
        this.state.safetyCar.status === 'NONE' &&
        (this.state.fastestLapTime === null || car.currentLapTime < this.state.fastestLapTime)
      ) {
        this.state.fastestLapTime = car.currentLapTime;
        this.state.fastestLapDriverId = car.driverId;
        this.pushEvent({
          raceTime: this.state.raceTime,
          lap: car.lap,
          type: 'FASTEST_LAP',
          driverId: car.driverId,
          teamId: car.teamId,
          message: `⏱️ Schnellste Runde von ${driver.code}: ${formatLapTime(car.currentLapTime)}!`,
        });
      }
    }

    // Update active tire stint lap count (skip on pit-exit in-lap where new stint starts on car.lap + 1)
    const activeStint = car.stints[car.stints.length - 1];
    if (activeStint && activeStint.pitLap === undefined && activeStint.startLap <= car.lap) {
      activeStint.endLap = car.lap;
      activeStint.laps = Math.max(1, activeStint.endLap - activeStint.startLap + 1);
    }

    car.currentLapTime = 0;
    car.tireAgeLaps += 1;

    if (car.lap >= this.state.totalLaps) {
      car.finished = true;
      if (activeStint && activeStint.pitLap === undefined) {
        activeStint.endLap = this.state.totalLaps;
        activeStint.laps = Math.max(1, activeStint.endLap - activeStint.startLap + 1);
      }
      let finalTime = this.state.raceTime;
      // Enforce F1 2-dry-compound rule in dry races
      if (!hasSatisfiedCompoundRule(car, this.state) && !car.compoundRulePenaltyApplied) {
        car.compoundRulePenaltyApplied = true;
        finalTime += 20.0;
        this.pushEvent({
          raceTime: this.state.raceTime,
          lap: car.lap,
          type: 'FINISH',
          driverId: car.driverId,
          teamId: car.teamId,
          message: `⚖️ +20s Zeitstrafe für ${driver.code}: Nur 1 Trockenreifen-Mischung genutzt!`,
        });
      }
      car.finishTime = finalTime;
      if (car.position === 1 && !car.compoundRulePenaltyApplied) {
        this.pushEvent({
          raceTime: this.state.raceTime,
          lap: car.lap,
          type: 'FINISH',
          driverId: car.driverId,
          teamId: car.teamId,
          message: `🏁 ${driver.firstName} ${driver.lastName} gewinnt den Grand Prix!`,
        });
      }
    } else {
      car.lap += 1;
      if (car.lap > this.state.currentLeaderLap) {
        this.state.currentLeaderLap = car.lap;
        this.checkSafetyCarOnNewLap(car.lap, track);
      }
    }
  }

  private runAiStrategy(car: CarState, sorted: CarState[], rank: number, baseLapTime: number): void {
    const lapsLeft = this.state.totalLaps - car.lap;
    const tireSpec = TIRE_SPECS[car.compound];
    const wetness = this.state.weather.trackWetness;
    const forecast = this.state.weather.forecast;
    const driver = getDriverById(car.driverId);

    const rainImminent =
      wetness < 18 &&
      forecast !== null &&
      forecast.condition !== 'DRY' &&
      forecast.inLaps <= 2 &&
      forecast.confidence >= 65;

    const pickOptimalCompound = (): TireCompound => {
      if (wetness >= 66) return 'WET';
      if (wetness >= 22) return 'INTER';

      // Respect 2-dry-compound rule if not yet satisfied
      const needsDifferentDry = !hasSatisfiedCompoundRule(car, this.state);
      let choice: TireCompound;
      if (lapsLeft <= 8) choice = 'SOFT';
      else if (lapsLeft <= 15) choice = 'MEDIUM';
      else choice = 'HARD';

      if (needsDifferentDry && car.compoundsUsed.includes(choice)) {
        const candidates: TireCompound[] =
          lapsLeft <= 10 ? ['SOFT', 'MEDIUM', 'HARD'] : ['MEDIUM', 'HARD', 'SOFT'];
        const alt = candidates.find((c) => !car.compoundsUsed.includes(c));
        if (alt) choice = alt;
      }
      return choice;
    };

    // Check car directly behind for undercut cover-stop & active defending
    const carBehind = rank < sorted.length - 1 ? sorted[rank + 1] : null;
    const gapToBehindSec = carBehind ? (car.totalDistance - carBehind.totalDistance) * baseLapTime : 99;
    const rivalJustPittedBehind =
      carBehind !== null &&
      gapToBehindSec < 3.4 &&
      (carBehind.pitRequested || carBehind.pitPhase !== 'NONE') &&
      car.tireLife < 72 &&
      lapsLeft >= 3;

    if (!car.pitRequested && car.pitPhase === 'NONE' && lapsLeft >= 2) {
      const weatherPenalty = computeWeatherTirePenalty(car.compound, wetness);
      const cheapScPit = this.state.safetyCar.status !== 'NONE' && car.tireLife < 62 && lapsLeft >= 3;
      const mustSatisfyRule =
        !hasSatisfiedCompoundRule(car, this.state) && lapsLeft <= 4 && wetness < 20;

      // Archetype-specific pit threshold
      const archBonus =
        car.aiArchetype === 'AGGRESSIVE_TWO_STOP'
          ? 12
          : car.aiArchetype === 'UNDERCUT_HUNTER'
            ? 9
            : car.aiArchetype === 'ONE_STOP_SAVER'
              ? 2
              : 6;
      const wearThreshold = tireSpec.cliffThreshold + archBonus;

      // Don't pit for slicks if rain is arriving in 1-2 laps (unless tires are completely dead)
      const holdForRain = rainImminent && car.tireLife > 14 && weatherPenalty < 2.0;

      if (
        weatherPenalty >= 2.5 ||
        mustSatisfyRule ||
        (!holdForRain && (car.tireLife <= wearThreshold || cheapScPit || rivalJustPittedBehind))
      ) {
        car.pitRequested = true;
        car.nextPitCompound = pickOptimalCompound();
        if (rivalJustPittedBehind && carBehind && carBehind.teamId === this.state.playerTeamId) {
          this.pushEvent({
            raceTime: this.state.raceTime,
            lap: car.lap,
            type: 'PIT_IN',
            driverId: car.driverId,
            teamId: car.teamId,
            message: `🧠 KI-Konter! ${driver.code} reagiert auf deinen Undercut und kommt rein!`,
          });
        }
      }
    }

    // Temperature-aware active pacing & ERS management
    if (this.state.safetyCar.status !== 'NONE') {
      car.paceMode = 'CONSERVE';
      car.ersMode = 'HARVEST';
      return;
    }

    // Protect against overheating!
    if (car.tireTempC >= 107.5) {
      car.paceMode = car.tireTempC >= 111 ? 'CONSERVE' : 'NORMAL';
      car.ersMode = car.ersBattery < 40 ? 'HARVEST' : 'BALANCED';
      return;
    }

    const isOutLap = car.pitStopsCompleted > 0 && car.tireAgeLaps === 0;
    const isFinalSprint = lapsLeft <= 3 && car.tireLife > tireSpec.cliffThreshold;
    const isAttacking = car.intervalToAhead > 0 && car.intervalToAhead < 1.35;
    const isDefending = gapToBehindSec > 0 && gapToBehindSec < 1.35 && carBehind?.pitPhase === 'NONE';
    const tempHasHeadroom = car.tireTempC < 103.5;

    if (car.pitRequested || isOutLap) {
      // Push hard on In-Lap & Out-Lap for undercut/overcut!
      car.paceMode = tempHasHeadroom ? 'ATTACK' : 'PUSH';
      car.ersMode = car.ersBattery > 15 ? 'OVERTAKE' : 'BALANCED';
    } else if (isFinalSprint && tempHasHeadroom) {
      car.paceMode = 'PUSH';
      car.ersMode = car.ersBattery > 15 ? 'OVERTAKE' : 'BALANCED';
    } else if ((isAttacking || isDefending) && tempHasHeadroom && car.tireLife > tireSpec.cliffThreshold) {
      car.paceMode = 'PUSH';
      car.ersMode = car.ersBattery > 25 ? 'OVERTAKE' : 'BALANCED';
    } else if (
      (car.aiArchetype === 'AGGRESSIVE_TWO_STOP' || car.aiArchetype === 'UNDERCUT_HUNTER') &&
      car.tireTempC < 101 &&
      car.tireLife > tireSpec.cliffThreshold + 15
    ) {
      car.paceMode = 'PUSH';
      car.ersMode = car.ersBattery < 35 ? 'HARVEST' : 'BALANCED';
    } else if (car.tireLife < tireSpec.cliffThreshold + 8 && car.aiArchetype === 'ONE_STOP_SAVER') {
      car.paceMode = 'CONSERVE';
      car.ersMode = 'HARVEST';
    } else {
      car.paceMode = 'NORMAL';
      car.ersMode = car.ersBattery < 40 ? 'HARVEST' : 'BALANCED';
    }
  }

  private updateStandings(prevPos: Map<string, number>, baseLapTime: number, dt: number): void {
    const carById = new Map<string, CarState>();
    for (const car of this.state.cars) {
      carById.set(car.driverId, car);
    }

    const order = [...this.displayOrder];
    const OVERTAKE_HOLD_SECONDS = 1.0;
    const CLEAR_GAP_SECONDS = 0.45;

    for (let pass = 0; pass < 3; pass++) {
      let swappedAny = false;
      for (let i = 0; i < order.length - 1; i++) {
        const a = carById.get(order[i])!;
        const b = carById.get(order[i + 1])!;
        const key = `${b.driverId}>${a.driverId}`;

        let bIsAhead = false;
        let immediateSwap = false;
        let gapSec = 0;

        if (a.finished && b.finished) {
          bIsAhead = (b.finishTime ?? Infinity) < (a.finishTime ?? Infinity);
          immediateSwap = bIsAhead;
        } else if (b.finished && !a.finished) {
          bIsAhead = true;
          immediateSwap = true;
        } else if (!a.finished && !b.finished) {
          gapSec = (b.totalDistance - a.totalDistance) * baseLapTime;
          bIsAhead = gapSec > 0.01;
          if (gapSec >= CLEAR_GAP_SECONDS) {
            immediateSwap = true;
          }
        }

        if (bIsAhead) {
          const prevHeld = this.overtakeHoldTimers.get(key) ?? 0;
          const held = pass === 0 ? prevHeld + dt : prevHeld;
          if (immediateSwap || held >= OVERTAKE_HOLD_SECONDS) {
            order[i] = b.driverId;
            order[i + 1] = a.driverId;
            this.overtakeHoldTimers.delete(key);
            this.overtakeHoldTimers.delete(`${a.driverId}>${b.driverId}`);
            swappedAny = true;
          } else {
            this.overtakeHoldTimers.set(key, held);
          }
        } else {
          this.overtakeHoldTimers.delete(key);
        }
      }
      if (!swappedAny) break;
    }

    this.displayOrder = order;
    const ordered = order.map((id) => carById.get(id)!);

    const leader = ordered[0];
    for (let i = 0; i < ordered.length; i++) {
      const car = ordered[i];
      const newPos = i + 1;
      const oldPos = prevPos.get(car.driverId) ?? newPos;
      car.position = newPos;

      if (i === 0) {
        car.gapToLeader = 0;
        car.intervalToAhead = 0;
      } else {
        const ahead = ordered[i - 1];
        if (car.finished && leader.finishTime !== null && car.finishTime !== null) {
          car.gapToLeader = Math.max(0, car.finishTime - leader.finishTime);
          car.intervalToAhead = ahead.finishTime !== null ? Math.max(0, car.finishTime - ahead.finishTime) : 0;
        } else {
          car.gapToLeader = Math.max(0, (leader.totalDistance - car.totalDistance) * baseLapTime);
          car.intervalToAhead = Math.max(0, (ahead.totalDistance - car.totalDistance) * baseLapTime);
        }
      }

      if (
        newPos < oldPos &&
        car.pitPhase === 'NONE' &&
        this.state.raceTime > 12 &&
        (car.teamId === this.state.playerTeamId || newPos <= 5)
      ) {
        const passed = ordered[i + 1];
        if (passed && passed.pitPhase === 'NONE') {
          const d1 = getDriverById(car.driverId);
          const d2 = getDriverById(passed.driverId);
          const isUndercut = car.tireAgeLaps <= 2 && passed.tireAgeLaps > 4;
          this.pushEvent({
            raceTime: this.state.raceTime,
            lap: car.lap,
            type: isUndercut ? 'UNDERCUT' : 'OVERTAKE',
            driverId: car.driverId,
            teamId: car.teamId,
            message: isUndercut
              ? `🔥 UNDERCUT! ${d1.code} schnappt sich P${newPos} von ${d2.code} auf frischen Reifen!`
              : `⚡ Überholmanöver! ${d1.code} geht an ${d2.code} vorbei auf P${newPos}!`,
          });
        }
      }
    }
  }
}

export function predictPitRejoin(
  state: RaceState,
  driverId: string,
  nextCompound: TireCompound
): PitRejoinPrediction {
  const car = state.cars.find((c) => c.driverId === driverId);
  if (!car) throw new Error(`Car not found: ${driverId}`);

  const team = getTeamById(car.teamId);
  const track = getTrackById(state.trackId);

  const teammate = state.cars.find((c) => c.teamId === car.teamId && c.driverId !== car.driverId);
  let doubleStackWarning = false;
  let doubleStackExtraLoss = 0;
  if (teammate && (teammate.pitRequested || teammate.pitPhase === 'ENTERING' || teammate.pitPhase === 'IN_BOX')) {
    const gapToTeammateSec = Math.abs(teammate.totalDistance - car.totalDistance) * track.baseLapTimeSeconds;
    if (gapToTeammateSec < 4.5 && teammate.totalDistance >= car.totalDistance) {
      doubleStackWarning = true;
      doubleStackExtraLoss = Number(Math.max(1.2, 4.5 - gapToTeammateSec).toFixed(1));
    }
  }

  // Cheap pit window under VSC / Safety Car!
  const scMult = state.safetyCar.status === 'SC' ? 0.56 : state.safetyCar.status === 'VSC' ? 0.66 : 1.0;
  const isCheapPitWindow = state.safetyCar.status !== 'NONE';
  const expectedBaseLoss = (track.pitLaneLossSeconds + team.pitStopBaseSeconds) * scMult + doubleStackExtraLoss;
  const totalPitLossSeconds = Number(expectedBaseLoss.toFixed(1));
  // Realistic stop window: fast clean stop (-0.7s) to slower stop / minor fumble (+1.9s)
  // (Rare major pit mistakes of +3..5s can still fall outside this window!)
  const minPitLossSeconds = Number(Math.max(4, expectedBaseLoss - 0.7).toFixed(1));
  const maxPitLossSeconds = Number((expectedBaseLoss + 1.9).toFixed(1));

  const pitLossLaps = totalPitLossSeconds / track.baseLapTimeSeconds;
  const minPitLossLaps = minPitLossSeconds / track.baseLapTimeSeconds;
  const maxPitLossLaps = maxPitLossSeconds / track.baseLapTimeSeconds;

  const projectedDistance = car.totalDistance - pitLossLaps;
  const bestDistance = car.totalDistance - minPitLossLaps;
  const worstDistance = car.totalDistance - maxPitLossLaps;

  const rejoinTrackProgress = ((car.lapProgress - pitLossLaps) % 1 + 1) % 1;
  const rejoinTrackProgressMax = ((car.lapProgress - minPitLossLaps) % 1 + 1) % 1;
  const rejoinTrackProgressMin = ((car.lapProgress - maxPitLossLaps) % 1 + 1) % 1;

  const others = state.cars
    .filter((c) => c.driverId !== driverId)
    .sort((a, b) => b.totalDistance - a.totalDistance);

  let projectedPosition = 1;
  let bestProjectedPosition = 1;
  let worstProjectedPosition = 1;
  let carAhead: CarState | null = null;
  let carBehind: CarState | null = null;

  for (const other of others) {
    if (other.totalDistance > bestDistance) {
      bestProjectedPosition += 1;
    }
    if (other.totalDistance > worstDistance) {
      worstProjectedPosition += 1;
    }
    if (other.totalDistance > projectedDistance) {
      projectedPosition += 1;
      carAhead = other;
    } else if (!carBehind) {
      carBehind = other;
    }
  }

  const gapToAheadAtRejoin = carAhead
    ? Number(((carAhead.totalDistance - projectedDistance) * track.baseLapTimeSeconds).toFixed(1))
    : null;
  const gapToBehindAtRejoin = carBehind
    ? Number(((projectedDistance - carBehind.totalDistance) * track.baseLapTimeSeconds).toFixed(1))
    : null;

  const inTraffic = gapToAheadAtRejoin !== null && gapToAheadAtRejoin < 1.8;
  let trafficLabel = 'Freie Fahrt!';
  if (inTraffic && carAhead) {
    const aheadDriver = getDriverById(carAhead.driverId);
    trafficLabel = `Verkehr hinter ${aheadDriver.code} (+${gapToAheadAtRejoin}s)`;
  } else if (carAhead && gapToAheadAtRejoin !== null && gapToAheadAtRejoin < 3.5) {
    const aheadDriver = getDriverById(carAhead.driverId);
    trafficLabel = `Knapp hinter ${aheadDriver.code} (+${gapToAheadAtRejoin}s)`;
  }

  const directAhead = state.cars.find((c) => c.position === car.position - 1) ?? null;
  let undercutLevel: 'STRONG' | 'POSSIBLE' | 'NONE' = 'NONE';
  let undercutSummary = isCheapPitWindow
    ? `🟡 Günstiges ${state.safetyCar.status}-Boxenfenster! Du sparst ~${Math.round((1 - scMult) * 20)}s!`
    : 'Kein direktes Undercut-Ziel voraus.';

  if (directAhead && !directAhead.pitRequested && directAhead.pitPhase === 'NONE') {
    const aheadDriver = getDriverById(directAhead.driverId);
    const freshCarSim: CarState = {
      ...car,
      compound: nextCompound,
      tireLife: 100,
      paceMode: 'PUSH',
    };
    const projectedFreshPace = computeEffectiveLapTime(
      freshCarSim,
      track.baseLapTimeSeconds,
      state.totalLaps,
      state.weather.trackWetness
    );
    const rivalCurrentPace = computeEffectiveLapTime(
      directAhead,
      track.baseLapTimeSeconds,
      state.totalLaps,
      state.weather.trackWetness
    );
    const paceGainPerLap = rivalCurrentPace - projectedFreshPace;

    if (isCheapPitWindow) {
      undercutLevel = 'STRONG';
      undercutSummary = `🟡 ${state.safetyCar.status}-Fenster nutzen! Günstiger Stopp mit ${TIRE_SPECS[nextCompound].label}!`;
    } else if (inTraffic) {
      undercutLevel = 'NONE';
      undercutSummary = `Undercut gegen ${aheadDriver.code} riskant: Verkehr bei Ausfahrt!`;
    } else if (car.intervalToAhead <= 2.6 && paceGainPerLap >= 1.2) {
      undercutLevel = 'STRONG';
      undercutSummary = `Starker Undercut vs. ${aheadDriver.code}! (~+${paceGainPerLap.toFixed(1)}s/Runde)`;
    } else if (car.intervalToAhead <= 4.2 && paceGainPerLap >= 0.7) {
      undercutLevel = 'POSSIBLE';
      undercutSummary = `Undercut vs. ${aheadDriver.code} möglich (~+${paceGainPerLap.toFixed(1)}s/Runde)`;
    } else {
      undercutLevel = 'NONE';
      undercutSummary = `Abstand zu ${aheadDriver.code} (${car.intervalToAhead.toFixed(1)}s) aktuell zu groß für Undercut.`;
    }
  }

  return {
    driverId,
    nextCompound,
    totalPitLossSeconds,
    minPitLossSeconds,
    maxPitLossSeconds,
    isCheapPitWindow,
    projectedPosition,
    bestProjectedPosition,
    worstProjectedPosition,
    currentPosition: car.position,
    positionsLost: Math.max(0, projectedPosition - car.position),
    rejoinTrackProgress,
    rejoinTrackProgressMin,
    rejoinTrackProgressMax,
    carAheadId: carAhead?.driverId ?? null,
    gapToAheadAtRejoin,
    carBehindId: carBehind?.driverId ?? null,
    gapToBehindAtRejoin,
    inTraffic,
    trafficLabel,
    undercutLevel,
    undercutSummary,
    doubleStackWarning,
    doubleStackExtraLoss,
  };
}

export function formatLapTime(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs < 10 ? '0' : ''}${secs.toFixed(2)}`;
}

/**
 * Runs a complete Grand Prix instantaneously using the real simulation engine
 * (with AI strategy managing all 20 cars).
 */
export function simulateFullRaceInstant(config: RaceConfig): RaceState {
  const sim = new RaceSimulation({
    ...config,
    aiControlPlayerTeam: true,
  });
  sim.startRace();
  let guard = 0;
  while (sim.getState().status !== 'FINISHED' && guard < 25000) {
    sim.step(0.6);
    guard += 1;
  }
  return sim.getState();
}

