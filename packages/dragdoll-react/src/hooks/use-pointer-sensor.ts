import type { PointerSensorEvents, PointerSensorSettings } from 'dragdoll/sensors/pointer';
import { PointerSensor, PointerSensorDefaultSettings } from 'dragdoll/sensors/pointer';
import { useRef, useState } from 'react';
import { getSensorSettingsChanges } from '../utils/get-sensor-settings-changes.js';
import { useCallbackStable } from './use-callback-stable.js';
import { useIsomorphicLayoutEffect } from './use-isomorphic-layout-effect.js';
import { useMemoStable } from './use-memo-stable.js';
import { useSensorCallback } from './use-sensor-callback.js';

export interface UsePointerSensorSettings<
  E extends PointerSensorEvents = PointerSensorEvents,
> extends Partial<PointerSensorSettings> {
  onStart?: (e: E['start']) => void;
  onMove?: (e: E['move']) => void;
  onCancel?: (e: E['cancel']) => void;
  onEnd?: (e: E['end']) => void;
  onDestroy?: (e: E['destroy']) => void;
}

export function usePointerSensor<E extends PointerSensorEvents = PointerSensorEvents>(
  settings?: UsePointerSensorSettings<E>,
  element?: Element | Window,
) {
  const { onStart, onMove, onCancel, onEnd, onDestroy } = settings || {};

  const [sensor, setSensor] = useState<PointerSensor<E> | null>(null);

  const sensorRef = useRef<PointerSensor<E> | null>(sensor);

  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const appliedSettingsRef = useRef(settings);

  useSensorCallback(sensor, 'start', onStart);
  useSensorCallback(sensor, 'move', onMove);
  useSensorCallback(sensor, 'cancel', onCancel);
  useSensorCallback(sensor, 'end', onEnd);
  useSensorCallback(sensor, 'destroy', onDestroy);

  // Helper function to create a new pointer sensor or update the
  // existing sensor's element if it already exists.
  const createSensor = useCallbackStable((node: Element | Window) => {
    const currentSensor = sensorRef.current;
    if (currentSensor) {
      currentSensor.updateElement(node);
      return;
    }

    const newSensor = new PointerSensor<E>(node, settingsRef.current);
    appliedSettingsRef.current = settingsRef.current;
    sensorRef.current = newSensor;
    setSensor(newSensor);
  }, []);

  // Helper function to destroy the pointer sensor.
  const destroySensor = useCallbackStable(() => {
    const currentSensor = sensorRef.current;
    if (!currentSensor) return;
    currentSensor.destroy();
    sensorRef.current = null;
    setSensor(null);
  }, []);

  // Ref callback for the pointer sensor element if user does not
  // provide an explicit element.
  const setRef = useCallbackStable(
    (node: Element | null) => {
      // If user provides an explicit element, do not create a new pointer
      // sensor.
      if (element !== undefined) return;

      // Destroy the pointer sensor if the node is null.
      if (node === null) {
        destroySensor();
        return;
      }

      // Otherwise, create a new pointer sensor or update the
      // existing sensor's element if it already exists.
      createSensor(node);
    },
    [element, createSensor, destroySensor],
  );

  // Handle explicit element change.
  useIsomorphicLayoutEffect(() => {
    if (element === undefined) return;
    createSensor(element);
    return destroySensor;
  }, [element, createSensor, destroySensor]);

  // Apply only changes since construction or the last settings update.
  useIsomorphicLayoutEffect(() => {
    const current = sensorRef.current;
    if (!current) return;
    const changes = getSensorSettingsChanges(
      PointerSensorDefaultSettings,
      appliedSettingsRef.current,
      settings,
    );
    appliedSettingsRef.current = settings;
    if (changes) current.updateSettings(changes);
  }, [settings]);

  return useMemoStable(() => {
    return [sensor, setRef] as const;
  }, [sensor, setRef]);
}
