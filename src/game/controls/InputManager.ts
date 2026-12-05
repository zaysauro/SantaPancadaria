import Phaser from 'phaser';

export type Action = 'left' | 'right' | 'up' | 'down' | 'jump' | 'dash' | 'attack' | 'special' | 'switch' | 'restart' | 'mute' | 'pause';

/**
 * Unified input: keyboard (A/D/arrows, SPACE, SHIFT, J, K, T, R, M) plus a virtual
 * touch state written by the on-screen controller. `justPressed` is edge-triggered
 * per frame so touch and keyboard behave identically and never double-fire.
 */
export class InputManager {
  private keys: Record<string, Phaser.Input.Keyboard.Key[]> = {};
  private touch: Record<Action, boolean> = { left: false, right: false, up: false, down: false, jump: false, dash: false, attack: false, special: false, switch: false, restart: false, mute: false, pause: false };
  private prev: Record<Action, boolean> = { ...this.touch };
  private cur: Record<Action, boolean> = { ...this.touch };
  /** Buffered presses (ms timestamps) so taps slightly before landing still register. */
  private buffer: Partial<Record<Action, number>> = {};
  /** Latched presses: a key/touch that goes down and up inside one frame still counts. */
  private pending: Record<Action, boolean> = { left: false, right: false, up: false, down: false, jump: false, dash: false, attack: false, special: false, switch: false, restart: false, mute: false, pause: false };
  enabled = true;

  constructor(private scene: Phaser.Scene) {
    const kb = scene.input.keyboard!;
    const K = Phaser.Input.Keyboard.KeyCodes;
    const add = (a: Action, codes: number[]) => {
      this.keys[a] = codes.map(c => kb.addKey(c, false));
      for (const k of this.keys[a]) k.on('down', () => { this.pending[a] = true; });
    };
    add('left', [K.A, K.LEFT]);
    add('right', [K.D, K.RIGHT]);
    add('up', [K.W, K.UP]);
    add('down', [K.S, K.DOWN]);
    add('jump', [K.SPACE]);
    add('dash', [K.SHIFT, K.L]);
    add('attack', [K.J, K.Z]);
    add('special', [K.K, K.X]);
    add('switch', [K.T, K.Q]);
    add('restart', [K.R]);
    add('mute', [K.M]);
    add('pause', [K.P, K.ESC]);
    kb.addCapture([K.SPACE, K.LEFT, K.RIGHT, K.UP, K.DOWN, K.SHIFT]);
  }

  /** Called by the touch controller. */
  setTouch(action: Action, down: boolean) { this.touch[action] = down; if (down) this.pending[action] = true; }

  /** Must be called once per frame before reading. */
  update(now: number) {
    for (const a of Object.keys(this.cur) as Action[]) {
      this.prev[a] = this.cur[a];
      const keyDown = (this.keys[a] ?? []).some(k => k.isDown);
      const latched = this.pending[a] && !this.prev[a];
      this.pending[a] = false;
      this.cur[a] = this.enabled && (keyDown || this.touch[a] || latched);
      if (this.cur[a] && !this.prev[a]) this.buffer[a] = now;
    }
  }

  isDown(a: Action) { return this.cur[a]; }
  justPressed(a: Action) { return this.cur[a] && !this.prev[a]; }
  justReleased(a: Action) { return !this.cur[a] && this.prev[a]; }
  /** True if the action was pressed within the last `ms` milliseconds; consumes it. */
  consumeBuffered(a: Action, now: number, ms = 120) {
    const t = this.buffer[a];
    if (t !== undefined && now - t <= ms) { delete this.buffer[a]; return true; }
    return false;
  }
  /** True if pressed within the last `ms` without consuming it. */
  peekBuffered(a: Action, now: number, ms = 120) { const t = this.buffer[a]; return t !== undefined && now - t <= ms; }
  clearBuffer(a: Action) { delete this.buffer[a]; }
  axis() { return (this.cur.right ? 1 : 0) - (this.cur.left ? 1 : 0); }
  /** +1 = towards the camera (down the screen). */
  axisY() { return (this.cur.down ? 1 : 0) - (this.cur.up ? 1 : 0); }
}
