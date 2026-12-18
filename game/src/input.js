// Mouse and keyboard input, translated into plain intents the main
// state machine understands. Hit-testing lives with the layout in
// render.js; this file only normalises coordinates and keys.
export function attachInput(canvas, handlers) {
  function toGameCoords(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height),
    };
  }

  canvas.addEventListener('pointermove', (event) => {
    const { x, y } = toGameCoords(event);
    handlers.onHover(x, y);
  });
  canvas.addEventListener('pointerdown', (event) => {
    const { x, y } = toGameCoords(event);
    handlers.onClick(x, y);
  });
  canvas.addEventListener('pointerleave', () => handlers.onHover(-1, -1));

  window.addEventListener('keydown', (event) => {
    const key = event.key;
    if (['ArrowLeft', 'ArrowRight', ' '].includes(key)) event.preventDefault();
    handlers.onKey(key);
  });
}
