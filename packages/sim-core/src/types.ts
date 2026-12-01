export type TireCompound = 'SOFT' | 'MEDIUM' | 'HARD' | 'INTER' | 'WET';

export type PaceMode = 'CONSERVE' | 'NORMAL' | 'PUSH' | 'ATTACK';

export type ErsMode = 'HARVEST' | 'BALANCED' | 'OVERTAKE';

export type WeatherCondition = 'DRY' | 'LIGHT_RAIN' | 'RAIN' | 'HEAVY_RAIN';

export type SafetyCarStatus = 'NONE' | 'VSC' | 'SC';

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
  pace: number;
  tireManagement: number;
  overtaking: number;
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
  carPerformance: number;
  tireWearRating: number;
  pitStopBaseSeconds: number;
  sponsors: [Sponsor, Sponsor];
}

export interface CarSetup {
  /** 1..100 (Low drag -> High downforce) */
  wings: number;
  /** 1..100 (Soft -> Stiff suspension) */
  suspension: number;
  /** 1..100 (Acceleration -> Top speed) */
  gearing: number;
}

export interface SetupFeedback {
  wingsHint: string;
  suspensionHint: string;
  gearingHint: string;
  /** 0..100 */
  matchScore: number;
  lapBonusSeconds: number;
}

export interface TrackControlPoint {
  x: number;
  y: number;
  speedFactor: number;
  hasKerb?: boolean;
  isDrsZone?: boolean;
}

export interface TrackDefinition {
  id: string;
  name: string;
  country: string;
  flag: string;
  tagline: string;
  baseLapTimeSeconds: number;
  pitLaneLossSeconds: number;
  pitEntryProgress: number;
  pitExitProgress: number;
  /** Multiplier for tire wear (e.g. 0.75 low wear, 1.3 high wear) */
  tireWearMultiplier: number;
  /** 0..1 chance of rain occurring during the race */
  rainChance: number;
  /** 0..1 relative chance of SC/VSC incidents */
  safetyCarChance: number;
  /** Hidden ideal setup for Practice session */
  idealSetup: CarSetup;
  controlPoints: TrackControlPoint[];
  pitControlPoints: Array<{ x: number; y: number }>;
  decorations: Array<{ x: number; y: number; type: 'tree' | 'grandstand' | 'tent' | 'flag'; rotation?: number }>;
}

export type PitPhase = 'NONE' | 'ENTERING' | 'IN_BOX' | 'EXITING';

export type AiStrategyArchetype =
  | 'AGGRESSIVE_TWO_STOP'
  | 'BALANCED'
  | 'ONE_STOP_SAVER'
  | 'UNDERCUT_HUNTER';

export interface TireStint {
  compound: TireCompound;
  startLap: number;
  endLap: number;
  laps: number;
  /** Lap on which the driver pitted at the end of this stint (undefined for final stint) */
  pitLap?: number;
  /** Actual stationary pit stop duration in seconds (for the stop ending this stint) */
  pitStopDurationSeconds?: number;
  /** True if a pit crew mistake slowed down this stop */
  pitMistake?: boolean;
}

export interface CarState {
  driverId: string;
  teamId: string;
  position: number;
  gridPosition: number;
  lap: number;
  lapProgress: number;
  totalDistance: number;
  lateralOffset: number;
  speedKmh: number;
  compound: TireCompound;
  tireLife: number;
  /** Tire surface temperature in °C (optimal ~85..105°C, overheating > 108°C) */
  tireTempC: number;
  tireAgeLaps: number;
  /** Distinct compounds used so far (for 2-dry-compound F1 rule) */
  compoundsUsed: TireCompound[];
  /** Full stint & pit stop history for post-race overview */
  stints: TireStint[];
  compoundRulePenaltyApplied: boolean;
  aiArchetype: AiStrategyArchetype;
  ersBattery: number;
  paceMode: PaceMode;
  ersMode: ErsMode;
  setupBonusSeconds: number;
  pitRequested: boolean;
  nextPitCompound: TireCompound;
  pitPhase: PitPhase;
  pitBoxTimer: number;
  /** Actual stationary pit stop duration rolled for the current stop */
  currentPitDurationSeconds: number;
  /** True if the current pit stop suffered a crew mistake */
  currentPitMistake: boolean;
  /** Per-stop pit lane transit jitter in seconds */
  currentPitLaneJitterSeconds: number;
  pitStopsCompleted: number;
  currentLapTime: number;
  lastLapTime: number | null;
  bestLapTime: number | null;
  gapToLeader: number;
  intervalToAhead: number;
  finished: boolean;
  finishTime: number | null;
  lastCliffWarned: boolean;
  lastWrongTireWarned: boolean;
  lastOverheatWarned: boolean;
}

export interface RaceEvent {
  id: string;
  raceTime: number;
  lap: number;
  type:
    | 'START'
    | 'OVERTAKE'
    | 'PIT_IN'
    | 'PIT_OUT'
    | 'FASTEST_LAP'
    | 'TIRE_CLIFF'
    | 'UNDERCUT'
    | 'WEATHER'
    | 'SAFETY_CAR'
    | 'FINISH';
  message: string;
  driverId?: string;
  teamId?: string;
}

export interface WeatherForecast {
  condition: WeatherCondition;
  /** Approx laps until this change arrives (0 = current) */
  inLaps: number;
  /** 50..95% forecast confidence */
  confidence: number;
}

export interface WeatherState {
  current: WeatherCondition;
  /** 0 = bone dry, 100 = flooded */
  trackWetness: number;
  forecast: WeatherForecast | null;
}

export interface SafetyCarInfo {
  status: SafetyCarStatus;
  lapsRemaining: number;
  reason: string;
  /** Track progress 0..1 of the physical Safety Car when status === 'SC' */
  scProgress: number;
}

export interface PitRejoinPrediction {
  driverId: string;
  nextCompound: TireCompound;
  totalPitLossSeconds: number;
  /** Optimistic fast-stop pit loss in seconds */
  minPitLossSeconds: number;
  /** Pessimistic slow-stop pit loss in seconds (normal upper bound before rare major mistakes) */
  maxPitLossSeconds: number;
  isCheapPitWindow: boolean;
  projectedPosition: number;
  /** Best-case rejoin position (fast clean stop) */
  bestProjectedPosition: number;
  /** Worst-case rejoin position within the normal pit window */
  worstProjectedPosition: number;
  currentPosition: number;
  positionsLost: number;
  rejoinTrackProgress: number;
  /** Furthest-back track progress of the rejoin window (slow stop) */
  rejoinTrackProgressMin: number;
  /** Furthest-ahead track progress of the rejoin window (fast stop) */
  rejoinTrackProgressMax: number;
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
  trackId: string;
  totalLaps: number;
  startingCompounds: Record<string, TireCompound>;
  /** Optional starting grid from Qualifying (array of driverIds P1..P20) */
  gridOrder?: string[];
  /** Optional setup lap bonus per driverId (negative = faster) */
  setupBonuses?: Record<string, number>;
  /** Optional starting weather */
  initialWeather?: WeatherCondition;
  /** Optional career team stat overrides */
  teamOverrides?: Record<
    string,
    { carPerformance: number; tireWearRating: number; pitStopBaseSeconds: number }
  >;
  /** Optional active driver -> teamId mapping (when transfers happened in Career) */
  driverTeamOverrides?: Record<string, string>;
  /** If true, AI manages the player's team (used for instant quick-sim) */
  aiControlPlayerTeam?: boolean;
  seed?: number;
}

export interface RaceState {
  status: 'READY' | 'RACING' | 'FINISHED';
  raceTime: number;
  totalLaps: number;
  currentLeaderLap: number;
  playerTeamId: string;
  trackId: string;
  /** True if rain/wet tires occurred during the race (waives 2-dry-compound rule) */
  hadWetConditions: boolean;
  weather: WeatherState;
  safetyCar: SafetyCarInfo;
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
  wearLossSeconds: number;
  /** Extra seconds/lap lost from tire overheating (>108°C) or cold tires (<78°C) */
  overheatLossSeconds: number;
  /** Extra seconds lost per lap due to wrong tire for current track wetness */
  weatherMismatchSeconds: number;
  compoundDeltaVsSoft: number;
  totalLossVsFreshSoft: number;
  isInCliff: boolean;
  isOverheating: boolean;
  isWrongTireForWeather: boolean;
  estimatedLapTime: number;
}

export type QualifyingRound = 'Q1' | 'Q2' | 'Q3' | 'DONE';

export interface QualifyingEntry {
  driverId: string;
  teamId: string;
  bestTime: number | null;
  compound: TireCompound;
  eliminatedIn: 'Q1' | 'Q2' | null;
  gridPosition: number;
}

export interface QualifyingState {
  trackId: string;
  weather: WeatherCondition;
  round: QualifyingRound;
  entries: QualifyingEntry[];
}

/* ======================== v0.3 CAREER MODE TYPES ======================== */

export type DevArea = 'ENGINE' | 'AERO' | 'CHASSIS' | 'TIRES' | 'PITCREW';
export type DevRisk = 'SAFE' | 'BALANCED' | 'RISKY';

export interface DevProject {
  id: string;
  area: DevArea;
  title: string;
  risk: DevRisk;
  costM: number;
  racesTotal: number;
  racesRemaining: number;
  expectedGain: number;
}

export type SponsorObjectiveType = 'PODIUM' | 'TOP6' | 'POINTS' | 'BOTH_POINTS';

export interface SponsorContract {
  id: string;
  sponsor: Sponsor;
  slot: 'TITLE' | 'SECONDARY';
  basePayPerRaceM: number;
  bonusPayM: number;
  objectiveType: SponsorObjectiveType;
  objectiveLabel: string;
  racesRemaining: number;
}

export interface CareerTeamState {
  teamId: string;
  engine: number;
  aero: number;
  chassis: number;
  tireWearRating: number;
  pitStopBaseSeconds: number;
  budgetM: number;
  points: number;
}

export interface CareerDriverState {
  driverId: string;
  /** null = Free Agent on transfer market */
  teamId: string | null;
  salaryPerRaceM: number;
  contractSeasonsLeft: number;
  buyoutM: number;
  morale: number;
  points: number;
}

export interface InboxChoice {
  id: string;
  label: string;
  hint: string;
}

export interface InboxMessage {
  id: string;
  round: number;
  icon: string;
  title: string;
  body: string;
  resolved: boolean;
  chosenLabel?: string;
  choices?: InboxChoice[];
  /** Internal tag for applying event effects */
  eventTag?: string;
}

export interface RaceHistoryEntry {
  round: number;
  trackId: string;
  winnerDriverId: string;
  winnerTeamId: string;
  playerResults: Array<{ driverId: string; position: number; points: number }>;
  netFinanceM: number;
}

export interface CareerState {
  version: number;
  season: number;
  /** 1..12 */
  currentRound: number;
  calendarTrackIds: string[];
  playerTeamId: string;
  raceLaps: number;
  boardTargetPos: number;
  boardConfidence: number;
  teams: CareerTeamState[];
  drivers: CareerDriverState[];
  activeProjects: DevProject[];
  sponsors: SponsorContract[];
  sponsorOffers: SponsorContract[];
  inbox: InboxMessage[];
  history: RaceHistoryEntry[];
  seasonFinished: boolean;
}

