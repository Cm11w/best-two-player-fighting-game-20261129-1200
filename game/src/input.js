// Ember Clash — keyboard and mouse input.
// One clear job: turn raw keys and clicks into per-fighter intents
// (move, jump, crouch, block, attack) plus menu actions, with a short
// input buffer so a press a few frames early still comes out.
export const BUFFER_FRAMES = 8; // an attack pressed this early still fires

// Player 1: A/D move, W jump, S crouch, F jab, G kick, H special.
// Player 2: arrows move/jump/crouch, J jab, K kick, L special.
export const BINDINGS = [
  {
    left: 'KeyA', right: 'KeyD', up: 'KeyW', down: 'KeyS',
    jab: 'KeyF', kick: 'KeyG', special: 'KeyH', taunt: 'KeyT',
  },
  {
    left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown',
    jab: 'KeyJ', kick: 'KeyK', special: 'KeyL', taunt: 'Slash',
  },
];

export class Input {
  constructor() {
    this.keys = new Set(); // codes held down right now
    this.pressed = new Set(); // codes pressed since the last poll
    this.buffered = [[], []]; // per-player attack queue: {move, framesLeft}
    this.mouse = { x: 0, y: 0, clicked: false };
    this.onKeyDown = (event) => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(event.code)) {
        event.preventDefault();
      }
      if (!event.repeat) {
        this.keys.add(event.code);
        this.pressed.add(event.code);
      }
    };
    this.onKeyUp = (event) => this.keys.delete(event.code);
    this.onMouseMove = (event) => {
      const rect = event.target.getBoundingClientRect();
      this.mouse.x = (event.clientX - rect.left) * (1280 / rect.width);
      this.mouse.y = (event.clientY - rect.top) * (720 / rect.height);
    };
    this.onMouseDown = (event) => {
      this.onMouseMove(event);
      this.mouse.clicked = true;
    };
  }

  attach(canvas) {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    canvas.addEventListener('mousemove', this.onMouseMove);
    canvas.addEventListener('mousedown', this.onMouseDown);
  }

  /** Held directions for player `index`, resolved against the opponent. */
  intent(index, facing) {
    const b = BINDINGS[index];
    const toward = facing === 1 ? 'right' : 'left';
    const away = facing === 1 ? 'left' : 'right';
    const held = (code) => this.keys.has(code);
    return {
      toward: held(b[toward]),
      away: held(b[away]),
      jump: this.pressed.has(b.up),
      crouch: held(b.down),
      block: held(b[away]),
      lowBlock: held(b[away]) && held(b.down),
    };
  }

  /** Attack presses for player `index`, oldest first, then cleared. */
  attacks(index) {
    const b = BINDINGS[index];
    const out = [];
    if (this.pressed.has(b.jab)) out.push('jab');
    if (this.pressed.has(b.kick)) out.push('kick');
    if (this.pressed.has(b.special)) out.push('special');
    if (this.pressed.has(b.taunt)) out.push('taunt');
    return out;
  }

  /** Queue an attack press so it still fires a few frames later. */
  bufferAttack(index, move) {
    this.buffered[index].push({ move, framesLeft: BUFFER_FRAMES });
  }

  /** Attacks whose buffer is still alive, oldest first. */
  takeBuffered(index) {
    const queue = this.buffered[index];
    const ready = [];
    for (const item of queue) {
      item.framesLeft -= 1;
      if (item.framesLeft >= 0) ready.push(item.move);
    }
    this.buffered[index] = queue.filter((item) => item.framesLeft > 0);
    return ready;
  }

  /** Menu keys pressed since the last poll. */
  menuKeys() {
    const out = {
      enter: this.pressed.has('Enter') || this.pressed.has('Space'),
      one: this.pressed.has('Digit1'),
      two: this.pressed.has('Digit2'),
      rematch: this.pressed.has('KeyR'),
      pause: this.pressed.has('KeyP') || this.pressed.has('Escape'),
      mute: this.pressed.has('KeyM'),
    };
    return out;
  }

  /** A mouse click since the last poll, in canvas coordinates. */
  takeClick() {
    if (!this.mouse.clicked) return null;
    this.mouse.clicked = false;
    return { x: this.mouse.x, y: this.mouse.y };
  }

  /** Call once per frame, after the game has read this frame's presses. */
  endFrame() {
    this.pressed.clear();
  }
}
