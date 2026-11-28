import { grid } from '../gfx.ts';

/** The Mac: an all-in-one with a white chin and an aluminum stand. 36×32. Screen is (2,2) 32×20. */
export const IMAC = grid([
  'k'.repeat(36),
  'k' + 'm'.repeat(33) + 'pk',
  ...Array.from({ length: 20 }, () => 'km' + 'k'.repeat(32) + 'pk'),
  'k' + 'm'.repeat(33) + 'pk',
  'kP' + 'p'.repeat(33) + 'k',
  'kP' + 'p'.repeat(33) + 'k',
  'k' + 'P'.repeat(34) + 'k',
  'k'.repeat(36),
  '..............kmmPk',
  '..............kmmPk',
  '.............kmmmPk',
  '.............kmmmPk',
  '...........kkkkkkkkkkk',
  '...........kPPmmmmmmmk',
  '...........kkkkkkkkkkk',
]);
export const SCREEN = { x: 2, y: 2, w: 32, h: 20 } as const;

/** Keyboard, seen almost edge-on. 22×4. */
export const KEYBOARD = grid([
  '.kkkkkkkkkkkkkkkkkkkk',
  'kpPpPpPpPpPpPpPpPpPpk',
  'kPPPPPPPPPPPPPPPPPPPPk',
  '.kkkkkkkkkkkkkkkkkkkk',
]);

/** Pendant lamp shade. 17×8. Bulb glow is drawn by the scene. */
export const PENDANT = grid([
  '.......kmk',
  '......kkkkk',
  '....kkGGGGGkk',
  '..kkGGGGGGGgGkk',
  '.kGGGGGGGGGGGgGk',
  'kGGGGGGGGGGGGGgGk',
  'kkkkkkkkkkkkkkkkk',
  '......kLLLLk',
]);

/** A small trailing plant in a pot. 12×14. */
export const PLANT = grid([
  '...g..gg',
  '..gGg.gGg.g',
  '.gGgGggGgGg',
  'gGgGgGgGgGgg',
  '.GgGkkkkkGgG',
  '..Gkqqqqqk.g',
  '.g.koooOOk..',
  '.G.koooOOk.g',
  '...koooOOk.G',
  '....kkkkk..g',
  '...........G',
  '...........g',
]);

/** A succulent for the window sill. 9×7. */
export const SUCCULENT = grid([
  '..g.g.g',
  '.gGgGgGg',
  'gGgGgGgGg',
  '.kkkkkkk',
  '.kqqqqOk',
  '.koooOOk',
  '..kkkkk',
]);

/** Two plain books. 9×16. */
export const BOOKS = grid([
  '.....kkkk',
  'kkkk.kGGk',
  'krrk.kGGk',
  'krrkkGGGk',
  'krrkkGgGk',
  'kpprkGgGk',
  'krrkkGGGk',
  'krrkkGGGk',
  'krrkkGGGk',
  'krrkkGgGk',
  'krrkkGgGk',
  'kpprkGGGk',
  'krrkkGGGk',
  'krrkkGGGk',
  'kkkkkkkkk',
]);

/** A faucet. 9×10. */
export const FAUCET = grid([
  '..kkkkk',
  '.kmmmmmk',
  'kmkkkkmk',
  'kmk..kmk',
  'kk...kmk',
  '.....kmk',
  '....kkmkk',
  '...kmmmmmk',
  '...kkkkkkk',
]);
