// Keyboard and mouse, kept boring on purpose: held keys, one-shot presses,
// and a mouse position in canvas coordinates for aiming a satchel swing.

export function createInput(canvas) {
  const held = new Set();
  const pressed = new Set();
  const mouse = { x: 640, y: 360, down: false, clicked: false };

  window.addEventListener("keydown", (event) => {
    const key = event.key.toLowerCase();
    if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) event.preventDefault();
    if (!held.has(key)) pressed.add(key);
    held.add(key);
  });
  window.addEventListener("keyup", (event) => held.delete(event.key.toLowerCase()));
  window.addEventListener("blur", () => held.clear());

  canvas.addEventListener("mousemove", (event) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = ((event.clientX - rect.left) / rect.width) * canvas.width;
    mouse.y = ((event.clientY - rect.top) / rect.height) * canvas.height;
  });
  canvas.addEventListener("mousedown", () => { mouse.down = true; mouse.clicked = true; });
  window.addEventListener("mouseup", () => { mouse.down = false; });

  return {
    mouse,
    axis() {
      let x = 0;
      let y = 0;
      if (held.has("a") || held.has("arrowleft")) x -= 1;
      if (held.has("d") || held.has("arrowright")) x += 1;
      if (held.has("w") || held.has("arrowup")) y -= 1;
      if (held.has("s") || held.has("arrowdown")) y += 1;
      const length = Math.hypot(x, y) || 1;
      return { x: x / length, y: y / length, moving: x !== 0 || y !== 0 };
    },
    sprinting: () => held.has("shift"),
    wasPressed(key) {
      if (!pressed.has(key)) return false;
      pressed.delete(key);
      return true;
    },
    takeClick() {
      const clicked = mouse.clicked;
      mouse.clicked = false;
      return clicked;
    },
    endFrame() { pressed.clear(); },
  };
}
