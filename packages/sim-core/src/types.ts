export type TireCompound = 'SOFT' | 'MEDIUM' | 'HARD';

export type PaceMode = 'CONSERVE' | 'NORMAL' | 'PUSH' | 'ATTACK';

export type ErsMode = 'HARVEST' | 'BALANCED' | 'OVERTAKE';

export interface Sponsor {
  id: string;
  name: string;
  tagline: string;
  bgColor: string;
  textColor: string;
  iconType: 'bolt' | 'star' | 'wave' | 'gear' | 'crown' | 'flame' | 'shield' | 'diamond';
}

export interface PortraitStyle {
  skinTone: string;
  hairColor: string;
  hairStyle: 'short' | 'spiky' | 'wavy' | 'curly' | 'buzz' | 'swept';
  helmetPrimary: string;
  helmetAccent: string;
  visorColor: string;
  expression: 'confident' | 'focused' | 'grin' | 'calm';
  hasBeard?: boolean;
}

export interface Driver {
  id: string;
  firstName: string;
  lastName: string;
  code: string;
  number: number;
  nationality: string;
  teamId: string;
  /** 1..100 */
  pace: number;
  /** 1..100 */
  tireManagement: number;
  /** 1..100 */
  overtaking: number;
  /** 1..100 */
  consistency: number;
  portrait: PortraitStyle;
}

export interface Team {
  id: string;
  name: string;
  shortName: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  textOnPrimary: string;
  /** 1..100 */
  carPerformance: number;
  /** 1..100 */
  tireWearRating: number;
  /** Base pit box stationary time in seconds (e.g. 2.2 - 3.0) */
  pitStopBaseSeconds: number;
  sponsors: [Sponsor, Sponsor];
}

export interface TrackControlPoint {
  x: number;
  y: number;
  /** Relative corner speed factor (0.55 = slow hairpin, 1.0 = full throttle straight) */
  speedFactor: number;
  /** Whether to draw comic red/white kerbs at this segment */
  hasKerb?: boolean;
  /** Whether overtaking/DRS boost is active here */
  isDrsZone?: boolean;
}

export interface TrackDefinition {
  id: string;
  name: string;
  country: string;
  baseLapTimeSeconds: number;
  pitLaneLossSeconds: number;
  pitEntryProgress: number;
  pitExitProgress: number;
  controlPoints: TrackControlPoint[];
  pitControlPoints: Array<{ x: number; y: number }>;
  decorations: Array<{ x: number; y: number; type: 'tree' | 'grandstand' | 'tent' | 'flag'; rotation?: number }>;
}

export type PitPhase = 'NONE' | 'ENTERING' | 'IN_BOX' | 'EXITING';

export interface CarState {
  driverId: string;
  teamId: string;
  /** 1..20 */
  position: number;
  /** Starting grid position */
  gridPosition: number;
  /** Current lap (1-indexed) */
  lap: number;
  /** 0..1 around track */
  lapProgress: number;
  /** Continuous race distance in laps: (lap - 1) + lapProgress */
  totalDistance: number;
  /** Lateral offset (-1..1) for overtaking visual */
  lateralOffset: number;
  /** Current speed in km/h (approximate for telemetry) */
  speedKmh: number;
  /** Tire state */
  compound: TireCompound;
  /** 100 = brand new, 0 = dead */
  tireLife: number;
  /** Tire age in laps */
  tireAgeLaps: number;
  /** ERS battery 0..100 */
  ersBattery: number;
  /** Strategy controls */
  paceMode: PaceMode;
  ersMode: ErsMode;
  /** Pit stop state */
  pitRequested: boolean;
  nextPitCompound: TireCompound;
  pitPhase: PitPhase;
  pitBoxTimer: number;
  pitStopsCompleted: number;
  /** Timing */
  currentLapTime: number;
  lastLapTime: number | null;
  bestLapTime: number | null;
  gapToLeader: number;
  intervalToAhead: number;
  finished: boolean;
  finishTime: number | null;
  /** Tracked for radio/events */
  lastCliffWarned: boolean;
}

export interface RaceEvent {
  id: string;
  raceTime: number;
  lap: number;
  type: 'START' | 'OVERTAKE' | 'PIT_IN' | 'PIT_OUT' | 'FASTEST_LAP' | 'TIRE_CLIFF' | 'UNDERCUT' | 'FINISH';
  message: string;
  driverId?: string;
  teamId?: string;
}

export interface PitRejoinPrediction {
  driverId: string;
  nextCompound: TireCompound;
  totalPitLossSeconds: number;
  projectedPosition: number;
  currentPosition: number;
  positionsLost: number;
  rejoinTrackProgress: number;
  carAheadId: string | null;
  gapToAheadAtRejoin: number | null;
  carBehindId: string | null;
  gapToBehindAtRejoin: number | null;
  inTraffic: boolean;
  trafficLabel: string;
  undercutLevel: 'STRONG' | 'POSSIBLE' | 'NONE';
  undercutSummary: string;
  doubleStackWarning: boolean;
  doubleStackExtraLoss: number;
}

export interface RaceConfig {
  playerTeamId: string;
  totalLaps: number;
  startingCompounds: Record<string, TireCompound>;
  seed?: number;
}

export interface RaceState {
  status: 'READY' | 'RACING' | 'FINISHED';
  raceTime: number;
  totalLaps: number;
  currentLeaderLap: number;
  playerTeamId: string;
  trackId: string;
  cars: CarState[];
  events: RaceEvent[];
  fastestLapDriverId: string | null;
  fastestLapTime: number | null;
}

export interface SampledTrackPoint {
  x: number;
  y: number;
  tangentX: number;
  tangentY: number;
  normalX: number;
  normalY: number;
  speedFactor: number;
  isDrsZone: boolean;
}

export interface TirePerformanceInfo {
  /** Seconds per lap lost compared to a brand-new tire of the same compound */
  wearLossSeconds: number;
  /** Seconds per lap slower/faster due to compound choice vs. fresh Soft */
  compoundDeltaVsSoft: number;
  /** Total seconds per lap slower than fresh Soft tires */
  totalLossVsFreshSoft: number;
  /** Whether the tire has crossed the performance cliff */
  isInCliff: boolean;
  /** Estimated current lap time in seconds given current tire wear, pace, ERS & fuel */
  estimatedLapTime: number;
}

