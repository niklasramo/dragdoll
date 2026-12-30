// Sensor updates are partial. Restore defaults for options that disappeared
// from the reactive settings object.
export function resolveSensorSettings<T extends object>(
  defaults: T,
  options: Partial<T> | undefined,
): T {
  const result = { ...defaults };
  for (const key in defaults) {
    result[key] = options?.[key] ?? defaults[key];
  }
  return result;
}
