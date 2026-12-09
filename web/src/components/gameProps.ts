import type { Sfx } from '../hooks/useSound.ts';

/** Shared contract for the non-grid mini-games (balance / pattern / logic). */
export interface GameProps<C> {
  challenge: C;
  avatar: string;
  sfx: Sfx;
  /** Stops any currently speaking narration (e.g. the instant the player solves the puzzle). */
  stopSpeech: () => void;
  /** Called on every wrong try (feeds the adaptive engine, never punishes the child). */
  onWrong: () => void;
  /** Called once the puzzle is solved; `wrong` = number of wrong tries before solving. */
  onComplete: (wrong: number) => void;
}
