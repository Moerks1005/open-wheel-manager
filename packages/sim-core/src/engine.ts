import {
  AUTODROMO_DEL_SOLE,
  DRIVERS,
  getDriverById,
  getTeamById,
  getTrackById,
  TIRE_SPECS,
} from './data.js';
import { sampleTrackPoint } from './track.js';
import type {
  CarState,
  ErsMode,
  PaceMode,
  PitRejoinPrediction,
  RaceConfig,
  RaceEvent,
  RaceState,
  TireCompound,
} from './types.js';

/** Deterministic PRNG (mulberry32) so simulations are reproducible across client & future server */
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

const PACE_MODIFIERS: Record<PaceMode, { lapDelta: number; wearMult: number }> = {
  CONSERVE: { lapDelta: 0.75, wearMult: 0.72 },
  NORMAL: { lapDelta: 0.0, wearMult: 1.0 },
  PUSH: { lapDelta: -0.55, wearMult: 1.32 },
  ATTACK: { lapDelta: -0.95, wearMult: 1.72 },
};

const ERS_MODIFIERS: Record<ErsMode, { lapDelta: number; batteryPerSec: number }> = {
  HARVEST: { lapDelta: 0.45, batteryPerSec: 1.45 },
  BALANCED: { lapDelta: 0.0, batteryPerSec: 0.15 },
  OVERTAKE: { lapDelta: -0.75, batteryPerSec: -2.4 },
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

function computeEffectiveLapTime(car: CarState, baseLapTime: number, totalLaps: number): number {
  const driver = getDriverById(car.driverId);
  const team = getTeamById(car.teamId);
  const tireSpec = TIRE_SPECS[car.compound];

  // Car performance & driver pace (centered around rating 85)
  const carDelta = (85 - team.carPerformance) * 0.09;
  const driverDelta = (85 - driver.pace) * 0.045;

  // Tire wear & cliff penalty
  const wearPenalty = computeTireWearPenalty(car.compound, car.tireLife);

  // Fuel load (cars get slightly faster as fuel burns)
  const lapsRemaining = Math.max(0, totalLaps - car.lap);
  const fuelPenalty = (lapsRemaining / Math.max(1, totalLaps)) * 1.1;

  // Pace & ERS
  const paceMod = PACE_MODIFIERS[car.paceMode].lapDelta;
  const ersMod = car.ersBattery > 2 || car.ersMode !== 'OVERTAKE' ? ERS_MODIFIERS[car.ersMode].lapDelta : 0;

  return Math.max(
    baseLapTime * 0.85,
    baseLapTime + carDelta + driverDelta + tireSpec.paceDeltaSeconds + wearPenalty + fuelPenalty + paceMod + ersMod
  );
}

/**
 * Computes how much time per lap a driver is currently losing due to tire wear & compound.
 */
export function getTirePerformanceInfo(car: CarState, state: RaceState) {
  const track = getTrackById(state.trackId);
  const tireSpec = TIRE_SPECS[car.compound];
  const wearLossSeconds = computeTireWearPenalty(car.compound, car.tireLife);
  const compoundDeltaVsSoft = tireSpec.paceDeltaSeconds - TIRE_SPECS.SOFT.paceDeltaSeconds;
  const totalLossVsFreshSoft = wearLossSeconds + compoundDeltaVsSoft;
  const estimatedLapTime = computeEffectiveLapTime(car, track.baseLapTimeSeconds, state.totalLaps);

  return {
    wearLossSeconds,
    compoundDeltaVsSoft,
    totalLossVsFreshSoft,
    isInCliff: car.tireLife < tireSpec.cliffThreshold,
    estimatedLapTime,
  };
}


export class RaceSimulation {
  private state: RaceState;
  private rng: () => number;
  private eventCounter = 0;
  private displayOrder: string[] = [];
  private overtakeHoldTimers = new Map<string, number>();

  constructor(config: RaceConfig) {
    this.rng = createRng(config.seed ?? 202601);
    const track = AUTODROMO_DEL_SOLE;

    // Build realistic qualifying grid order (car + driver + small random variance)
    const ranked = DRIVERS.map((driver) => {
      const team = getTeamById(driver.teamId);
      const score = team.carPerformance * 0.68 + driver.pace * 0.32 + (this.rng() - 0.5) * 4.2;
      return { driver, team, score };
    }).sort((a, b) => b.score - a.score);

    const cars: CarState[] = ranked.map((entry, idx) => {
      const isPlayer = entry.team.id === config.playerTeamId;
      let startCompound: TireCompound;
      if (isPlayer && config.startingCompounds[entry.driver.id]) {
        startCompound = config.startingCompounds[entry.driver.id];
      } else {
        // AI picks sensible starting compounds: front runners mostly Medium/Soft
        const r = this.rng();
        startCompound = idx < 6 ? (r < 0.55 ? 'MEDIUM' : 'SOFT') : r < 0.35 ? 'SOFT' : r < 0.8 ? 'MEDIUM' : 'HARD';
      }

      // Stagger grid spacing slightly behind start line (lap 1 starts cleanly)
      const gridOffset = idx * 0.0042;
      const startProgress = ((1 - 0.01 - gridOffset) % 1 + 1) % 1;

      return {
        driverId: entry.driver.id,
        teamId: entry.team.id,
        position: idx + 1,
        gridPosition: idx + 1,
        lap: 1,
        lapProgress: startProgress,
        totalDistance: -0.01 - gridOffset,
        lateralOffset: idx % 2 === 0 ? -0.35 : 0.35,
        speedKmh: 0,
        compound: startCompound,
        tireLife: 100,
        tireAgeLaps: 0,
        ersBattery: 92,
        paceMode: 'NORMAL',
        ersMode: 'BALANCED',
        pitRequested: false,
        nextPitCompound: startCompound === 'SOFT' ? 'MEDIUM' : 'HARD',
        pitPhase: 'NONE',
        pitBoxTimer: 0,
        pitStopsCompleted: 0,
        currentLapTime: 0,
        lastLapTime: null,
        bestLapTime: null,
        gapToLeader: idx * 0.25,
        intervalToAhead: idx === 0 ? 0 : 0.25,
        finished: false,
        finishTime: null,
        lastCliffWarned: false,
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
      cars,
      events: [
        {
          id: this.nextEventId(),
          raceTime: 0,
          lap: 1,
          type: 'START',
          message: `Startaufstellung in ${track.name} bereit. Lichter gehen gleich aus!`,
        },
      ],
      fastestLapDriverId: null,
      fastestLapTime: null,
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
    if (this.state.events.length > 60) {
      this.state.events.length = 60;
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
        message: 'LICHTER AUS! Der Grand Prix läuft!',
      });
    }
  }

  public setDriverPace(driverId: string, paceMode: PaceMode): void {
    const car = this.state.cars.find((c) => c.driverId === driverId);
    if (car && !car.finished) {
      car.paceMode = paceMode;
    }
  }

  public setDriverErs(driverId: string, ersMode: ErsMode): void {
    const car = this.state.cars.find((c) => c.driverId === driverId);
    if (car && !car.finished) {
      car.ersMode = ersMode;
    }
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
        message: `Boxenstopp für ${driver.code} angefordert → frische ${TIRE_SPECS[nextCompound].label}-Reifen!`,
      });
    }
  }

  public cancelPitStop(driverId: string): void {
    const car = this.state.cars.find((c) => c.driverId === driverId);
    if (car && car.pitPhase === 'NONE' && car.pitRequested) {
      car.pitRequested = false;
    }
  }

  /**
   * Advances simulation by dtSeconds (recommended fixed sub-steps <= 0.25s).
   */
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

  private stepInternal(dt: number): void {
    const track = getTrackById(this.state.trackId);
    this.state.raceTime += dt;

    // Track previous positions to detect overtakes
    const prevPos = new Map<string, number>();
    for (const car of this.state.cars) {
      prevPos.set(car.driverId, car.position);
    }

    // Sort current order for traffic/slipstream checks
    const sorted = [...this.state.cars].sort((a, b) => b.totalDistance - a.totalDistance);

    for (let rank = 0; rank < sorted.length; rank++) {
      const car = sorted[rank];
      if (car.finished) {
        car.speedKmh = 110;
        continue;
      }

      const driver = getDriverById(car.driverId);
      const team = getTeamById(car.teamId);
      const tireSpec = TIRE_SPECS[car.compound];

      // AI strategy decision making
      if (car.teamId !== this.state.playerTeamId) {
        this.runAiStrategy(car);
      }

      // ERS battery update
      const ersRate = ERS_MODIFIERS[car.ersMode].batteryPerSec;
      car.ersBattery = Math.max(0, Math.min(100, car.ersBattery + ersRate * dt));
      if (car.ersBattery <= 1 && car.ersMode === 'OVERTAKE') {
        car.ersMode = 'BALANCED';
      }

      car.currentLapTime += dt;

      // Pitlane handling
      if (car.pitPhase !== 'NONE') {
        this.stepPitCar(car, dt, track);
        continue;
      }

      // Effective lap time
      let lapTime = computeEffectiveLapTime(car, track.baseLapTimeSeconds, this.state.totalLaps);

      // Small micro-consistency wobble
      lapTime += (this.rng() - 0.5) * ((100 - driver.consistency) * 0.012);

      // Slipstream / dirty air interaction with car directly ahead
      const carAhead = rank > 0 ? sorted[rank - 1] : null;
      const trackPt = sampleTrackPoint(track, car.lapProgress);

      if (carAhead && carAhead.pitPhase === 'NONE' && !carAhead.finished) {
        const distGapLaps = carAhead.totalDistance - car.totalDistance;
        const timeGapSec = distGapLaps * track.baseLapTimeSeconds;

        if (timeGapSec > 0 && timeGapSec < 1.1) {
          if (trackPt.isDrsZone) {
            // DRS & slipstream boost on straights
            const overtakeSkill = (driver.overtaking - 80) * 0.025;
            lapTime -= 0.75 + Math.max(0, overtakeSkill);
            car.lateralOffset += (carAhead.lateralOffset > 0 ? -0.55 - car.lateralOffset : 0.55 - car.lateralOffset) * Math.min(1, dt * 3);
          } else if (timeGapSec < 0.45) {
            // Dirty air slows trailing car in corners unless significantly faster
            const aheadLapTime = computeEffectiveLapTime(carAhead, track.baseLapTimeSeconds, this.state.totalLaps);
            if (aheadLapTime - lapTime < 1.1) {
              lapTime = Math.max(lapTime, aheadLapTime + 0.15);
            }
          }
        } else {
          // Drift back toward racing line
          car.lateralOffset += (0 - car.lateralOffset) * Math.min(1, dt * 1.5);
        }
      } else {
        car.lateralOffset += (0 - car.lateralOffset) * Math.min(1, dt * 1.5);
      }

      // Advance progress (modulated gently by corner speedFactor so cars visibly slow in corners & rocket on straights)
      const visualSpeedMod = 0.78 + trackPt.speedFactor * 0.28;
      const progressDelta = (dt / lapTime) * visualSpeedMod;
      const prevProgress = car.lapProgress;
      car.lapProgress += progressDelta;
      car.totalDistance += progressDelta;

      // Speed telemetry in km/h
      car.speedKmh = Math.round(135 + trackPt.speedFactor * 195 + (car.ersMode === 'OVERTAKE' ? 14 : 0));

      // Tire wear
      const teamWearFactor = 1.12 - (team.tireWearRating / 100) * 0.24;
      const driverWearFactor = 1.12 - (driver.tireManagement / 100) * 0.24;
      const paceWearMult = PACE_MODIFIERS[car.paceMode].wearMult;
      const wearDelta = tireSpec.baseWearPerLap * progressDelta * teamWearFactor * driverWearFactor * paceWearMult;
      car.tireLife = Math.max(0, car.tireLife - wearDelta);

      // Tire cliff warning for player's drivers
      if (
        car.teamId === this.state.playerTeamId &&
        !car.lastCliffWarned &&
        car.tireLife <= tireSpec.cliffThreshold
      ) {
        car.lastCliffWarned = true;
        this.pushEvent({
          raceTime: this.state.raceTime,
          lap: car.lap,
          type: 'TIRE_CLIFF',
          driverId: car.driverId,
          teamId: car.teamId,
          message: `⚠️ ${driver.code}: „Meine ${tireSpec.label}-Reifen bauen stark ab! Boxenstopp einplanen!“`,
        });
      }

      // Check pitlane entry trigger
      if (
        car.pitRequested &&
        car.lap < this.state.totalLaps &&
        prevProgress < track.pitEntryProgress &&
        car.lapProgress >= track.pitEntryProgress
      ) {
        car.pitPhase = 'ENTERING';
        car.pitRequested = false;
        car.lateralOffset = -0.8;
      }

      // Check lap completion (crossing 1.0 -> 0.0)
      if (car.lapProgress >= 1.0) {
        car.lapProgress -= 1.0;
        if (car.totalDistance >= 0.5) {
          this.handleLapComplete(car);
        }
      }
    }

    // Recompute standings, gaps, and detect overtakes (with 1s overtake hysteresis)
    this.updateStandings(prevPos, track.baseLapTimeSeconds, dt);

    // Check if all cars finished
    if (this.state.cars.every((c) => c.finished)) {
      this.state.status = 'FINISHED';
    }
  }

  private stepPitCar(car: CarState, dt: number, track: ReturnType<typeof getTrackById>): void {
    const team = getTeamById(car.teamId);
    const driver = getDriverById(car.driverId);

    // Total pitlane arc in lap progress: from pitEntryProgress (0.89) across 1.0 to pitExitProgress (0.09) = 0.20 of a lap
    const pitArcLaps = 1 - track.pitEntryProgress + track.pitExitProgress;
    // Normal time to cover that arc on track is ~pitArcLaps * baseLapTime (~15.6s).
    // With pitLaneLossSeconds (18.2s), transit takes ~33.8s total.
    const transitTime = pitArcLaps * track.baseLapTimeSeconds + track.pitLaneLossSeconds;
    const pitProgressSpeed = pitArcLaps / transitTime;

    if (car.pitPhase === 'ENTERING') {
      car.speedKmh = 80;
      const delta = pitProgressSpeed * dt;
      car.lapProgress += delta;
      car.totalDistance += delta;

      if (car.lapProgress >= 0.985) {
        car.pitPhase = 'IN_BOX';
        // Check double-stack delay: is teammate already IN_BOX?
        const teammateInBox = this.state.cars.some(
          (other) => other.teamId === car.teamId && other.driverId !== car.driverId && other.pitPhase === 'IN_BOX'
        );
        const randomVar = (this.rng() - 0.35) * 0.45;
        car.pitBoxTimer = Math.max(1.9, team.pitStopBaseSeconds + randomVar + (teammateInBox ? 2.6 : 0));
      }
    } else if (car.pitPhase === 'IN_BOX') {
      car.speedKmh = 0;
      car.pitBoxTimer -= dt;
      if (car.pitBoxTimer <= 0) {
        car.compound = car.nextPitCompound;
        car.tireLife = 100;
        car.tireAgeLaps = 0;
        car.lastCliffWarned = false;
        car.pitStopsCompleted += 1;
        car.pitPhase = 'EXITING';
        if (car.teamId === this.state.playerTeamId || car.position <= 6) {
          this.pushEvent({
            raceTime: this.state.raceTime,
            lap: car.lap,
            type: 'PIT_OUT',
            driverId: car.driverId,
            teamId: car.teamId,
            message: `🔧 ${driver.code} verlässt die Box auf frischen ${TIRE_SPECS[car.compound].label}-Reifen!`,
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
        this.handleLapComplete(car);
      }

      if (prevProg < track.pitExitProgress && car.lapProgress >= track.pitExitProgress && car.lapProgress < 0.5) {
        car.pitPhase = 'NONE';
        car.lateralOffset = 0;
      }
    }
  }

  private handleLapComplete(car: CarState): void {
    const driver = getDriverById(car.driverId);

    // Record lap time if it was a real racing lap (not lap 0 grid roll)
    if (car.currentLapTime > 40) {
      car.lastLapTime = car.currentLapTime;
      if (car.bestLapTime === null || car.currentLapTime < car.bestLapTime) {
        car.bestLapTime = car.currentLapTime;
      }
      if (
        car.lap >= 2 &&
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

    car.currentLapTime = 0;
    car.tireAgeLaps += 1;

    if (car.lap >= this.state.totalLaps) {
      car.finished = true;
      car.finishTime = this.state.raceTime;
      if (car.position === 1) {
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
      }
    }
  }

  private runAiStrategy(car: CarState): void {
    const lapsLeft = this.state.totalLaps - car.lap;
    const tireSpec = TIRE_SPECS[car.compound];

    // Decide pit stop if tires are nearing cliff and enough laps remain
    if (!car.pitRequested && car.pitPhase === 'NONE' && lapsLeft >= 3) {
      const pitThreshold = tireSpec.cliffThreshold + 6;
      if (car.tireLife <= pitThreshold) {
        car.pitRequested = true;
        if (lapsLeft <= 8) {
          car.nextPitCompound = 'SOFT';
        } else if (lapsLeft <= 15) {
          car.nextPitCompound = 'MEDIUM';
        } else {
          car.nextPitCompound = 'HARD';
        }
      }
    }

    // Dynamic pace & ERS for AI
    if (car.pitRequested) {
      car.paceMode = 'PUSH';
      car.ersMode = car.ersBattery > 20 ? 'OVERTAKE' : 'BALANCED';
    } else if (car.tireLife < tireSpec.cliffThreshold + 10) {
      car.paceMode = 'CONSERVE';
      car.ersMode = 'HARVEST';
    } else if (car.intervalToAhead > 0 && car.intervalToAhead < 1.1 && car.ersBattery > 35) {
      car.paceMode = 'PUSH';
      car.ersMode = 'OVERTAKE';
    } else {
      car.paceMode = 'NORMAL';
      car.ersMode = car.ersBattery < 35 ? 'HARVEST' : 'BALANCED';
    }
  }

  private updateStandings(prevPos: Map<string, number>, baseLapTime: number, dt: number): void {
    const carById = new Map<string, CarState>();
    for (const car of this.state.cars) {
      carById.set(car.driverId, car);
    }

    // Stabilized ordering: a car only overtakes in the standings once it has stayed ahead
    // for >= 1.0s (or pulled >= 0.45s clear, e.g. pit stop), preventing rapid flickering.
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
          // Only accumulate hold time on the first pass of this tick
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

      // Log notable overtakes (player cars or top 6) when not in pits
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

/**
 * Signature feature: Predicts exact rejoin position, track ghost location,
 * traffic window, double-stack risk, and undercut potential!
 */
export function predictPitRejoin(
  state: RaceState,
  driverId: string,
  nextCompound: TireCompound
): PitRejoinPrediction {
  const car = state.cars.find((c) => c.driverId === driverId);
  if (!car) throw new Error(`Car not found: ${driverId}`);

  const team = getTeamById(car.teamId);
  const track = getTrackById(state.trackId);

  // Double-stack check with teammate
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

  const totalPitLossSeconds = Number(
    (track.pitLaneLossSeconds + team.pitStopBaseSeconds + doubleStackExtraLoss).toFixed(1)
  );
  const pitLossLaps = totalPitLossSeconds / track.baseLapTimeSeconds;

  const projectedDistance = car.totalDistance - pitLossLaps;
  const rejoinTrackProgress = ((car.lapProgress - pitLossLaps) % 1 + 1) % 1;

  // Compare against all other cars
  const others = state.cars
    .filter((c) => c.driverId !== driverId)
    .sort((a, b) => b.totalDistance - a.totalDistance);

  let projectedPosition = 1;
  let carAhead: CarState | null = null;
  let carBehind: CarState | null = null;

  for (const other of others) {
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

  // Undercut calculation against the car directly ahead on track right now
  const directAhead = state.cars.find((c) => c.position === car.position - 1) ?? null;
  let undercutLevel: 'STRONG' | 'POSSIBLE' | 'NONE' = 'NONE';
  let undercutSummary = 'Kein direktes Undercut-Ziel voraus.';

  if (directAhead && !directAhead.pitRequested && directAhead.pitPhase === 'NONE') {
    const aheadDriver = getDriverById(directAhead.driverId);
    const freshCarSim: CarState = {
      ...car,
      compound: nextCompound,
      tireLife: 100,
      paceMode: 'PUSH',
    };
    const projectedFreshPace = computeEffectiveLapTime(freshCarSim, track.baseLapTimeSeconds, state.totalLaps);
    const rivalCurrentPace = computeEffectiveLapTime(directAhead, track.baseLapTimeSeconds, state.totalLaps);
    const paceGainPerLap = rivalCurrentPace - projectedFreshPace;

    if (inTraffic) {
      undercutLevel = 'NONE';
      undercutSummary = `Undercut gegen ${aheadDriver.code} riskant: Verkehr bei Ausfahrt!`;
    } else if (car.intervalToAhead <= 2.6 && paceGainPerLap >= 1.2) {
      undercutLevel = 'STRONG';
      undercutSummary = `Starker Undercut vs. ${aheadDriver.code}! (~+${paceGainPerLap.toFixed(1)}s/Runde in freier Fahrt)`;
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
    projectedPosition,
    currentPosition: car.position,
    positionsLost: Math.max(0, projectedPosition - car.position),
    rejoinTrackProgress,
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
