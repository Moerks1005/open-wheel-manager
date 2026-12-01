import { ALL_DRIVERS, DRIVERS, getDriverById, getTeamById, getTrackById, TEAMS, TRACKS } from './data.js';
import type {
  CareerDriverState,
  CareerState,
  CareerTeamState,
  DevArea,
  DevProject,
  DevRisk,
  InboxMessage,
  RaceState,
  Sponsor,
  SponsorContract,
  SponsorObjectiveType,
} from './types.js';

export const F1_POINTS = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1];

export const DEV_AREA_META: Record<
  DevArea,
  { label: string; icon: string; unit: string; description: string }
> = {
  ENGINE: { label: 'Antrieb', icon: '⚡', unit: 'Pkt', description: 'Top-Speed & Beschleunigung' },
  AERO: { label: 'Aerodynamik', icon: '🪽', unit: 'Pkt', description: 'Kurvengrip & Abtrieb' },
  CHASSIS: { label: 'Chassis', icon: '🏎️', unit: 'Pkt', description: 'Balance & Gewicht' },
  TIRES: { label: 'Reifen-Schonung', icon: '🛞', unit: 'Pkt', description: 'Weniger Reifenabbau' },
  PITCREW: { label: 'Boxencrew', icon: '🔧', unit: 's', description: 'Schnellere Boxenstopps' },
};

export const DEV_RISK_SPECS: Record<
  DevRisk,
  { label: string; costM: number; races: number; gain: number; pitGainSec: number; riskNote: string }
> = {
  SAFE: { label: 'Sicher', costM: 1.1, races: 1, gain: 2, pitGainSec: 0.05, riskNote: '100% Erfolg' },
  BALANCED: { label: 'Ausgewogen', costM: 1.8, races: 2, gain: 3, pitGainSec: 0.09, riskNote: 'Solider Sprung' },
  RISKY: { label: 'Riskant', costM: 2.4, races: 2, gain: 5, pitGainSec: 0.14, riskNote: '25% Risiko auf Rückschlag' },
};

const SPONSOR_POOL: Sponsor[] = [
  { id: 'pool-1', name: 'VoltStream', tagline: 'HIGH ENERGY', bgColor: '#FACC15', textColor: '#14161F', iconType: 'bolt' },
  { id: 'pool-2', name: 'AeroCloud', tagline: 'FAST DATA', bgColor: '#38BDF8', textColor: '#14161F', iconType: 'wave' },
  { id: 'pool-3', name: 'KronoMax', tagline: 'PRECISION', bgColor: '#1E293B', textColor: '#FFFFFF', iconType: 'diamond' },
  { id: 'pool-4', name: 'NitroCola', tagline: 'ZERO SUGAR', bgColor: '#EF4444', textColor: '#FFFFFF', iconType: 'flame' },
  { id: 'pool-5', name: 'ApexBank', tagline: 'GLOBAL PAY', bgColor: '#22C55E', textColor: '#14161F', iconType: 'shield' },
  { id: 'pool-6', name: 'TurboParts', tagline: 'PRO TOOLS', bgColor: '#F97316', textColor: '#14161F', iconType: 'gear' },
  { id: 'pool-7', name: 'StarJet', tagline: 'PRIVATE AIR', bgColor: '#FFFFFF', textColor: '#1D4ED8', iconType: 'star' },
  { id: 'pool-8', name: 'RoyalOil', tagline: 'RACE SPEC', bgColor: '#BEF264', textColor: '#14161F', iconType: 'crown' },
];

export function getCareerTeamPerformance(team: CareerTeamState): number {
  return Math.round(team.engine * 0.36 + team.aero * 0.36 + team.chassis * 0.28);
}

export function buildCareerRaceOverrides(career: CareerState) {
  const teamOverrides: Record<
    string,
    { carPerformance: number; tireWearRating: number; pitStopBaseSeconds: number }
  > = {};
  for (const t of career.teams) {
    teamOverrides[t.teamId] = {
      carPerformance: getCareerTeamPerformance(t),
      tireWearRating: t.tireWearRating,
      pitStopBaseSeconds: t.pitStopBaseSeconds,
    };
  }

  const driverTeamOverrides: Record<string, string> = {};
  for (const d of career.drivers) {
    if (d.teamId) {
      driverTeamOverrides[d.driverId] = d.teamId;
    }
  }

  return { teamOverrides, driverTeamOverrides };
}

function makeSponsorOffer(
  idSuffix: string,
  slot: 'TITLE' | 'SECONDARY',
  teamPerf: number,
  seed: number
): SponsorContract {
  const sp = SPONSOR_POOL[seed % SPONSOR_POOL.length];
  const isTitle = slot === 'TITLE';
  const tierMult = teamPerf >= 89 ? 1.35 : teamPerf >= 80 ? 1.05 : 0.85;

  const objectives: Array<{ type: SponsorObjectiveType; label: string; bonusMult: number }> =
    teamPerf >= 88
      ? [
          { type: 'PODIUM', label: 'Mind. 1 Fahrer auf dem Podium (Top 3)', bonusMult: 1.25 },
          { type: 'BOTH_POINTS', label: 'Beide Fahrer in den Punkten (Top 10)', bonusMult: 1.0 },
        ]
      : teamPerf >= 80
        ? [
            { type: 'TOP6', label: 'Mind. 1 Fahrer in den Top 6', bonusMult: 1.15 },
            { type: 'POINTS', label: 'Mind. 1 Fahrer in den Punkten (Top 10)', bonusMult: 0.9 },
          ]
        : [
            { type: 'POINTS', label: 'Mind. 1 Fahrer in den Punkten (Top 10)', bonusMult: 1.1 },
            { type: 'TOP6', label: 'Überraschung: Top 6 erreichen', bonusMult: 1.45 },
          ];

  const obj = objectives[seed % objectives.length];
  const basePayPerRaceM = Number(((isTitle ? 1.25 : 0.65) * tierMult).toFixed(2));
  const bonusPayM = Number(((isTitle ? 0.95 : 0.5) * tierMult * obj.bonusMult).toFixed(2));

  return {
    id: `sp-${idSuffix}-${seed}`,
    sponsor: sp,
    slot,
    basePayPerRaceM,
    bonusPayM,
    objectiveType: obj.type,
    objectiveLabel: obj.label,
    racesRemaining: isTitle ? 6 : 4,
  };
}

function generateInterRaceEvent(round: number, seed: number): InboxMessage {
  const templates: Array<Omit<InboxMessage, 'id' | 'round' | 'resolved'>> = [
    {
      icon: '🧪',
      title: 'Windkanal-Durchbruch!',
      body: 'Dein Aero-Team hat über Nacht eine neue Unterboden-Idee entdeckt. Für €0,9 Mio. Express-Fertigung ist sie sofort einsatzbereit.',
      eventTag: 'WINDTUNNEL',
      choices: [
        { id: 'BUY', label: 'Finanzieren (-€0,9 Mio.)', hint: '+2 Aero sofort' },
        { id: 'SKIP', label: 'Budget sparen', hint: 'Keine Kosten' },
      ],
    },
    {
      icon: '📺',
      title: 'Sponsoren-Showrun in der Innenstadt',
      body: 'Ein lokaler Werbepartner bietet €0,8 Mio. für einen kurzfristigen Showrun vor dem nächsten GP – kostet deine Fahrer aber etwas Erholung.',
      eventTag: 'SHOWRUN',
      choices: [
        { id: 'ACCEPT', label: 'Annehmen (+€0,8 Mio.)', hint: 'Fahrer-Moral -6' },
        { id: 'DECLINE', label: 'Ablehnen', hint: 'Fahrer-Moral +4' },
      ],
    },
    {
      icon: '🔧',
      title: 'Boxencrew-Bootcamp',
      body: 'Dein Chefmechaniker schlägt ein intensives Wochenend-Training für die Boxenstopps vor (€0,6 Mio.).',
      eventTag: 'PITCAMP',
      choices: [
        { id: 'TRAIN', label: 'Training starten (-€0,6 Mio.)', hint: 'Boxenstopp -0,06s' },
        { id: 'SKIP', label: 'Später vielleicht', hint: 'Keine Kosten' },
      ],
    },
    {
      icon: '🛞',
      title: 'Geheimer Reifentest',
      body: 'Ein Reifenlieferant lädt dein Team zu einem privaten Testtag ein (€0,7 Mio.). Das verbessert euer Reifenmanagement dauerhaft.',
      eventTag: 'TIRETEST',
      choices: [
        { id: 'TEST', label: 'Test fahren (-€0,7 Mio.)', hint: '+2 Reifen-Schonung' },
        { id: 'SKIP', label: 'Verzichten', hint: 'Keine Kosten' },
      ],
    },
  ];
  const tpl = templates[(round + seed) % templates.length];
  return {
    id: `ev-r${round}-${seed}`,
    round,
    resolved: false,
    ...tpl,
  };
}

export function createNewCareer(playerTeamId: string, raceLaps = 20): CareerState {
  const teams: CareerTeamState[] = TEAMS.map((t) => ({
    teamId: t.id,
    engine: Math.min(99, Math.max(68, t.carPerformance + (t.id.length % 3) - 1)),
    aero: Math.min(99, Math.max(68, t.carPerformance + ((t.carPerformance + 1) % 3) - 1)),
    chassis: Math.min(99, Math.max(68, t.carPerformance)),
    tireWearRating: t.tireWearRating,
    pitStopBaseSeconds: t.pitStopBaseSeconds,
    budgetM: t.carPerformance >= 89 ? 14.0 : t.carPerformance >= 80 ? 11.0 : 8.5,
    points: 0,
  }));

  const drivers: CareerDriverState[] = ALL_DRIVERS.map((d, idx) => {
    const isSeated = DRIVERS.some((s) => s.id === d.id);
    const salaryPerRaceM = Number((0.18 + Math.max(0, d.pace - 74) * 0.032).toFixed(2));
    return {
      driverId: d.id,
      teamId: isSeated ? d.teamId : null,
      salaryPerRaceM,
      contractSeasonsLeft: isSeated ? 1 + (idx % 3) : 0,
      buyoutM: isSeated ? Number((salaryPerRaceM * 4.5).toFixed(1)) : 0.4,
      morale: 78,
      points: 0,
    };
  });

  const playerTeam = teams.find((t) => t.teamId === playerTeamId)!;
  const playerPerf = getCareerTeamPerformance(playerTeam);
  const boardTargetPos = playerPerf >= 91 ? 2 : playerPerf >= 88 ? 4 : playerPerf >= 80 ? 6 : 8;

  const baseTeamData = getTeamById(playerTeamId);
  const sponsors: SponsorContract[] = [
    {
      id: 'init-title',
      sponsor: baseTeamData.sponsors[0],
      slot: 'TITLE',
      basePayPerRaceM: Number((1.3 * (playerPerf >= 89 ? 1.25 : 0.95)).toFixed(2)),
      bonusPayM: Number((0.9 * (playerPerf >= 89 ? 1.25 : 0.95)).toFixed(2)),
      objectiveType: playerPerf >= 89 ? 'PODIUM' : 'POINTS',
      objectiveLabel: playerPerf >= 89 ? 'Mind. 1 Fahrer auf dem Podium' : 'Mind. 1 Fahrer in den Punkten',
      racesRemaining: 6,
    },
    {
      id: 'init-sec',
      sponsor: baseTeamData.sponsors[1],
      slot: 'SECONDARY',
      basePayPerRaceM: Number((0.65 * (playerPerf >= 89 ? 1.2 : 0.95)).toFixed(2)),
      bonusPayM: Number((0.45 * (playerPerf >= 89 ? 1.2 : 0.95)).toFixed(2)),
      objectiveType: playerPerf >= 86 ? 'BOTH_POINTS' : 'POINTS',
      objectiveLabel: playerPerf >= 86 ? 'Beide Fahrer in den Punkten' : 'Mind. 1 Fahrer in den Punkten',
      racesRemaining: 4,
    },
  ];

  const sponsorOffers: SponsorContract[] = [
    makeSponsorOffer('o1', 'SECONDARY', playerPerf, 1),
    makeSponsorOffer('o2', 'SECONDARY', playerPerf, 3),
    makeSponsorOffer('o3', 'TITLE', playerPerf, 5),
  ];

  const inbox: InboxMessage[] = [
    {
      id: 'welcome-s1',
      round: 1,
      icon: '🏆',
      title: `Willkommen bei ${baseTeamData.name}!`,
      body: `Saison 1 beginnt in ${TRACKS[0].name}. Unser Saisonziel vom Vorstand: Platz ${boardTargetPos} oder besser in der Konstrukteurs-WM. Viel Erfolg!`,
      resolved: true,
    },
  ];

  return {
    version: 1,
    season: 1,
    currentRound: 1,
    calendarTrackIds: TRACKS.map((t) => t.id),
    playerTeamId,
    raceLaps,
    boardTargetPos,
    boardConfidence: 75,
    teams,
    drivers,
    activeProjects: [],
    sponsors,
    sponsorOffers,
    inbox,
    history: [],
    seasonFinished: false,
  };
}

export function startDevProject(career: CareerState, area: DevArea, risk: DevRisk): CareerState {
  if (career.activeProjects.length >= 2) return career;
  const spec = DEV_RISK_SPECS[risk];
  const playerTeam = career.teams.find((t) => t.teamId === career.playerTeamId);
  if (!playerTeam || playerTeam.budgetM < spec.costM) return career;

  const project: DevProject = {
    id: `dev-${area}-${Date.now()}`,
    area,
    title: `${DEV_AREA_META[area].label}-Paket (${spec.label})`,
    risk,
    costM: spec.costM,
    racesTotal: spec.races,
    racesRemaining: spec.races,
    expectedGain: area === 'PITCREW' ? spec.pitGainSec : spec.gain,
  };

  return {
    ...career,
    teams: career.teams.map((t) =>
      t.teamId === career.playerTeamId
        ? { ...t, budgetM: Number((t.budgetM - spec.costM).toFixed(2)) }
        : t
    ),
    activeProjects: [...career.activeProjects, project],
  };
}

export function signSponsorOffer(career: CareerState, offerId: string): CareerState {
  const offer = career.sponsorOffers.find((o) => o.id === offerId);
  if (!offer) return career;

  const hasTitle = career.sponsors.some((s) => s.slot === 'TITLE');
  const secCount = career.sponsors.filter((s) => s.slot === 'SECONDARY').length;
  if (offer.slot === 'TITLE' && hasTitle) return career;
  if (offer.slot === 'SECONDARY' && secCount >= 2) return career;

  const playerTeam = career.teams.find((t) => t.teamId === career.playerTeamId)!;
  const perf = getCareerTeamPerformance(playerTeam);
  const replacement = makeSponsorOffer(`rep-${Date.now()}`, offer.slot, perf, career.currentRound + career.sponsors.length + 2);

  return {
    ...career,
    sponsors: [...career.sponsors, offer],
    sponsorOffers: career.sponsorOffers.map((o) => (o.id === offerId ? replacement : o)),
  };
}

export function resolveInboxChoice(career: CareerState, messageId: string, choiceId: string): CareerState {
  const msg = career.inbox.find((m) => m.id === messageId);
  if (!msg || msg.resolved) return career;
  const choice = msg.choices?.find((c) => c.id === choiceId);
  if (!choice) return career;

  let teams = career.teams.map((t) => ({ ...t }));
  let drivers = career.drivers.map((d) => ({ ...d }));
  const pt = teams.find((t) => t.teamId === career.playerTeamId)!;

  if (msg.eventTag === 'WINDTUNNEL' && choiceId === 'BUY' && pt.budgetM >= 0.9) {
    pt.budgetM = Number((pt.budgetM - 0.9).toFixed(2));
    pt.aero = Math.min(99, pt.aero + 2);
  } else if (msg.eventTag === 'SHOWRUN') {
    if (choiceId === 'ACCEPT') {
      pt.budgetM = Number((pt.budgetM + 0.8).toFixed(2));
      drivers = drivers.map((d) =>
        d.teamId === career.playerTeamId ? { ...d, morale: Math.max(20, d.morale - 6) } : d
      );
    } else {
      drivers = drivers.map((d) =>
        d.teamId === career.playerTeamId ? { ...d, morale: Math.min(100, d.morale + 4) } : d
      );
    }
  } else if (msg.eventTag === 'PITCAMP' && choiceId === 'TRAIN' && pt.budgetM >= 0.6) {
    pt.budgetM = Number((pt.budgetM - 0.6).toFixed(2));
    pt.pitStopBaseSeconds = Number(Math.max(1.85, pt.pitStopBaseSeconds - 0.06).toFixed(2));
  } else if (msg.eventTag === 'TIRETEST' && choiceId === 'TEST' && pt.budgetM >= 0.7) {
    pt.budgetM = Number((pt.budgetM - 0.7).toFixed(2));
    pt.tireWearRating = Math.min(99, pt.tireWearRating + 2);
  }

  return {
    ...career,
    teams,
    drivers,
    inbox: career.inbox.map((m) =>
      m.id === messageId ? { ...m, resolved: true, chosenLabel: choice.label } : m
    ),
  };
}

export function renewDriverContract(career: CareerState, driverId: string): CareerState {
  const pt = career.teams.find((t) => t.teamId === career.playerTeamId);
  const drv = career.drivers.find((d) => d.driverId === driverId && d.teamId === career.playerTeamId);
  if (!pt || !drv || pt.budgetM < 0.5) return career;

  return {
    ...career,
    teams: career.teams.map((t) =>
      t.teamId === career.playerTeamId ? { ...t, budgetM: Number((t.budgetM - 0.5).toFixed(2)) } : t
    ),
    drivers: career.drivers.map((d) =>
      d.driverId === driverId
        ? { ...d, contractSeasonsLeft: d.contractSeasonsLeft + 2, morale: Math.min(100, d.morale + 10) }
        : d
    ),
  };
}

export function signTransferDriver(
  career: CareerState,
  replaceDriverId: string,
  newDriverId: string
): CareerState {
  const pt = career.teams.find((t) => t.teamId === career.playerTeamId);
  const oldDrv = career.drivers.find((d) => d.driverId === replaceDriverId && d.teamId === career.playerTeamId);
  const newDrv = career.drivers.find((d) => d.driverId === newDriverId && d.teamId !== career.playerTeamId);
  if (!pt || !oldDrv || !newDrv) return career;
  if (pt.budgetM < newDrv.buyoutM) return career;

  const previousTeamOfNew = newDrv.teamId;

  return {
    ...career,
    teams: career.teams.map((t) =>
      t.teamId === career.playerTeamId
        ? { ...t, budgetM: Number((t.budgetM - newDrv.buyoutM).toFixed(2)) }
        : t
    ),
    drivers: career.drivers.map((d) => {
      if (d.driverId === replaceDriverId) {
        return { ...d, teamId: previousTeamOfNew, contractSeasonsLeft: previousTeamOfNew ? 1 : 0 };
      }
      if (d.driverId === newDriverId) {
        return { ...d, teamId: career.playerTeamId, contractSeasonsLeft: 2, morale: 85 };
      }
      return d;
    }),
    inbox: [
      {
        id: `transfer-${Date.now()}`,
        round: career.currentRound,
        icon: '✍️',
        title: `Neuzugang: ${getDriverById(newDriverId).firstName} ${getDriverById(newDriverId).lastName}!`,
        body: `Transfer abgeschlossen (€${newDrv.buyoutM.toFixed(1)} Mio. Ablöse). ${getDriverById(newDriverId).code} ersetzt ${getDriverById(replaceDriverId).code} ab dem nächsten Rennen!`,
        resolved: true,
      },
      ...career.inbox,
    ],
  };
}

function checkObjective(type: SponsorObjectiveType, playerPositions: number[]): boolean {
  if (type === 'PODIUM') return playerPositions.some((p) => p <= 3);
  if (type === 'TOP6') return playerPositions.some((p) => p <= 6);
  if (type === 'POINTS') return playerPositions.some((p) => p <= 10);
  if (type === 'BOTH_POINTS') return playerPositions.length >= 2 && playerPositions.every((p) => p <= 10);
  return false;
}

export function applyRaceResultToCareer(career: CareerState, raceState: RaceState): CareerState {
  const ordered = [...raceState.cars].sort((a, b) => a.position - b.position);
  const track = getTrackById(raceState.trackId);

  const teams = career.teams.map((t) => ({ ...t }));
  const drivers = career.drivers.map((d) => ({ ...d }));
  const newInbox: InboxMessage[] = [];

  // 1. Award Championship Points
  const playerResults: Array<{ driverId: string; position: number; points: number }> = [];
  for (const car of ordered) {
    let pts = F1_POINTS[car.position - 1] ?? 0;
    if (car.driverId === raceState.fastestLapDriverId && car.position <= 10) {
      pts += 1;
    }
    const dState = drivers.find((d) => d.driverId === car.driverId);
    const tState = teams.find((t) => t.teamId === car.teamId);
    if (dState) dState.points += pts;
    if (tState) tState.points += pts;
    if (car.teamId === career.playerTeamId) {
      playerResults.push({ driverId: car.driverId, position: car.position, points: pts });
    }
  }

  // 2. Finances: Sponsors + Race Appearance - Salaries - Ops
  const playerTeam = teams.find((t) => t.teamId === career.playerTeamId)!;
  const playerPositions = playerResults.map((r) => r.position);
  let sponsorBaseTotal = 0;
  let sponsorBonusTotal = 0;
  const remainingSponsors: SponsorContract[] = [];
  let expiredCount = 0;

  for (const sp of career.sponsors) {
    sponsorBaseTotal += sp.basePayPerRaceM;
    if (checkObjective(sp.objectiveType, playerPositions)) {
      sponsorBonusTotal += sp.bonusPayM;
    }
    if (sp.racesRemaining > 1) {
      remainingSponsors.push({ ...sp, racesRemaining: sp.racesRemaining - 1 });
    } else {
      expiredCount += 1;
    }
  }

  const playerDrivers = drivers.filter((d) => d.teamId === career.playerTeamId);
  const salariesTotal = playerDrivers.reduce((s, d) => s + d.salaryPerRaceM, 0);
  const raceOpsCost = 0.65;
  const netFinanceM = Number((sponsorBaseTotal + sponsorBonusTotal - salariesTotal - raceOpsCost).toFixed(2));
  playerTeam.budgetM = Number((playerTeam.budgetM + netFinanceM).toFixed(2));

  // 3. Advance active Dev Projects
  const stillActiveProjects: DevProject[] = [];
  for (const proj of career.activeProjects) {
    if (proj.racesRemaining > 1) {
      stillActiveProjects.push({ ...proj, racesRemaining: proj.racesRemaining - 1 });
    } else {
      // Completed! Check risk outcome
      const riskFailed =
        proj.risk === 'RISKY' && ((career.currentRound * 17 + Math.round(raceState.raceTime)) % 4 === 0);
      const actualGain = riskFailed
        ? proj.area === 'PITCREW'
          ? 0.03
          : 1
        : proj.expectedGain;

      if (proj.area === 'ENGINE') playerTeam.engine = Math.min(99, playerTeam.engine + actualGain);
      if (proj.area === 'AERO') playerTeam.aero = Math.min(99, playerTeam.aero + actualGain);
      if (proj.area === 'CHASSIS') playerTeam.chassis = Math.min(99, playerTeam.chassis + actualGain);
      if (proj.area === 'TIRES') playerTeam.tireWearRating = Math.min(99, playerTeam.tireWearRating + actualGain);
      if (proj.area === 'PITCREW') {
        playerTeam.pitStopBaseSeconds = Number(
          Math.max(1.85, playerTeam.pitStopBaseSeconds - actualGain).toFixed(2)
        );
      }

      newInbox.push({
        id: `proj-done-${proj.id}`,
        round: career.currentRound,
        icon: riskFailed ? '😬' : '🚀',
        title: riskFailed ? `Rückschlag: ${proj.title}` : `Upgrade fertig: ${proj.title}!`,
        body: riskFailed
          ? `Das riskante Upgrade brachte leider nicht den erhofften Sprung (nur +${actualGain} statt +${proj.expectedGain}).`
          : `Stark! Dein Team verbessert ${DEV_AREA_META[proj.area].label} um ${proj.area === 'PITCREW' ? `-${actualGain}s` : `+${actualGain}`}.`,
        resolved: true,
      });
    }
  }

  // 4. AI Teams quietly develop over the season so field stays competitive
  for (const t of teams) {
    if (t.teamId === career.playerTeamId) continue;
    const roll = (career.currentRound * 31 + t.teamId.charCodeAt(0)) % 5;
    if (roll === 0) t.engine = Math.min(98, t.engine + 1);
    else if (roll === 1) t.aero = Math.min(98, t.aero + 1);
    else if (roll === 2) t.chassis = Math.min(98, t.chassis + 1);
  }

  // 5. Update Board Confidence
  const sortedTeams = [...teams].sort((a, b) => b.points - a.points);
  const currentKwmPos = sortedTeams.findIndex((t) => t.teamId === career.playerTeamId) + 1;
  const confDelta = currentKwmPos <= career.boardTargetPos ? 4 : -5;
  const boardConfidence = Math.max(10, Math.min(100, career.boardConfidence + confDelta));

  // 6. Race Summary Inbox + Next Inter-Race Event
  const bestPos = Math.min(...playerPositions);
  newInbox.unshift({
    id: `recap-r${career.currentRound}-${Date.now()}`,
    round: career.currentRound,
    icon: bestPos <= 3 ? '🏆' : '📊',
    title: `${track.flag} ${track.name}: Bilanz (${netFinanceM >= 0 ? '+' : ''}€${netFinanceM.toFixed(2)} Mio.)`,
    body: `Bestes Ergebnis: P${bestPos}. Sponsoren: +€${(sponsorBaseTotal + sponsorBonusTotal).toFixed(2)} Mio. (inkl. €${sponsorBonusTotal.toFixed(2)} Mio. Boni), Gehälter & Betrieb: -€${(salariesTotal + raceOpsCost).toFixed(2)} Mio.${expiredCount > 0 ? ` ${expiredCount} Sponsorenvertrag ausgelaufen!` : ''}`,
    resolved: true,
  });

  const isLastRound = career.currentRound >= career.calendarTrackIds.length;
  if (!isLastRound) {
    newInbox.unshift(generateInterRaceEvent(career.currentRound + 1, Math.round(raceState.raceTime)));
  }

  const winner = ordered[0];
  const historyEntry = {
    round: career.currentRound,
    trackId: raceState.trackId,
    winnerDriverId: winner.driverId,
    winnerTeamId: winner.teamId,
    playerResults,
    netFinanceM,
  };

  return {
    ...career,
    currentRound: isLastRound ? career.currentRound : career.currentRound + 1,
    seasonFinished: isLastRound,
    boardConfidence,
    teams,
    drivers,
    activeProjects: stillActiveProjects,
    sponsors: remainingSponsors,
    inbox: [...newInbox, ...career.inbox].slice(0, 20),
    history: [historyEntry, ...career.history],
  };
}

export function advanceToNextSeason(career: CareerState): CareerState {
  const sortedTeams = [...career.teams].sort((a, b) => b.points - a.points);
  const kwmPos = sortedTeams.findIndex((t) => t.teamId === career.playerTeamId) + 1;
  const prizeMoneyM = Math.max(4, 15 - kwmPos);

  const nextTeams = career.teams.map((t, idx) => {
    // Gentle off-season regulation shift so order can shuffle slightly
    const regShift = ((career.season * 7 + idx * 3) % 5) - 2;
    const isPlayer = t.teamId === career.playerTeamId;
    return {
      ...t,
      engine: Math.max(70, Math.min(98, t.engine - 1 + regShift)),
      aero: Math.max(70, Math.min(98, t.aero - 2 + regShift)),
      chassis: Math.max(70, Math.min(98, t.chassis - 1)),
      budgetM: Number((t.budgetM + (isPlayer ? prizeMoneyM : 8)).toFixed(2)),
      points: 0,
    };
  });

  const nextDrivers = career.drivers.map((d) => ({
    ...d,
    points: 0,
    contractSeasonsLeft: d.teamId ? Math.max(1, d.contractSeasonsLeft - 1) : 0,
  }));

  const pt = nextTeams.find((t) => t.teamId === career.playerTeamId)!;
  const perf = getCareerTeamPerformance(pt);
  const boardTargetPos = perf >= 91 ? 2 : perf >= 88 ? 4 : perf >= 80 ? 6 : 8;

  return {
    ...career,
    season: career.season + 1,
    currentRound: 1,
    seasonFinished: false,
    boardTargetPos,
    boardConfidence: Math.max(55, career.boardConfidence),
    teams: nextTeams,
    drivers: nextDrivers,
    history: [],
    inbox: [
      {
        id: `season-${career.season + 1}-start`,
        round: 1,
        icon: '🎉',
        title: `Saison ${career.season + 1} gestartet! (+€${prizeMoneyM} Mio. WM-Prämie)`,
        body: `Du hast Saison ${career.season} auf KWM-Platz ${kwmPos} abgeschlossen. Neues Vorstandsziel: Platz ${boardTargetPos} oder besser!`,
        resolved: true,
      },
    ],
  };
}
