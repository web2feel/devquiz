// Chooses which Claude model grades a question type. Pure, so it is unit-tested.
export const DEFAULT_MODEL = 'claude-sonnet-5-5';

/** Question types whose answers are short and checkable; a smaller model grades them well. */
export const LIGHT_TYPES = ['output', 'completion', 'short'];

export interface ModelConfig {
  main?: string;
  light?: string;
}

export function modelFor(type: string, cfg: ModelConfig): string {
  const main = cfg.main || DEFAULT_MODEL;
  return LIGHT_TYPES.includes(type) && cfg.light ? cfg.light : main;
}
