// input.js -- keyboard and mouse for Neon Nova Pinball. The module owns
// no game state: it translates keys and pointer presses into the hooks
// main.js passes in, and tracks which flippers are held so the game loop
// can read them every frame.
//
// Controls:
//   Left flipper  - Left Arrow or Z, or a press on the left half
//   Right flipper - Right Arrow or /, or a press on the right half
//   Launch        - hold Space to charge, release to fire (or press the lane)
//   Start / restart - Space on the title screen, R anywhere
//   Pause         - P      Mute - M

export function attachInput(canvas, hooks) {
  const held = { left: false, right: false };
  const pointerFlippers = new Map();

  function pressLeft(down) {
    if (held.left === down) return;
    held.left = down;
    if (down) hooks.onFlipperDown('left');
    else hooks.onFlipperUp('left');
  }

  function pressRight(down) {
    if (held.right === down) return;
    held.right = down;
    if (down) hooks.onFlipperDown('right');
    else hooks.onFlipperUp('right');
  }

  function canvasX(event) {
    const rect = canvas.getBoundingClientRect();
    return ((event.clientX - rect.left) / rect.width) * 1280;
  }

  function onKeyDown(event) {
    if (event.repeat) {
      if (event.code === 'Space') event.preventDefault();
      return;
    }
    switch (event.code) {
      case 'ArrowLeft':
      case 'KeyZ':
        event.preventDefault();
        pressLeft(true);
        break;
      case 'ArrowRight':
      case 'Slash':
        event.preventDefault();
        pressRight(true);
        break;
      case 'Space':
        event.preventDefault();
        hooks.onSpaceDown();
        break;
      case 'KeyR':
        hooks.onRestart();
        break;
      case 'KeyP':
        hooks.onPause();
        break;
      case 'KeyM':
        hooks.onMute();
        break;
      default:
        break;
    }
  }

  function onKeyUp(event) {
    switch (event.code) {
      case 'ArrowLeft':
      case 'KeyZ':
        pressLeft(false);
        break;
      case 'ArrowRight':
      case 'Slash':
        pressRight(false);
        break;
      case 'Space':
        event.preventDefault();
        hooks.onSpaceUp();
        break;
      default:
        break;
    }
  }

  function onPointerDown(event) {
    const x = canvasX(event);
    hooks.onPointerDown(x);
    // A press on the table halves works the flippers, so a mouse-only
    // player can still play; the lane press is for charging the plunger.
    if (x < 640) {
      pointerFlippers.set(event.pointerId, 'left');
      pressLeft(true);
    } else {
      pointerFlippers.set(event.pointerId, 'right');
      pressRight(true);
    }
    event.preventDefault();
  }

  function onPointerUp(event) {
    const side = pointerFlippers.get(event.pointerId);
    hooks.onPointerUp();
    if (!side) return;
    pointerFlippers.delete(event.pointerId);
    if (side === 'left') pressLeft(false);
    else pressRight(false);
  }

  function onBlur() {
    pressLeft(false);
    pressRight(false);
    hooks.onBlur();
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);
  window.addEventListener('blur', onBlur);

  return {
    get left() { return held.left; },
    get right() { return held.right; },
  };
}
