import React, { useEffect, useRef, useState } from 'react';
import {
  createQualifyingState,
  DRIVERS,
  evaluateDriverSetup,
  getTeamById,
  RaceSimulation,
  runQualifyingRound,
  TEAMS,
  TRACKS,
  type CarSetup,
  type ErsMode,
  type PaceMode,
  type QualifyingState,
  type RaceState,
  type SetupFeedback,
  type TireCompound,
  type WeatherCondition,
} from '@owm/sim-core';
import { PostRaceScreen } from './components/PostRaceScreen';
import { PracticeScreen } from './components/PracticeScreen';
import { QualifyingScreen } from './components/QualifyingScreen';
import { RaceScreen } from './components/RaceScreen';
import { TeamSelectScreen } from './components/TeamSelectScreen';

type AppScreen = 'SELECT' | 'PRACTICE' | 'QUALIFYING' | 'RACE' | 'RESULTS';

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

  useEffect(() => {
    applyTeamTheme(selectedTeamId);
  }, [selectedTeamId]);

  const initPracticeWeekend = () => {
    const teamDrivers = DRIVERS.filter((d) => d.teamId === selectedTeamId);
    const nextSetups: Record<string, CarSetup> = {};
    const nextFb: Record<string, SetupFeedback | null> = {};
    const nextStints: Record<string, number> = {};
    for (const d of teamDrivers) {
      nextSetups[d.id] = { wings: 50, suspension: 50, gearing: 50 };
      nextFb[d.id] = null;
      nextStints[d.id] = 3;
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
    const fb = evaluateDriverSetup(selectedTrackId, driverId, setup);
    setFeedbacks((prev) => ({ ...prev, [driverId]: fb }));
    setStintsLeft((prev) => ({ ...prev, [driverId]: left - 1 }));
  };

  const getSetupBonusesMap = (): Record<string, number> => {
    const bonuses: Record<string, number> = {};
    const teamDrivers = DRIVERS.filter((d) => d.teamId === selectedTeamId);
    for (const d of teamDrivers) {
      const fb = feedbacks[d.id];
      if (fb) {
        bonuses[d.id] = fb.lapBonusSeconds;
      } else {
        const setup = setups[d.id] ?? { wings: 50, suspension: 50, gearing: 50 };
        bonuses[d.id] = evaluateDriverSetup(selectedTrackId, d.id, setup).lapBonusSeconds;
      }
    }
    return bonuses;
  };

  const startQualifying = () => {
    const q = createQualifyingState(selectedTrackId, Date.now() % 1000000);
    setQualiState(q);
    const defaultComp: TireCompound = q.weather === 'DRY' ? 'SOFT' : 'INTER';
    const nextQComps: Record<string, TireCompound> = {};
    for (const d of DRIVERS.filter((x) => x.teamId === selectedTeamId)) {
      nextQComps[d.id] = defaultComp;
    }
    setQualiCompounds(nextQComps);
    setScreen('QUALIFYING');
  };

  const handleRunQualiRound = () => {
    if (!qualiState) return;
    const next = runQualifyingRound(
      qualiState,
      selectedTeamId,
      qualiCompounds,
      getSetupBonusesMap(),
      Date.now() % 1000000
    );
    setQualiState(next);
  };

  const startNewRace = (opts?: {
    gridOrder?: string[];
    setupBonuses?: Record<string, number>;
    initialWeather?: WeatherCondition;
  }) => {
    const initialWeather: WeatherCondition = opts?.initialWeather ?? 'DRY';
    const compoundsToUse: Record<string, TireCompound> = { ...startingCompounds };
    if (initialWeather !== 'DRY') {
      for (const d of DRIVERS.filter((x) => x.teamId === selectedTeamId)) {
        compoundsToUse[d.id] = initialWeather === 'HEAVY_RAIN' ? 'WET' : 'INTER';
      }
    }

    const sim = new RaceSimulation({
      playerTeamId: selectedTeamId,
      trackId: selectedTrackId,
      totalLaps,
      startingCompounds: compoundsToUse,
      gridOrder: opts?.gridOrder,
      setupBonuses: opts?.setupBonuses,
      initialWeather,
      seed: Date.now() % 1000000,
    });
    sim.startRace();
    simRef.current = sim;
    setRaceState({ ...sim.getState() });
    setPaused(false);
    setSpeed(2);
    setScreen('RACE');
  };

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

  const handleSetPace = (driverId: string, mode: PaceMode) => {
    simRef.current?.setDriverPace(driverId, mode);
    if (simRef.current) setRaceState({ ...simRef.current.getState() });
  };

  const handleSetErs = (driverId: string, mode: ErsMode) => {
    simRef.current?.setDriverErs(driverId, mode);
    if (simRef.current) setRaceState({ ...simRef.current.getState() });
  };

  const handleRequestPit = (driverId: string, compound: TireCompound) => {
    simRef.current?.requestPitStop(driverId, compound);
    if (simRef.current) setRaceState({ ...simRef.current.getState() });
  };

  const handleCancelPit = (driverId: string) => {
    simRef.current?.cancelPitStop(driverId);
    if (simRef.current) setRaceState({ ...simRef.current.getState() });
  };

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
          onStartWeekend={initPracticeWeekend}
          onStartQuickRace={() => startNewRace()}
        />
      )}

      {screen === 'PRACTICE' && (
        <PracticeScreen
          teamId={selectedTeamId}
          trackId={selectedTrackId}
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
          onBack={() => setScreen('SELECT')}
        />
      )}

      {screen === 'QUALIFYING' && qualiState && (
        <QualifyingScreen
          teamId={selectedTeamId}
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
        />
      )}

      {screen === 'RACE' && raceState && (
        <RaceScreen
          raceState={raceState}
          speed={speed}
          paused={paused}
          onSetSpeed={setSpeed}
          onTogglePause={() => setPaused((p) => !p)}
          onSetPace={handleSetPace}
          onSetErs={handleSetErs}
          onRequestPit={handleRequestPit}
          onCancelPit={handleCancelPit}
          onExitRace={() => setScreen('SELECT')}
        />
      )}

      {screen === 'RESULTS' && raceState && (
        <PostRaceScreen
          raceState={raceState}
          onRematch={() => startNewRace()}
          onChangeTeam={() => setScreen('SELECT')}
        />
      )}
    </div>
  );
};
