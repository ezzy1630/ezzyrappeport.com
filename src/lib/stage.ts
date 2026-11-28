/**
 * Where a project stands, shown as a small paper tag beside its name.
 * Each value must be backed by a checked fact (see the project's `status` and links).
 */
export const STAGES = ['shipped', 'in-use', 'in-development', 'prototype', 'paused', 'first-place'] as const;
export type Stage = (typeof STAGES)[number];

export const STAGE_LABEL: Record<Stage, string> = {
  shipped: 'Shipped',
  'in-use': 'In use',
  'in-development': 'In development',
  prototype: 'Prototype',
  paused: 'Paused',
  'first-place': 'Won 1st',
};
