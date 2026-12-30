# What is DragDoll React?

DragDoll React is a thin and performant React (18+) wrapper for the [DragDoll](/) drag-and-drop system. It provides React hooks that give you access to the full DragDoll API while minimizing re-renders and maintaining excellent performance.

## Features

🎯 &nbsp; **Thin Wrapper**: Minimal overhead, direct access to vanilla DragDoll API.

🚀 &nbsp; **High Performance**: Optimized with stable references and minimal re-renders.

💪 &nbsp; **Type Safe**: Full TypeScript support with excellent type inference.

🍦 &nbsp; **Vanilla Underneath**: Full access to the underlying DragDoll API when you need it.

💝 &nbsp; **Free & Open Source**: 100% MIT licensed.

## Caveats

`useDraggable` omits the core [`container`](/draggable#container) option so that React keeps ownership of the source nodes. To display the drag outside a scroll container, enable [`dragPreview`](/react/use-draggable#dragpreview) and render a [`<DragPreview>`](/react/drag-preview). Use [`dragPreviewContainer`](/react/use-draggable#dragpreviewcontainer) to choose where the proxies appear.
