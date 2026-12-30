# What is DragDoll Solid?

DragDoll Solid is a thin and performant SolidJS wrapper for the [DragDoll](/) drag-and-drop system. It provides hook-style helpers that give you access to the full DragDoll API while leveraging Solid's fine-grained reactivity for excellent performance.

## Features

🎯 &nbsp; **Thin Wrapper**: Minimal overhead, direct access to vanilla DragDoll API.

🚀 &nbsp; **High Performance**: Leverages Solid's fine-grained reactivity with zero additional abstractions.

💪 &nbsp; **Type Safe**: Full TypeScript support with excellent type inference.

🍦 &nbsp; **Vanilla Underneath**: Full access to the underlying DragDoll API when you need it.

💝 &nbsp; **Free & Open Source**: 100% MIT licensed.

## Caveats

`useDraggable` omits the core [`container`](/draggable#container) option so that Solid keeps ownership of the source nodes. To display the drag outside a scroll container, enable [`dragPreview`](/solid/use-draggable#dragpreview) and render a [`<DragPreview>`](/solid/drag-preview). Use [`dragPreviewContainer`](/solid/use-draggable#dragpreviewcontainer) to choose where the proxies appear.
