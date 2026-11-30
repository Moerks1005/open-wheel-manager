import type { Driver, Team, TireCompound, TrackDefinition } from './types.js';

export const TIRE_SPECS: Record<
  TireCompound,
  {
    label: string;
    shortLabel: string;
    color: string;
    textColor: string;
    /** Lap time delta in seconds vs Medium (negative = faster) */
    paceDeltaSeconds: number;
    /** Base wear % per lap at NORMAL pace */
    baseWearPerLap: number;
    /** Life threshold below which tyre cliff hits sharply */
    cliffThreshold: number;
  }
> = {
  SOFT: {
    label: 'Soft',
    shortLabel: 'S',
    color: '#EF4444',
    textColor: '#FFFFFF',
    paceDeltaSeconds: -1.15,
    baseWearPerLap: 7.4,
    cliffThreshold: 26,
  },
  MEDIUM: {
    label: 'Medium',
    shortLabel: 'M',
    color: '#FACC15',
    textColor: '#14161F',
    paceDeltaSeconds: 0.0,
    baseWearPerLap: 4.9,
    cliffThreshold: 22,
  },
  HARD: {
    label: 'Hard',
    shortLabel: 'H',
    color: '#F8FAFC',
    textColor: '#14161F',
    paceDeltaSeconds: 0.95,
    baseWearPerLap: 3.1,
    cliffThreshold: 18,
  },
};

export const TEAMS: Team[] = [
  {
    id: 'papaya-works',
    name: 'Papaya Works Racing',
    shortName: 'PAPAYA',
    primaryColor: '#FF8000',
    secondaryColor: '#18181B',
    accentColor: '#38BDF8',
    textOnPrimary: '#14161F',
    carPerformance: 94,
    tireWearRating: 91,
    pitStopBaseSeconds: 2.25,
    sponsors: [
      { id: 'sp-1', name: 'PixelByte', tagline: 'FAST CLOUD', bgColor: '#18181B', textColor: '#38BDF8', iconType: 'bolt' },
      { id: 'sp-2', name: 'CitrusVolt', tagline: 'ZEST ENERGY', bgColor: '#FACC15', textColor: '#14161F', iconType: 'star' },
    ],
  },
  {
    id: 'scuderia-rossa',
    name: 'Scuderia Rossa',
    shortName: 'ROSSA',
    primaryColor: '#DC2626',
    secondaryColor: '#FACC15',
    accentColor: '#FFFFFF',
    textOnPrimary: '#FFFFFF',
    carPerformance: 92,
    tireWearRating: 88,
    pitStopBaseSeconds: 2.35,
    sponsors: [
      { id: 'sp-3', name: 'VeloceCaffè', tagline: 'ESPRESSO GP', bgColor: '#FACC15', textColor: '#14161F', iconType: 'flame' },
      { id: 'sp-4', name: 'ScudoBank', tagline: 'ITALIA', bgColor: '#FFFFFF', textColor: '#DC2626', iconType: 'shield' },
    ],
  },
  {
    id: 'red-charger',
    name: 'Red Charger Racing',
    shortName: 'CHARGER',
    primaryColor: '#1E3A8A',
    secondaryColor: '#EF4444',
    accentColor: '#FACC15',
    textOnPrimary: '#FFFFFF',
    carPerformance: 91,
    tireWearRating: 89,
    pitStopBaseSeconds: 2.15,
    sponsors: [
      { id: 'sp-5', name: 'TurboFizz', tagline: 'WINGS ON TRACK', bgColor: '#EF4444', textColor: '#FFFFFF', iconType: 'bolt' },
      { id: 'sp-6', name: 'HyperTech', tagline: 'DATA CORE', bgColor: '#FACC15', textColor: '#14161F', iconType: 'gear' },
    ],
  },
  {
    id: 'silver-arrow',
    name: 'Silver Arrow GP',
    shortName: 'SILVER',
    primaryColor: '#00D2BE',
    secondaryColor: '#1E293B',
    accentColor: '#E2E8F0',
    textOnPrimary: '#14161F',
    carPerformance: 89,
    tireWearRating: 87,
    pitStopBaseSeconds: 2.4,
    sponsors: [
      { id: 'sp-7', name: 'KronoWatch', tagline: 'SWISS TIMING', bgColor: '#1E293B', textColor: '#00D2BE', iconType: 'diamond' },
      { id: 'sp-8', name: 'NovaGas', tagline: 'CLEAN FUEL', bgColor: '#E2E8F0', textColor: '#14161F', iconType: 'wave' },
    ],
  },
  {
    id: 'emerald-crest',
    name: 'Emerald Crest GP',
    shortName: 'EMERALD',
    primaryColor: '#047857',
    secondaryColor: '#BEF264',
    accentColor: '#FFFFFF',
    textOnPrimary: '#FFFFFF',
    carPerformance: 82,
    tireWearRating: 84,
    pitStopBaseSeconds: 2.55,
    sponsors: [
      { id: 'sp-9', name: 'ApexOil', tagline: 'PURE GRIP', bgColor: '#BEF264', textColor: '#14161F', iconType: 'crown' },
      { id: 'sp-10', name: 'VerdantAI', tagline: 'SMART AERO', bgColor: '#14161F', textColor: '#BEF264', iconType: 'star' },
    ],
  },
  {
    id: 'grove-heritage',
    name: 'Grove Heritage',
    shortName: 'GROVE',
    primaryColor: '#1D4ED8',
    secondaryColor: '#38BDF8',
    accentColor: '#F97316',
    textOnPrimary: '#FFFFFF',
    carPerformance: 81,
    tireWearRating: 82,
    pitStopBaseSeconds: 2.5,
    sponsors: [
      { id: 'sp-11', name: 'AtlasCloud', tagline: 'GLOBAL NET', bgColor: '#38BDF8', textColor: '#14161F', iconType: 'wave' },
      { id: 'sp-12', name: 'GridLock', tagline: 'SECURITY', bgColor: '#F97316', textColor: '#14161F', iconType: 'shield' },
    ],
  },
  {
    id: 'blue-wave',
    name: 'Blue Wave Motorsport',
    shortName: 'WAVE',
    primaryColor: '#0EA5E9',
    secondaryColor: '#F472B6',
    accentColor: '#1E293B',
    textOnPrimary: '#14161F',
    carPerformance: 79,
    tireWearRating: 80,
    pitStopBaseSeconds: 2.65,
    sponsors: [
      { id: 'sp-13', name: 'AquaPulse', tagline: 'HYDRATE', bgColor: '#F472B6', textColor: '#14161F', iconType: 'wave' },
      { id: 'sp-14', name: 'BistroJet', tagline: 'FLY FAST', bgColor: '#1E293B', textColor: '#FFFFFF', iconType: 'star' },
    ],
  },
  {
    id: 'toro-spark',
    name: 'Toro Spark Racing',
    shortName: 'SPARK',
    primaryColor: '#3B82F6',
    secondaryColor: '#FFFFFF',
    accentColor: '#EF4444',
    textOnPrimary: '#FFFFFF',
    carPerformance: 78,
    tireWearRating: 81,
    pitStopBaseSeconds: 2.6,
    sponsors: [
      { id: 'sp-15', name: 'SparkPay', tagline: 'TAP & GO', bgColor: '#FFFFFF', textColor: '#1D4ED8', iconType: 'bolt' },
      { id: 'sp-16', name: 'ZingDrink', tagline: 'FIZZ UP', bgColor: '#EF4444', textColor: '#FFFFFF', iconType: 'flame' },
    ],
  },
  {
    id: 'apex-forge',
    name: 'Apex Forge GP',
    shortName: 'FORGE',
    primaryColor: '#E11D48',
    secondaryColor: '#F8FAFC',
    accentColor: '#18181B',
    textOnPrimary: '#FFFFFF',
    carPerformance: 76,
    tireWearRating: 78,
    pitStopBaseSeconds: 2.75,
    sponsors: [
      { id: 'sp-17', name: 'IronMill', tagline: 'CNC TOOLS', bgColor: '#18181B', textColor: '#F8FAFC', iconType: 'gear' },
      { id: 'sp-18', name: 'QuickShip', tagline: 'EXPRESS', bgColor: '#F8FAFC', textColor: '#E11D48', iconType: 'bolt' },
    ],
  },
  {
    id: 'helvetia-green',
    name: 'Helvetia Neon GP',
    shortName: 'NEON',
    primaryColor: '#22C55E',
    secondaryColor: '#14161F',
    accentColor: '#A3E635',
    textOnPrimary: '#14161F',
    carPerformance: 74,
    tireWearRating: 77,
    pitStopBaseSeconds: 2.85,
    sponsors: [
      { id: 'sp-19', name: 'AlpenCoin', tagline: 'SWISS PAY', bgColor: '#14161F', textColor: '#22C55E', iconType: 'diamond' },
      { id: 'sp-20', name: 'NeonPlay', tagline: 'STREAMING', bgColor: '#A3E635', textColor: '#14161F', iconType: 'star' },
    ],
  },
];

export const DRIVERS: Driver[] = [
  // Papaya Works
  {
    id: 'nor', firstName: 'Lando', lastName: 'Nori', code: 'NOR', number: 4, nationality: 'GBR', teamId: 'papaya-works',
    pace: 93, tireManagement: 89, overtaking: 90, consistency: 91,
    portrait: { skinTone: '#F6C7A3', hairColor: '#5C3A21', hairStyle: 'curly', helmetPrimary: '#BEF264', helmetAccent: '#14161F', visorColor: '#FF8000', expression: 'grin' },
  },
  {
    id: 'pia', firstName: 'Oskar', lastName: 'Piastra', code: 'PIA', number: 81, nationality: 'AUS', teamId: 'papaya-works',
    pace: 91, tireManagement: 90, overtaking: 89, consistency: 92,
    portrait: { skinTone: '#F3C19D', hairColor: '#4A311D', hairStyle: 'short', helmetPrimary: '#FF8000', helmetAccent: '#FACC15', visorColor: '#1E293B', expression: 'calm' },
  },
  // Scuderia Rossa
  {
    id: 'lec', firstName: 'Charles', lastName: 'Leclair', code: 'LEC', number: 16, nationality: 'MON', teamId: 'scuderia-rossa',
    pace: 94, tireManagement: 88, overtaking: 91, consistency: 88,
    portrait: { skinTone: '#F2BE98', hairColor: '#3B2314', hairStyle: 'wavy', helmetPrimary: '#DC2626', helmetAccent: '#FFFFFF', visorColor: '#14161F', expression: 'focused' },
  },
  {
    id: 'ham', firstName: 'Lewis', lastName: 'Hamilt', code: 'HAM', number: 44, nationality: 'GBR', teamId: 'scuderia-rossa',
    pace: 92, tireManagement: 95, overtaking: 93, consistency: 93,
    portrait: { skinTone: '#8D5524', hairColor: '#18181B', hairStyle: 'curly', helmetPrimary: '#FACC15', helmetAccent: '#DC2626', visorColor: '#14161F', expression: 'confident', hasBeard: true },
  },
  // Red Charger
  {
    id: 'ver', firstName: 'Max', lastName: 'Verstoppen', code: 'VER', number: 1, nationality: 'NED', teamId: 'red-charger',
    pace: 97, tireManagement: 93, overtaking: 96, consistency: 95,
    portrait: { skinTone: '#FAD1B2', hairColor: '#8B6538', hairStyle: 'short', helmetPrimary: '#FFFFFF', helmetAccent: '#EF4444', visorColor: '#F97316', expression: 'focused' },
  },
  {
    id: 'law', firstName: 'Liam', lastName: 'Lawsen', code: 'LAW', number: 30, nationality: 'NZL', teamId: 'red-charger',
    pace: 82, tireManagement: 81, overtaking: 84, consistency: 80,
    portrait: { skinTone: '#F4C5A2', hairColor: '#543822', hairStyle: 'spiky', helmetPrimary: '#1E3A8A', helmetAccent: '#F472B6', visorColor: '#14161F', expression: 'confident' },
  },
  // Silver Arrow
  {
    id: 'rus', firstName: 'George', lastName: 'Russel', code: 'RUS', number: 63, nationality: 'GBR', teamId: 'silver-arrow',
    pace: 90, tireManagement: 88, overtaking: 87, consistency: 90,
    portrait: { skinTone: '#F8CEAE', hairColor: '#4D331E', hairStyle: 'swept', helmetPrimary: '#1E293B', helmetAccent: '#00D2BE', visorColor: '#38BDF8', expression: 'confident' },
  },
  {
    id: 'ant', firstName: 'Kimi', lastName: 'Antone', code: 'ANT', number: 12, nationality: 'ITA', teamId: 'silver-arrow',
    pace: 84, tireManagement: 80, overtaking: 85, consistency: 79,
    portrait: { skinTone: '#F3C29F', hairColor: '#2B1B12', hairStyle: 'curly', helmetPrimary: '#00D2BE', helmetAccent: '#3B82F6', visorColor: '#14161F', expression: 'grin' },
  },
  // Emerald Crest
  {
    id: 'alo', firstName: 'Fernando', lastName: 'Alonz', code: 'ALO', number: 14, nationality: 'ESP', teamId: 'emerald-crest',
    pace: 90, tireManagement: 94, overtaking: 94, consistency: 92,
    portrait: { skinTone: '#E0A882', hairColor: '#2F2016', hairStyle: 'swept', helmetPrimary: '#38BDF8', helmetAccent: '#FACC15', visorColor: '#14161F', expression: 'confident', hasBeard: true },
  },
  {
    id: 'str', firstName: 'Lance', lastName: 'Strol', code: 'STR', number: 18, nationality: 'CAN', teamId: 'emerald-crest',
    pace: 79, tireManagement: 80, overtaking: 80, consistency: 77,
    portrait: { skinTone: '#F1BD97', hairColor: '#332218', hairStyle: 'short', helmetPrimary: '#047857', helmetAccent: '#BEF264', visorColor: '#14161F', expression: 'calm', hasBeard: true },
  },
  // Grove Heritage
  {
    id: 'sai', firstName: 'Carlos', lastName: 'Sainze', code: 'SAI', number: 55, nationality: 'ESP', teamId: 'grove-heritage',
    pace: 89, tireManagement: 90, overtaking: 88, consistency: 91,
    portrait: { skinTone: '#E4AE88', hairColor: '#24160E', hairStyle: 'wavy', helmetPrimary: '#1D4ED8', helmetAccent: '#EF4444', visorColor: '#14161F', expression: 'confident', hasBeard: true },
  },
  {
    id: 'alb', firstName: 'Alex', lastName: 'Albono', code: 'ALB', number: 23, nationality: 'THA', teamId: 'grove-heritage',
    pace: 85, tireManagement: 87, overtaking: 86, consistency: 86,
    portrait: { skinTone: '#EAB996', hairColor: '#1F1714', hairStyle: 'spiky', helmetPrimary: '#38BDF8', helmetAccent: '#FFFFFF', visorColor: '#1E293B', expression: 'grin' },
  },
  // Blue Wave
  {
    id: 'gas', firstName: 'Pierre', lastName: 'Gasli', code: 'GAS', number: 10, nationality: 'FRA', teamId: 'blue-wave',
    pace: 85, tireManagement: 84, overtaking: 85, consistency: 85,
    portrait: { skinTone: '#F0BC96', hairColor: '#4E3422', hairStyle: 'short', helmetPrimary: '#0EA5E9', helmetAccent: '#F472B6', visorColor: '#14161F', expression: 'focused', hasBeard: true },
  },
  {
    id: 'doo', firstName: 'Jack', lastName: 'Dooham', code: 'DOO', number: 7, nationality: 'AUS', teamId: 'blue-wave',
    pace: 78, tireManagement: 78, overtaking: 79, consistency: 78,
    portrait: { skinTone: '#F7CBA9', hairColor: '#9A7243', hairStyle: 'wavy', helmetPrimary: '#F472B6', helmetAccent: '#0EA5E9', visorColor: '#14161F', expression: 'grin' },
  },
  // Toro Spark
  {
    id: 'tsu', firstName: 'Yuki', lastName: 'Tsunado', code: 'TSU', number: 22, nationality: 'JPN', teamId: 'toro-spark',
    pace: 84, tireManagement: 81, overtaking: 85, consistency: 82,
    portrait: { skinTone: '#F2C5A0', hairColor: '#18181B', hairStyle: 'spiky', helmetPrimary: '#FFFFFF', helmetAccent: '#EF4444', visorColor: '#1D4ED8', expression: 'focused' },
  },
  {
    id: 'had', firstName: 'Isack', lastName: 'Hadjaro', code: 'HAD', number: 6, nationality: 'FRA', teamId: 'toro-spark',
    pace: 79, tireManagement: 78, overtaking: 81, consistency: 77,
    portrait: { skinTone: '#DDA57D', hairColor: '#1E1510', hairStyle: 'curly', helmetPrimary: '#3B82F6', helmetAccent: '#FACC15', visorColor: '#14161F', expression: 'confident' },
  },
  // Apex Forge
  {
    id: 'oco', firstName: 'Esteban', lastName: 'Oconne', code: 'OCO', number: 31, nationality: 'FRA', teamId: 'apex-forge',
    pace: 83, tireManagement: 85, overtaking: 84, consistency: 84,
    portrait: { skinTone: '#F2C19E', hairColor: '#3A2618', hairStyle: 'short', helmetPrimary: '#E11D48', helmetAccent: '#18181B', visorColor: '#14161F', expression: 'focused' },
  },
  {
    id: 'bea', firstName: 'Ollie', lastName: 'Bearmanne', code: 'BEA', number: 87, nationality: 'GBR', teamId: 'apex-forge',
    pace: 80, tireManagement: 79, overtaking: 82, consistency: 79,
    portrait: { skinTone: '#F8D0B2', hairColor: '#6E4C2E', hairStyle: 'swept', helmetPrimary: '#F8FAFC', helmetAccent: '#E11D48', visorColor: '#14161F', expression: 'grin' },
  },
  // Helvetia Neon
  {
    id: 'hul', firstName: 'Nico', lastName: 'Hulken', code: 'HUL', number: 27, nationality: 'GER', teamId: 'helvetia-green',
    pace: 84, tireManagement: 84, overtaking: 83, consistency: 86,
    portrait: { skinTone: '#F7CCA9', hairColor: '#B5894C', hairStyle: 'swept', helmetPrimary: '#22C55E', helmetAccent: '#14161F', visorColor: '#14161F', expression: 'confident' },
  },
  {
    id: 'bor', firstName: 'Gabriel', lastName: 'Bortol', code: 'BOR', number: 5, nationality: 'BRA', teamId: 'helvetia-green',
    pace: 79, tireManagement: 80, overtaking: 80, consistency: 79,
    portrait: { skinTone: '#E8B38C', hairColor: '#3B281A', hairStyle: 'short', helmetPrimary: '#A3E635', helmetAccent: '#FACC15', visorColor: '#14161F', expression: 'grin' },
  },
];

/**
 * Autodromo del Sole - Flowing Grand Prix circuit in normalized 1000x580 canvas coordinates
 * Start/Finish line is at progress = 0.0 (bottom straight, heading right)
 */
export const AUTODROMO_DEL_SOLE: TrackDefinition = {
  id: 'autodromo-del-sole',
  name: 'Autodromo del Sole',
  country: 'Italien',
  baseLapTimeSeconds: 78.0,
  pitLaneLossSeconds: 18.2,
  pitEntryProgress: 0.89,
  pitExitProgress: 0.09,
  controlPoints: [
    // Start/Finish straight heading right
    { x: 460, y: 475, speedFactor: 1.0, isDrsZone: true },
    { x: 740, y: 475, speedFactor: 1.0, isDrsZone: true },
    // Turn 1-2 sweeping right-to-up chicane
    { x: 895, y: 445, speedFactor: 0.65, hasKerb: true },
    { x: 910, y: 335, speedFactor: 0.72, hasKerb: true },
    // Fast Esses
    { x: 785, y: 275, speedFactor: 0.82, hasKerb: true },
    { x: 835, y: 155, speedFactor: 0.76, hasKerb: true },
    // Top back straight
    { x: 675, y: 90, speedFactor: 0.96, isDrsZone: true },
    { x: 455, y: 105, speedFactor: 0.95, isDrsZone: true },
    // Technical hairpin left
    { x: 245, y: 95, speedFactor: 0.62, hasKerb: true },
    { x: 115, y: 185, speedFactor: 0.58, hasKerb: true },
    // Inner stadium sweep
    { x: 245, y: 275, speedFactor: 0.78, hasKerb: true },
    { x: 130, y: 375, speedFactor: 0.66, hasKerb: true },
    // Final corner onto main straight
    { x: 235, y: 470, speedFactor: 0.84, hasKerb: true },
  ],
  pitControlPoints: [
    { x: 225, y: 455 },
    { x: 310, y: 425 },
    { x: 470, y: 425 },
    { x: 650, y: 425 },
    { x: 760, y: 465 },
  ],
  decorations: [
    { x: 520, y: 535, type: 'grandstand' },
    { x: 360, y: 535, type: 'grandstand' },
    { x: 550, y: 250, type: 'tent' },
    { x: 615, y: 235, type: 'tent' },
    { x: 165, y: 95, type: 'tree' },
    { x: 85, y: 120, type: 'tree' },
    { x: 930, y: 220, type: 'tree' },
    { x: 925, y: 120, type: 'tree' },
    { x: 860, y: 80, type: 'tree' },
    { x: 80, y: 300, type: 'tree' },
    { x: 390, y: 210, type: 'tree' },
    { x: 430, y: 240, type: 'tree' },
    { x: 710, y: 365, type: 'flag' },
    { x: 325, y: 345, type: 'flag' },
  ],
};

export const TRACKS: TrackDefinition[] = [AUTODROMO_DEL_SOLE];

export function getTeamById(id: string): Team {
  const found = TEAMS.find((t) => t.id === id);
  if (!found) throw new Error(`Unknown team: ${id}`);
  return found;
}

export function getDriverById(id: string): Driver {
  const found = DRIVERS.find((d) => d.id === id);
  if (!found) throw new Error(`Unknown driver: ${id}`);
  return found;
}

export function getTrackById(id: string): TrackDefinition {
  const found = TRACKS.find((t) => t.id === id);
  if (!found) throw new Error(`Unknown track: ${id}`);
  return found;
}
