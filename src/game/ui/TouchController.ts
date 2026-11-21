import Phaser from 'phaser';
import type { Action, InputManager } from '../controls/InputManager';

interface Btn { action: Action; zone: Phaser.GameObjects.Zone; bg: Phaser.GameObjects.Arc; label: Phaser.GameObjects.Text; pointers: Set<number> }

/**
 * On-screen controls for phones/tablets: an 8-direction virtual stick on the
 * left (tracks its own pointer, supports sliding) and action buttons on the
 * right. Every control tracks pointer ids so multi-touch works and nothing
 * sticks after a finger leaves the screen.
 */
export class TouchController {
  private buttons: Btn[] = [];
  readonly container: Phaser.GameObjects.Container;
  private stickBase: Phaser.GameObjects.Arc;
  private stickKnob: Phaser.GameObjects.Arc;
  private stickZone: Phaser.GameObjects.Zone;
  private stickPointer: number | null = null;
  private stickCenter = { x: 0, y: 0 };
  private readonly R = 58;

  constructor(private scene: Phaser.Scene, private input: InputManager) {
    this.container = scene.add.container(0, 0).setDepth(1000).setScrollFactor(0);
    const H = scene.scale.height, W = scene.scale.width;
    const pad = 22;
    this.stickCenter = { x: pad + 90, y: H - 100 };
    this.stickBase = scene.add.circle(this.stickCenter.x, this.stickCenter.y, this.R + 14, 0x1a2a55, 0.45).setStrokeStyle(2, 0x87d6f5, 0.7);
    this.stickKnob = scene.add.circle(this.stickCenter.x, this.stickCenter.y, 30, 0x87d6f5, 0.6).setStrokeStyle(2, 0xffffff, 0.8);
    this.stickZone = scene.add.zone(this.stickCenter.x, this.stickCenter.y, 260, 220).setInteractive();
    this.container.add([this.stickBase, this.stickKnob, this.stickZone]);
    this.stickZone.on('pointerdown', (p: Phaser.Input.Pointer) => { if (this.stickPointer === null) { this.stickPointer = p.id; this.moveStick(p); } });
    scene.input.on('pointermove', (p: Phaser.Input.Pointer) => { if (p.id === this.stickPointer) this.moveStick(p); });
    this.circle('attack', W - pad - 54, H - 62, 42, 'GOLPE', 0x7c205e);
    this.circle('special', W - pad - 146, H - 62, 42, 'ESPEC.', 0x7c205e);
    this.circle('jump', W - pad - 100, H - 148, 40, 'PULAR', 0x1f4d8a);
    this.circle('dash', W - pad - 196, H - 138, 34, 'ESQUIVA', 0x1f4d8a);
    this.circle('switch', W - pad - 36, H - 150, 30, 'TROCAR', 0x3b2a6b);
    this.circle('pause', W - 44, 150, 22, 'II', 0x222a44);
    scene.input.on('pointerup', (p: Phaser.Input.Pointer) => this.release(p.id));
    scene.input.on('pointerupoutside', (p: Phaser.Input.Pointer) => this.release(p.id));
    scene.input.on('gameout', () => this.releaseAll());
    scene.game.events.on(Phaser.Core.Events.BLUR, () => this.releaseAll());
  }

  private moveStick(p: Phaser.Input.Pointer) {
    const dx = p.x - this.stickCenter.x, dy = p.y - this.stickCenter.y;
    const d = Math.hypot(dx, dy);
    const k = d > this.R ? this.R / d : 1;
    this.stickKnob.setPosition(this.stickCenter.x + dx * k, this.stickCenter.y + dy * k);
    const dead = 14;
    this.input.setTouch('left', dx < -dead && Math.abs(dx) > Math.abs(dy) * 0.4);
    this.input.setTouch('right', dx > dead && Math.abs(dx) > Math.abs(dy) * 0.4);
    this.input.setTouch('up', dy < -dead && Math.abs(dy) > Math.abs(dx) * 0.4);
    this.input.setTouch('down', dy > dead && Math.abs(dy) > Math.abs(dx) * 0.4);
  }
  private resetStick() {
    this.stickPointer = null;
    this.stickKnob.setPosition(this.stickCenter.x, this.stickCenter.y);
    for (const a of ['left', 'right', 'up', 'down'] as Action[]) this.input.setTouch(a, false);
  }

  private circle(action: Action, x: number, y: number, r: number, text: string, color: number) {
    const bg = this.scene.add.circle(x, y, r, color, 0.6).setStrokeStyle(2, 0xff86c3, 0.85);
    const label = this.scene.add.text(x, y, text, { fontFamily: '"Arial Black", Arial, sans-serif', fontSize: r > 36 ? '13px' : '10px', color: '#ffffff' }).setOrigin(0.5);
    const zone = this.scene.add.zone(x, y, r * 2 + 16, r * 2 + 16).setInteractive();
    const btn: Btn = { action, zone, bg, label, pointers: new Set() };
    zone.on('pointerdown', (p: Phaser.Input.Pointer) => { btn.pointers.add(p.id); this.input.setTouch(action, true); bg.setAlpha(1).setScale(1.08); });
    this.buttons.push(btn);
    this.container.add([bg, label, zone]);
  }

  private release(id: number) {
    if (id === this.stickPointer) this.resetStick();
    for (const b of this.buttons) { b.pointers.delete(id); if (b.pointers.size === 0) { this.input.setTouch(b.action, false); b.bg.setAlpha(0.6).setScale(1); } }
  }
  private releaseAll() { this.resetStick(); for (const b of this.buttons) { b.pointers.clear(); this.input.setTouch(b.action, false); b.bg.setAlpha(0.6).setScale(1); } }
  setVisible(v: boolean) { this.container.setVisible(v); }
  destroy() { this.releaseAll(); this.container.destroy(); }
}
