/**
 * The card's loop: eight seconds of the room, scripted rather than random so the video is the same every
 * time it's drawn and frame 0 can stand in as the still. Frame 0 is a settled room (the latest commit
 * fully on the Mac), and the loop comes back to it, so the seam is quiet.
 *
 *   0.0s  typing, the commit on screen
 *   1.4s  the Mac blinks and the commit types out again while he leans in
 *   ~4.4s a pause, then a sip from the mug
 *   6.6s  a glance over his shoulder, back to the keys
 */
import type { SceneState } from '../room/scene';

export const FPS = 15;
export const LOOP_MS = 8000;
export const FRAMES = (LOOP_MS / 1000) * FPS;

/** Characters the Mac types for a commit: LATEST / COMMIT / the repo (seven characters at most). */
const typedTotal = (st: SceneState) => (st.commit ? 'LATEST COMMIT '.length + Math.min(7, st.commit.repo.length) : 60);

/** Sets the scene to time `t` (ms) of the loop. */
export function pose(st: SceneState, t: number) {
  st.t = t;
  st.ezzy = 'type';
  st.gaze = undefined;
  st.lean = false;
  st.typing = false;
  st.screenBlink = undefined;

  const blinkAt = 1400;
  const typeFrom = blinkAt + 140;
  const total = typedTotal(st);
  const perChar = Math.min(45, 2600 / total);
  const typeTo = typeFrom + total * perChar;

  if (st.commit) {
    st.typed = t < blinkAt || t >= typeTo ? 1e6 : Math.floor(Math.max(0, t - typeFrom) / perChar);
    if (t >= blinkAt && t < typeFrom) st.screenBlink = blinkAt;
    if (t >= typeFrom && t < typeTo) (st.lean = true), (st.typing = true);
  } else {
    // No commit to show: filler code scrolls while he types in bursts.
    st.typing = t % 2400 < 1600;
    st.typed = Math.floor(Math.min(t, 6400) / 110);
  }

  const sipFrom = Math.max(4400, typeTo + 500);
  if (t >= sipFrom && t < sipFrom + 1600) (st.ezzy = 'sip'), (st.typing = false);
  else if (t >= 6600 && t < 7500) (st.ezzy = 'glance'), (st.typing = false);
}
