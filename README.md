# SANTA PANCADARIA — Fase 1: Cidade Neon

Beat 'em up / plataforma 2D para navegador estrelado por **Bruno** e **Miyuki**, feito com Phaser 3 + TypeScript + Vite.

Jogar: https://santa-pancadaria.vercel.app

## Controles

| Ação | Teclado | Toque (paisagem) |
| --- | --- | --- |
| Mover | A / D ou ← → | ◀ ▶ |
| Pular (altura variável) | ESPAÇO / W / ↑ | PULAR |
| Dash (com i-frames e cooldown) | SHIFT / L | DASH |
| Soco / combo (3 golpes) | J / Z | GOLPE |
| Especial (consome energia; sem energia vira golpe pesado/chute) | K / X | ESPEC. |
| Trocar Bruno ↔ Miyuki | T / Q | TROCAR |
| Reiniciar do checkpoint (após derrota/vitória) | R | botão na tela |
| Som liga/desliga | M | ícone no HUD |

No celular em retrato o jogo pede para girar o aparelho; em paisagem ele usa toda a largura da tela e exibe os controles virtuais com multi-toque.

## Desenvolvimento

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # tsc --noEmit + vite build → dist/
npm run preview    # serve o build em http://localhost:4173
npm run test:e2e   # Playwright (usa o preview automaticamente)
```

Para rodar os testes contra uma URL já publicada: `BASE_URL=https://santa-pancadaria.vercel.app npm run test:e2e`.
Se o Playwright não encontrar o Chromium, aponte `PW_CHROMIUM` para um binário do cache (`~/Library/Caches/ms-playwright/...`).

## Pipeline de arte

Toda a arte dos personagens vem das referências aprovadas em `art/reference/` (fundo quadriculado desenhado, **não** transparência real). O pipeline em `tools/` gera os assets finais em `public/assets/`:

```bash
python3 -m pip install pillow numpy scipy
python3 tools/sprite_pipeline.py debug   # art/work/debug_*.png com a segmentação dos quadros
python3 tools/sprite_export.py           # atlases Phaser (JSON hash + pivô nos pés) de Bruno e Miyuki
python3 tools/enemy_recolor.py           # inimigos e chefe por troca de paleta (técnica clássica de arcade)
python3 tools/build_world_art.py         # céu, skyline, fachadas neon, tiles, objetos de rua, itens e efeitos
```

Etapas do recorte: detecção dos níveis do xadrez por folha → candidatos de fundo (neutros, faixa de luminância) → preenchimento a partir da borda (protege cabelo, óculos e roupas claras) → remoção de túneis finos, de rótulos e resíduos → agrupamento 2D dos componentes em quadros → normalização de escala (altura em pé = 180 px) → pivô nos pés por quadro → empacotamento em atlas 2048 px.

## Estrutura

```
src/main.ts                     configuração do Phaser (largura lógica adaptativa, FIT, física arcade)
src/game/scenes/                Boot, Preload, Menu, City (fase), UI (HUD + toque), GameOver, Victory
src/game/entities/              Fighter (base), Player, Enemy, Boss, Projectile, Pickups
src/game/combat/                Hitbox, DamageSystem (janelas ativas, knockback, hitstop)
src/game/config/                CharacterStats (Bruno/Miyuki), EnemyConfig (4 classes + chefe)
src/game/world/                 LevelData (Fase 1), CityBuilder (parallax, chão, plataformas, props, chuva), Checkpoints
src/game/controls/InputManager  teclado + toque unificados, buffer de pulo, presses sub-frame
src/game/ui/TouchController     controles virtuais multi-toque
src/game/audio/AudioManager     efeitos e músicas sintetizados via WebAudio (sem amostras licenciadas)
src/game/fx/Effects             faíscas, poeira, anéis, rastros, texto flutuante, shake, hitstop
tools/                          pipeline de sprites e geração de cenário (Python/PIL)
tests/e2e/                      suíte Playwright (gameplay, chefe, mobile, resoluções, áudio)
```
