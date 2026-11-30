import React, { useEffect, useRef, useState } from 'react';
import {
  DRIVERS,
  getTeamById,
  RaceSimulation,
  TEAMS,
  type ErsMode,
  type PaceMode,
  type RaceState,
  type TireCompound,
} from '@owm/sim-core';
import { PostRaceScreen } from './components/PostRaceScreen';
import { RaceScreen } from './components/RaceScreen';
import { TeamSelectScreen } from './components/TeamSelectScreen';

type AppScreen = 'SELECT' | 'RACE' | 'RESULTS';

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
  const [totalLaps, setTotalLaps] = useState<number>(20);
  const [startingCompounds, setStartingCompounds] = useState<Record<string, TireCompound>>(() => {
    const initial: Record<string, TireCompound> = {};
    for (const d of DRIVERS) {
      initial[d.id] = 'MEDIUM';
    }
    return initial;
  });

  const simRef = useRef<RaceSimulation | null>(null);
  const [raceState, setRaceState] = useState<RaceState | null>(null);
  const [speed, setSpeed] = useState<number>(2);
  const [paused, setPaused] = useState<boolean>(false);

  // Sync dynamic team color theme to root CSS variables
  useEffect(() => {
    applyTeamTheme(selectedTeamId);
  }, [selectedTeamId]);

  const startNewRace = () => {
    const sim = new RaceSimulation({
      playerTeamId: selectedTeamId,
      totalLaps,
      startingCompounds,
      seed: Date.now() % 1000000,
    });
    sim.startRace();
    simRef.current = sim;
    setRaceState({ ...sim.getState() });
    setPaused(false);
    setSpeed(2);
    setScreen('RACE');
  };

  // Fixed-rate animation loop for smooth 2D racing
  useEffect(() => {
    if (screen !== 'RACE' || paused) return;

    let rafId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const elapsedSec = Math.min(0.1, (now - lastTs) / 1000);
      lastTs = now;

      const sim = simRef.current;
      if (sim) {
        // Base time scale: 1x = 2.5 sim seconds per real second so a 20-lap race feels brisk & exciting on mobile!
        const next = sim.step(elapsedSec * 2.5 * speed);
        setRaceState({ ...next, cars: next.cars.map((c) => ({ ...c })), events: [...next.events] });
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
          totalLaps={totalLaps}
          onChangeLaps={setTotalLaps}
          startingCompounds={startingCompounds}
          onChangeStartingCompound={(driverId, comp) =>
            setStartingCompounds((prev) => ({ ...prev, [driverId]: comp }))
          }
          onStartRace={startNewRace}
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
          onRematch={startNewRace}
          onChangeTeam={() => setScreen('SELECT')}
        />
      )}
    </div>
  );
};
