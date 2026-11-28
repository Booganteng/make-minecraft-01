// The valley's clock: how far through a day or night the run is, how dark the sky is, where the sun
// and moon hang, and the word the HUD shows. Pure arithmetic on elapsed seconds.
import { CYCLE, DAY, NIGHT, VIEW } from './config.js';

const DAWN = 9;
const DUSK = 13;

export function cycleInfo(clock) {
  const c = ((clock % CYCLE) + CYCLE) % CYCLE;
  const isNight = c >= DAY;
  let darkness;
  if (c < DAWN) darkness = 1 - c / DAWN;
  else if (c < DAY - DUSK) darkness = 0;
  else if (c < DAY) darkness = (c - (DAY - DUSK)) / DUSK;
  else darkness = 1;

  let label;
  if (c < DAWN) label = 'Dawn';
  else if (c < DAY * 0.55) label = 'Morning';
  else if (c < DAY - DUSK) label = 'Afternoon';
  else if (c < DAY) label = 'Dusk';
  else if (c < CYCLE - 8) label = 'Night';
  else label = 'Late night';

  const dayProgress = Math.min(1, c / DAY);
  const nightProgress = isNight ? (c - DAY) / NIGHT : 0;
  const phaseProgress = isNight ? nightProgress : dayProgress;
  const p = phaseProgress;
  const arcX = VIEW.width * (0.12 + p * 0.76);
  const arcY = VIEW.height * 0.5 - Math.sin(Math.PI * p) * VIEW.height * 0.42;
  const secondsLeft = isNight ? CYCLE - c : DAY - c;

  return {
    timeOfCycle: c,
    isNight,
    darkness,
    light: 1 - darkness,
    /** How far through the current day or night, 0 to 1; the HUD clock reads this. */
    phaseProgress,
    label,
    secondsLeft,
    sun: { x: arcX, y: arcY },
    moon: { x: arcX, y: arcY },
    dayIndex: Math.floor(clock / CYCLE) + 1,
  };
}

/** A short clock for the HUD: the phase and the seconds it has left. */
export function formatPhase(info) {
  const s = Math.max(0, Math.ceil(info.secondsLeft));
  return `${info.label} ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
