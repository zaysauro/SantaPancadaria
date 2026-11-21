export type WeaponKind = 'cano' | 'taco' | 'garrafa' | 'placa';

export interface WeaponStats { kind: WeaponKind; name: string; frame: string; damage: number; reach: number; durability: number; throwDamage: number; breaksOnThrow: boolean; swingSfx: 'heavy' | 'kick' }

export const WEAPONS: Record<WeaponKind, WeaponStats> = {
  cano: { kind: 'cano', name: 'Cano', frame: 'weapon_cano', damage: 14, reach: 34, durability: 8, throwDamage: 16, breaksOnThrow: false, swingSfx: 'heavy' },
  taco: { kind: 'taco', name: 'Taco', frame: 'weapon_taco', damage: 18, reach: 40, durability: 6, throwDamage: 18, breaksOnThrow: false, swingSfx: 'heavy' },
  garrafa: { kind: 'garrafa', name: 'Garrafa', frame: 'weapon_garrafa', damage: 10, reach: 16, durability: 3, throwDamage: 14, breaksOnThrow: true, swingSfx: 'kick' },
  placa: { kind: 'placa', name: 'Placa', frame: 'weapon_placa', damage: 16, reach: 30, durability: 5, throwDamage: 15, breaksOnThrow: false, swingSfx: 'heavy' },
};
