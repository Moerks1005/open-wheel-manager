import React, { useEffect, useRef, useState } from 'react';
import {
  advanceToNextSeason,
  applyRaceResultToCareer,
  buildCareerRaceOverrides,
  createNewCareer,
  createQualifyingState,
  DRIVERS,
  evaluateDriverSetup,
  getTeamById,
  RaceSimulation,
  renewDriverContract,
  resolveInboxChoice,
  runQualifyingRound,
  signSponsorOffer,
  signTransferDriver,
  simulateFullRaceInstant,
  startDevProject,
  TEAMS,
  TRACKS,
  type CareerState,
  type CarSetup,
  type ErsMode,
  type PaceMode,
  type QualifyingState,
  type RaceState,
  type SetupFeedback,
  type TireCompound,
  type WeatherCondition,
} from '@owm/sim-core';
import { CareerHubScreen } from './components/CareerHubScreen';
import { PostRaceScreen } from './components/PostRaceScreen';
import { PracticeScreen } from './components/PracticeScreen';
import { QualifyingScreen } from './components/QualifyingScreen';
import { RaceScreen } from './components/RaceScreen';
import { TeamSelectScreen } from './components/TeamSelectScreen';

type AppScreen = 'SELECT' | 'CAREER_HUB' | 'PRACTICE' | 'QUALIFYING' | 'RACE' | 'RESULTS';

const CAREER_STORAGE_KEY = 'owm_career_save_v1';

function loadSavedCareer(): CareerState | null {
  try {
    const raw = localStorage.getItem(CAREER_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CareerState;
    if (parsed && parsed.version === 1 && parsed.playerTeamId && Array.isArray(parsed.teams)) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

function applyTeamTheme(teamId: string): void {
  const team = getTeamById(teamId);
  const root = document.documentElement;
  root.style.setProperty('--team-primary', team.primaryColor);
  root.style.setProperty('--team-secondary', team.secondaryColor);
  root.style.setProperty('--team-accent', team.accentColor);
  root.style.setProperty('--team-text-on-primary', team.textOnPrimary);

  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute('content', team.primaryColor);
  }
}

export const App: React.FC = () => {
  const [screen, setScreen] = useState<AppScreen>('SELECT');
  const [selectedTeamId, setSelectedTeamId] = useState<string>(TEAMS[0].id);
  const [selectedTrackId, setSelectedTrackId] = useState<string>(TRACKS[0].id);
  const [totalLaps, setTotalLaps] = useState<number>(20);
  const [startingCompounds, setStartingCompounds] = useState<Record<string, TireCompound>>(() => {
    const initial: Record<string, TireCompound> = {};
    for (const d of DRIVERS) {
      initial[d.id] = 'MEDIUM';
    }
    return initial;
  });

  // Career State (persisted automatically to localStorage)
  const [career, setCareer] = useState<CareerState | null>(() => loadSavedCareer());
  const [isInCareerSession, setIsInCareerSession] = useState<boolean>(false);

  // Practice & Setup state
  const [setups, setSetups] = useState<Record<string, CarSetup>>({});
  const [feedbacks, setFeedbacks] = useState<Record<string, SetupFeedback | null>>({});
  const [stintsLeft, setStintsLeft] = useState<Record<string, number>>({});

  // Qualifying state
  const [qualiState, setQualiState] = useState<QualifyingState | null>(null);
  const [qualiCompounds, setQualiCompounds] = useState<Record<string, TireCompound>>({});

  // Race state
  const simRef = useRef<RaceSimulation | null>(null);
  const [raceState, setRaceState] = useState<RaceState | null>(null);
  const [speed, setSpeed] = useState<number>(2);
  const [paused, setPaused] = useState<boolean>(false);

  const activeTeamId = isInCareerSession && career ? career.playerTeamId : selectedTeamId;
  const activeTrackId =
    isInCareerSession && career
      ? career.calendarTrackIds[Math.min(career.currentRound - 1, career.calendarTrackIds.length - 1)]
      : selectedTrackId;
  const activeLaps = isInCareerSession && career ? career.raceLaps : totalLaps;

  const activePlayerDriverIds: string[] =
    isInCareerSession && career
      ? career.drivers.filter((d) => d.teamId === career.playerTeamId).map((d) => d.driverId)
      : DRIVERS.filter((d) => d.teamId === selectedTeamId).map((d) => d.id);

  // Persist career automatically
  useEffect(() => {
    if (career) {
      try {
        localStorage.setItem(CAREER_STORAGE_KEY, JSON.stringify(career));
      } catch {
        // Ignore storage quota errors
      }
    }
  }, [career]);

  // Sync dynamic team color theme
  useEffect(() => {
    applyTeamTheme(activeTeamId);
  }, [activeTeamId]);

  const startNewCareer = () => {
    const fresh = createNewCareer(selectedTeamId, totalLaps);
    setCareer(fresh);
    setIsInCareerSession(true);
    setScreen('CAREER_HUB');
  };

  const continueSavedCareer = () => {
    if (!career) return;
    setSelectedTeamId(career.playerTeamId);
    setIsInCareerSession(true);
    setScreen('CAREER_HUB');
  };

  const initPracticeWeekend = (forCareer: boolean) => {
    setIsInCareerSession(forCareer);
    const driverIds =
      forCareer && career
        ? career.drivers.filter((d) => d.teamId === career.playerTeamId).map((d) => d.driverId)
        : DRIVERS.filter((d) => d.teamId === selectedTeamId).map((d) => d.id);

    const nextSetups: Record<string, CarSetup> = {};
    const nextFb: Record<string, SetupFeedback | null> = {};
    const nextStints: Record<string, number> = {};
    for (const id of driverIds) {
      nextSetups[id] = { wings: 50, suspension: 50, gearing: 50 };
      nextFb[id] = null;
      nextStints[id] = 3;
    }
    setSetups(nextSetups);
    setFeedbacks(nextFb);
    setStintsLeft(nextStints);
    setScreen('PRACTICE');
  };

  const handleRunPracticeStint = (driverId: string) => {
    const left = stintsLeft[driverId] ?? 0;
    if (left <= 0) return;
    const setup = setups[driverId] ?? { wings: 50, suspension: 50, gearing: 50 };
    const fb = evaluateDriverSetup(activeTrackId, driverId, setup);
    setFeedbacks((prev) => ({ ...prev, [driverId]: fb }));
    setStintsLeft((prev) => ({ ...prev, [driverId]: left - 1 }));
  };

  const getSetupBonusesMap = (): Record<string, number> => {
    const bonuses: Record<string, number> = {};
    for (const id of activePlayerDriverIds) {
      const fb = feedbacks[id];
      if (fb) {
        bonuses[id] = fb.lapBonusSeconds;
      } else {
        const setup = setups[id] ?? { wings: 50, suspension: 50, gearing: 50 };
        bonuses[id] = evaluateDriverSetup(activeTrackId, id, setup).lapBonusSeconds;
      }
    }
    return bonuses;
  };

  const startQualifying = () => {
    const overrides = isInCareerSession && career ? buildCareerRaceOverrides(career) : null;
    const q = createQualifyingState(
      activeTrackId,
      Date.now() % 1000000,
      overrides?.driverTeamOverrides
    );
    setQualiState(q);
    const defaultComp: TireCompound = q.weather === 'DRY' ? 'SOFT' : 'INTER';
    const nextQComps: Record<string, TireCompound> = {};
    for (const id of activePlayerDriverIds) {
      nextQComps[id] = defaultComp;
    }
    setQualiCompounds(nextQComps);
    setScreen('QUALIFYING');
  };

  const handleRunQualiRound = () => {
    if (!qualiState) return;
    const overrides = isInCareerSession && career ? buildCareerRaceOverrides(career) : null;
    const next = runQualifyingRound(
      qualiState,
      activeTeamId,
      qualiCompounds,
      getSetupBonusesMap(),
      Date.now() % 1000000,
      overrides?.teamOverrides
    );
    setQualiState(next);
  };

  const buildRaceConfig = (opts?: {
    forCareer?: boolean;
    gridOrder?: string[];
    setupBonuses?: Record<string, number>;
    initialWeather?: WeatherCondition;
  }) => {
    const useCareer = opts?.forCareer ?? isInCareerSession;
    const teamId = useCareer && career ? career.playerTeamId : selectedTeamId;
    const trackId =
      useCareer && career
        ? career.calendarTrackIds[Math.min(career.currentRound - 1, career.calendarTrackIds.length - 1)]
        : selectedTrackId;
    const laps = useCareer && career ? career.raceLaps : totalLaps;
    const overrides = useCareer && career ? buildCareerRaceOverrides(career) : null;
    const initialWeather: WeatherCondition = opts?.initialWeather ?? 'DRY';

    const compoundsToUse: Record<string, TireCompound> = { ...startingCompounds };
    if (initialWeather !== 'DRY') {
      const pIds =
        useCareer && career
          ? career.drivers.filter((d) => d.teamId === teamId).map((d) => d.driverId)
          : DRIVERS.filter((d) => d.teamId === teamId).map((d) => d.id);
      for (const id of pIds) {
        compoundsToUse[id] = initialWeather === 'HEAVY_RAIN' ? 'WET' : 'INTER';
      }
    }

    return {
      playerTeamId: teamId,
      trackId,
      totalLaps: laps,
      startingCompounds: compoundsToUse,
      gridOrder: opts?.gridOrder,
      setupBonuses: opts?.setupBonuses,
      initialWeather,
      teamOverrides: overrides?.teamOverrides,
      driverTeamOverrides: overrides?.driverTeamOverrides,
      seed: Date.now() % 1000000,
    };
  };

  const startNewRace = (opts?: {
    forCareer?: boolean;
    gridOrder?: string[];
    setupBonuses?: Record<string, number>;
    initialWeather?: WeatherCondition;
  }) => {
    if (opts?.forCareer !== undefined) setIsInCareerSession(opts.forCareer);
    const config = buildRaceConfig(opts);
    const sim = new RaceSimulation(config);
    sim.startRace();
    simRef.current = sim;
    setRaceState({ ...sim.getState() });
    setPaused(false);
    setSpeed(2);
    setScreen('RACE');
  };

  const runInstantQuickSim = (opts?: {
    forCareer?: boolean;
    gridOrder?: string[];
    setupBonuses?: Record<string, number>;
    initialWeather?: WeatherCondition;
  }) => {
    if (opts?.forCareer !== undefined) setIsInCareerSession(opts.forCareer);
    const config = buildRaceConfig(opts);
    const finishedState = simulateFullRaceInstant(config);
    simRef.current = null;
    setRaceState(finishedState);
    setScreen('RESULTS');
  };

  const fastForwardCurrentRace = () => {
    const sim = simRef.current;
    if (!sim) return;
    let guard = 0;
    while (sim.getState().status !== 'FINISHED' && guard < 20000) {
      sim.step(0.6);
      guard += 1;
    }
    const finalSt = sim.getState();
    setRaceState({
      ...finalSt,
      weather: { ...finalSt.weather },
      safetyCar: { ...finalSt.safetyCar },
      cars: finalSt.cars.map((c) => ({ ...c })),
      events: [...finalSt.events],
    });
    setScreen('RESULTS');
  };

  // Live animation loop
  useEffect(() => {
    if (screen !== 'RACE' || paused) return;

    let rafId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const elapsedSec = Math.min(0.1, (now - lastTs) / 1000);
      lastTs = now;

      const sim = simRef.current;
      if (sim) {
        const next = sim.step(elapsedSec * 2.5 * speed);
        setRaceState({
          ...next,
          weather: { ...next.weather },
          safetyCar: { ...next.safetyCar },
          cars: next.cars.map((c) => ({ ...c, stints: c.stints.map((s) => ({ ...s })) })),
          events: [...next.events],
        });
        if (next.status === 'FINISHED') {
          setScreen('RESULTS');
          return;
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [screen, paused, speed]);

  const handleReturnToCareerHq = () => {
    if (career && raceState) {
      const updated = applyRaceResultToCareer(career, raceState);
      setCareer(updated);
    }
    setScreen('CAREER_HUB');
  };

  const handleExportSave = () => {
    if (!career) return;
    const json = JSON.stringify(career);
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(json).then(() => {
        window.alert('Spielstand wurde in die Zwischenablage kopiert!');
      });
    } else {
      window.prompt('Spielstand-JSON kopieren:', json);
    }
  };

  const savedCareerSummary = career
    ? {
        teamName: getTeamById(career.playerTeamId).name,
        season: career.season,
        round: career.currentRound,
        totalRounds: career.calendarTrackIds.length,
      }
    : null;

  return (
    <div className="app-shell">
      {screen === 'SELECT' && (
        <TeamSelectScreen
          selectedTeamId={selectedTeamId}
          onSelectTeam={setSelectedTeamId}
          selectedTrackId={selectedTrackId}
          onSelectTrack={setSelectedTrackId}
          totalLaps={totalLaps}
          onChangeLaps={setTotalLaps}
          startingCompounds={startingCompounds}
          onChangeStartingCompound={(driverId, comp) =>
            setStartingCompounds((prev) => ({ ...prev, [driverId]: comp }))
          }
          savedCareerSummary={savedCareerSummary}
          onContinueCareer={continueSavedCareer}
          onStartNewCareer={startNewCareer}
          onStartWeekend={() => initPracticeWeekend(false)}
          onStartQuickRace={() => startNewRace({ forCareer: false })}
          onQuickSimStandalone={() => runInstantQuickSim({ forCareer: false })}
        />
      )}

      {screen === 'CAREER_HUB' && career && (
        <CareerHubScreen
          career={career}
          onStartWeekend={() => initPracticeWeekend(true)}
          onQuickSimRace={() => runInstantQuickSim({ forCareer: true })}
          onStartDev={(area, risk) => setCareer((c) => (c ? startDevProject(c, area, risk) : c))}
          onSignSponsor={(offerId) => setCareer((c) => (c ? signSponsorOffer(c, offerId) : c))}
          onResolveInbox={(msgId, chId) =>
            setCareer((c) => (c ? resolveInboxChoice(c, msgId, chId) : c))
          }
          onRenewDriver={(drvId) => setCareer((c) => (c ? renewDriverContract(c, drvId) : c))}
          onSignTransfer={(oldId, newId) =>
            setCareer((c) => (c ? signTransferDriver(c, oldId, newId) : c))
          }
          onAdvanceSeason={() => setCareer((c) => (c ? advanceToNextSeason(c) : c))}
          onExitToMenu={() => {
            setIsInCareerSession(false);
            setScreen('SELECT');
          }}
          onExportSave={handleExportSave}
        />
      )}

      {screen === 'PRACTICE' && (
        <PracticeScreen
          teamId={activeTeamId}
          trackId={activeTrackId}
          playerDriverIds={activePlayerDriverIds}
          setups={setups}
          feedbacks={feedbacks}
          stintsLeft={stintsLeft}
          onChangeSetup={(driverId, nextSetup) =>
            setSetups((prev) => ({ ...prev, [driverId]: nextSetup }))
          }
          onRunStint={handleRunPracticeStint}
          onCopyToTeammate={(fromId, toId) => {
            const src = setups[fromId];
            if (src) setSetups((prev) => ({ ...prev, [toId]: { ...src } }));
          }}
          onContinueToQualifying={startQualifying}
          onBack={() => setScreen(isInCareerSession ? 'CAREER_HUB' : 'SELECT')}
        />
      )}

      {screen === 'QUALIFYING' && qualiState && (
        <QualifyingScreen
          teamId={activeTeamId}
          playerDriverIds={activePlayerDriverIds}
          qualiState={qualiState}
          playerCompounds={qualiCompounds}
          onChangeCompound={(driverId, comp) =>
            setQualiCompounds((prev) => ({ ...prev, [driverId]: comp }))
          }
          onRunNextRound={handleRunQualiRound}
          onProceedToRace={() =>
            startNewRace({
              gridOrder: qualiState.entries.map((e) => e.driverId),
              setupBonuses: getSetupBonusesMap(),
              initialWeather: qualiState.weather,
            })
          }
          onQuickSimRace={() =>
            runInstantQuickSim({
              gridOrder: qualiState.entries.map((e) => e.driverId),
              setupBonuses: getSetupBonusesMap(),
              initialWeather: qualiState.weather,
            })
          }
        />
      )}

      {screen === 'RACE' && raceState && (
        <RaceScreen
          raceState={raceState}
          speed={speed}
          paused={paused}
          onSetSpeed={setSpeed}
          onTogglePause={() => setPaused((p) => !p)}
          onSetPace={(driverId: string, mode: PaceMode) => {
            simRef.current?.setDriverPace(driverId, mode);
            if (simRef.current) setRaceState({ ...simRef.current.getState() });
          }}
          onSetErs={(driverId: string, mode: ErsMode) => {
            simRef.current?.setDriverErs(driverId, mode);
            if (simRef.current) setRaceState({ ...simRef.current.getState() });
          }}
          onRequestPit={(driverId: string, compound: TireCompound) => {
            simRef.current?.requestPitStop(driverId, compound);
            if (simRef.current) setRaceState({ ...simRef.current.getState() });
          }}
          onCancelPit={(driverId: string) => {
            simRef.current?.cancelPitStop(driverId);
            if (simRef.current) setRaceState({ ...simRef.current.getState() });
          }}
          onFastForwardFinish={fastForwardCurrentRace}
          onExitRace={() => setScreen(isInCareerSession ? 'CAREER_HUB' : 'SELECT')}
        />
      )}

      {screen === 'RESULTS' && raceState && (
        <PostRaceScreen
          raceState={raceState}
          isCareerMode={isInCareerSession}
          onReturnToCareerHq={handleReturnToCareerHq}
          onRematch={() => startNewRace({ forCareer: false })}
          onChangeTeam={() => setScreen('SELECT')}
        />
      )}
    </div>
  );
};
