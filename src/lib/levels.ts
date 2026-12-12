// The only place that reads the module-id range: Mid modules are 101–120, Senior are 1–20.
export type Level = 'mid' | 'senior';

export const LEVELS: Level[] = ['senior', 'mid'];
export const LEVEL_LABEL: Record<Level, string> = { senior: 'Senior', mid: 'Mid' };
export const MID_OFFSET = 100;
const COUNT = 20;

export function levelOf(id: number): Level {
  return id > MID_OFFSET ? 'mid' : 'senior';
}

export function displayNumber(id: number): number {
  return levelOf(id) === 'mid' ? id - MID_OFFSET : id;
}

export function isValidModuleId(id: number): boolean {
  if (!Number.isInteger(id)) return false;
  return (id >= 1 && id <= COUNT) || (id > MID_OFFSET && id <= MID_OFFSET + COUNT);
}

export function parseLevel(v: string | null | undefined): Level {
  return v === 'mid' ? 'mid' : 'senior';
}
