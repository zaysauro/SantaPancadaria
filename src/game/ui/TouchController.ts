import Phaser from 'phaser';
import type { Action, InputManager } from '../controls/InputManager';

interface Btn { action: Action; zone: Phaser.GameObjects.Zone; bg: Phaser.GameObjects.Arc | Phaser.GameObjects.Rectangle; label: Phaser.GameObjects.Text; pointers: Set<number> }

/**
 * On-screen controls for phones/tablets. Each button tracks the pointer ids
 * pressing it (multi-touch), supports sliding between the left/right pad
 * halves, and releases cleanly on pointerup/pointerout/cancel so nothing sticks.
 */
export class TouchController {
  private buttons: Btn[] = [];
  readonly container: Phaser.GameObjects.Container;

  constructor(private scene: Phaser.Scene, private input: InputManager) {
    this.container = scene.add.container(0, 0).setDepth(1000).setScrollFactor(0);
    const H = scene.scale.height, W = scene.scale.width;
    const pad = 16;
    // left: directional pad
    this.rect('left', pad + 44, H - 78, 76, 96, '◀', 0x1a2a55);
    this.rect('right', pad + 44 + 84, H - 78, 76, 96, '▶', 0x1a2a55);
    // right: action cluster
    this.circle('attack', W - pad - 54, H - 62, 42, 'GOLPE', 0x7c205e);
    this.circle('special', W - pad - 146, H - 62, 42, 'ESPEC.', 0x7c205e);
    this.circle('jump', W - pad - 100, H - 146, 42, 'PULAR', 0x1f4d8a);
    this.circle('dash', W - pad - 196, H - 136, 34, 'DASH', 0x1f4d8a);
    this.circle('switch', W - pad - 36, H - 150, 30, 'TROCAR', 0x3b2a6b);
    scene.input.on('pointerup', (p: Phaser.Input.Pointer) => this.release(p.id));
    scene.input.on('pointerupoutside', (p: Phaser.Input.Pointer) => this.release(p.id));
    scene.input.on('gameout', () => this.releaseAll());
    scene.game.events.on(Phaser.Core.Events.BLUR, () => this.releaseAll());
    scene.input.on('pointermove', (p: Phaser.Input.Pointer) => this.slide(p));
  }

  private make(action: Action, zone: Phaser.GameObjects.Zone, bg: Phaser.GameObjects.Arc | Phaser.GameObjects.Rectangle, label: Phaser.GameObjects.Text) {
    const btn: Btn = { action, zone, bg, label, pointers: new Set() };
    zone.setInteractive();
    zone.on('pointerdown', (p: Phaser.Input.Pointer) => this.press(btn, p.id));
    zone.on('pointerover', (p: Phaser.Input.Pointer) => { if (p.isDown && (action === 'left' || action === 'right')) this.press(btn, p.id); });
    zone.on('pointerout', (p: Phaser.Input.Pointer) => { if (action === 'left' || action === 'right') this.unpress(btn, p.id); });
    this.buttons.push(btn);
    this.container.add([bg, label, zone]);
  }

  private rect(action: Action, x: number, y: number, w: number, h: number, text: string, color: number) {
    const bg = this.scene.add.rectangle(x, y, w, h, color, 0.55).setStrokeStyle(2, 0x87d6f5, 0.8);
    const label = this.scene.add.text(x, y, text, { fontFamily: 'Arial, sans-serif', fontSize: '30px', color: '#ffffff' }).setOrigin(0.5);
    const zone = this.scene.add.zone(x, y, w + 14, h + 14);
    this.make(action, zone, bg, label);
  }
  private circle(action: Action, x: number, y: number, r: number, text: string, color: number) {
    const bg = this.scene.add.circle(x, y, r, color, 0.6).setStrokeStyle(2, 0xff86c3, 0.85);
    const label = this.scene.add.text(x, y, text, { fontFamily: '"Arial Black", Arial, sans-serif', fontSize: r > 36 ? '13px' : '11px', color: '#ffffff' }).setOrigin(0.5);
    const zone = this.scene.add.zone(x, y, r * 2 + 16, r * 2 + 16);
    this.make(action, zone, bg, label);
  }

  private press(b: Btn, id: number) {
    b.pointers.add(id);
    this.input.setTouch(b.action, true);
    b.bg.setAlpha(1); b.bg.setScale(1.08);
  }
  private unpress(b: Btn, id: number) {
    b.pointers.delete(id);
    if (b.pointers.size === 0) { this.input.setTouch(b.action, false); b.bg.setAlpha(0.6); b.bg.setScale(1); }
  }
  private release(id: number) { for (const b of this.buttons) this.unpress(b, id); }
  private releaseAll() { for (const b of this.buttons) { b.pointers.clear(); this.input.setTouch(b.action, false); b.bg.setAlpha(0.6).setScale(1); } }
  private slide(p: Phaser.Input.Pointer) {
    if (!p.isDown) return;
    for (const b of this.buttons) {
      if (b.action !== 'left' && b.action !== 'right') continue;
      const inside = b.zone.getBounds().contains(p.x, p.y);
      if (inside && !b.pointers.has(p.id) && (p.y > this.scene.scale.height - 170)) this.press(b, p.id);
      if (!inside && b.pointers.has(p.id)) this.unpress(b, p.id);
    }
  }
  setVisible(v: boolean) { this.container.setVisible(v); }
  destroy() { this.releaseAll(); this.container.destroy(); }
}
