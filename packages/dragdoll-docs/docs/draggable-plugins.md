[Draggable](/draggable) →

# Draggable Plugins

Draggable has a very simple plugin system, which allows you to extend the default functionality. Plugins are added to a Draggable instance via [`use`](/draggable#use) method, one by one, preferably at the same time when instantiating the Draggable.

Note that you can't remove a plugin from a Draggable instance and can't add a plugin with the same name twice. If your plugin depends on a specific version of a specific plugin you need to do the checking manually yourself during plugin instantiation and e.g. throw an error if conditions are not met. All the plugins are added to [`draggable.plugins`](/draggable#plugins) property, which you can use to do such checking.

Let's build an example plugin, which logs draggable events based on options we provide it:

```ts
import { Draggable, type DraggablePluginMap } from 'dragdoll/draggable';
import { KeyboardSensor } from 'dragdoll/sensors/keyboard';
import type { Sensor } from 'dragdoll/sensors';

const DRAGGABLE_EVENTS = [
  'preparestart',
  'start',
  'preparemove',
  'move',
  'end',
  'destroy',
] as const;

type LoggerPluginOptions = {
  events?: (typeof DRAGGABLE_EVENTS)[number][];
};

// The actual plugin is wrapped in a function via which we can pass user
// options to the plugin.
function loggerPlugin({ events = [] }: LoggerPluginOptions = {}) {
  return <S extends Sensor, P extends DraggablePluginMap>(draggable: Draggable<S, P>) => {
    const logger = { name: 'logger', version: '1.0.0' } as const;

    for (const event of events) {
      draggable.on(event, () => console.log(event, draggable.id));
    }

    // Expose the plugin while retaining the types of earlier plugins.
    Object.assign(draggable.plugins, { logger });
    return draggable as Draggable<S, P & { logger: typeof logger }>;
  };
}

// Now let's put the plugin to use.
const element = document.querySelector('.draggable') as HTMLElement;
const keyboardSensor = new KeyboardSensor(element);
const draggable = new Draggable([keyboardSensor], {
  elements: () => [element],
}).use(loggerPlugin({ events: ['start', 'end'] }));

// You can also access the logger plugin instance any time you want.
console.log(draggable.plugins.logger.name);
```
