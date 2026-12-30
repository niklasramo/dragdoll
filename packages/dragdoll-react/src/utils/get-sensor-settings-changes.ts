import { areConfigsEqual } from './are-configs-equal.js';

// Only core options need updating. Event callbacks have their own hooks.
export function getSensorSettingsChanges<T extends object>(
  defaults: T,
  previous: Partial<T> | undefined,
  next: Partial<T> | undefined,
) {
  if (previous === next) return;
  let changes: Partial<T> | undefined;
  for (const key in defaults) {
    const value = next?.[key] ?? defaults[key];
    if (!areConfigsEqual(previous?.[key] ?? defaults[key], value)) {
      if (!changes) changes = {};
      changes[key] = value;
    }
  }
  return changes;
}
