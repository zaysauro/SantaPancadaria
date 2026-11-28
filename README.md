# SANTA PANCADARIA

Beat 'em up arcade 2D de rolagem lateral para navegador, estrelado por **Bruno** e **Miyuki**. Cinco fases, cinco chefes, movimentação em profundidade no estilo Captain Commando / Final Fight. Phaser 3 + TypeScript + Vite.

Jogar: https://santa-pancadaria.vercel.app

## Controles

| Ação | Teclado | Toque (paisagem) |
| --- | --- | --- |
| Andar / avançar e recuar | A / D ou ← → | joystick virtual |
| Profundidade (subir e descer na rua) | W / S ou ↑ ↓ | joystick virtual |
| Pular (altura variável) | ESPAÇO | PULAR |
| Esquiva / dash com invulnerabilidade | SHIFT / L | ESQUIVA |
| Golpe / combo (3 golpes; perto de uma arma no chão: pegar) | J / Z | GOLPE |
| Especial (consome energia); com arma na mão: arremesso; sem energia: golpe forte | K / X | ESPEC. |
| Trocar Bruno ↔ Miyuki | T / Q | TROCAR |
| Pausa | P / ESC | II |
| Som liga/desliga | M | ícone no HUD |

Correr e apertar J dá um golpe de investida; J no ar dá um golpe aéreo.

## As fases

1. **Centro da Cidade** — chuva, letreiros, carros, ponto de ônibus. Chefe: Dom Neon.
2. **Distrito Industrial** — galpões, containers, empilhadeira, vapor e faíscas. Chefe: Ferrugem (arremessa tambores).
3. **Bairro Subterrâneo** — estação de metrô; o trem passa pela borda da plataforma e atinge quem ficar lá. Chefe: Faísca (ágil, arremessa placas).
4. **Distrito do Entretenimento** — bares, telões, motos, mesas. Chefe: MC Blitz (chama capangas).
5. **Complexo do Caos** — fortaleza, câmeras, alarmes. Chefe: Comandante, em duas etapas.

Cada fase tem ondas de combate com bloqueio da câmera, mini-chefe, objetos destrutíveis (caixas, tambores, máquinas de refrigerante, mesas, servidores…) que soltam comida, moedas e armas (cano, taco, garrafa, placa), além de itens de energia e vidas extras.

## Desenvolvimento

```bash
npm install
npm run dev        # http://localhost:5173  (atalho: ?stage=3&hero=miyuki abre direto uma fase)
npm run build      # tsc --noEmit + vite build → dist/
npm run preview    # serve o build em http://localhost:4173
npm run test:e2e   # Playwright (usa o preview automaticamente); tests/e2e/demo.spec.ts grava vídeos
npm run art        # regenera sprites, inimigos e cenários (Python 3 + Pillow/numpy/scipy)
```

Para testar uma URL publicada: `BASE_URL=https://santa-pancadaria.vercel.app npm run test:e2e`. Se o Playwright não encontrar o Chromium, aponte `PW_CHROMIUM` para um binário do cache em `~/Library/Caches/ms-playwright/`.

## Arquitetura

```
src/main.ts                         Phaser (largura lógica adaptativa, FIT, sem física arcade: cinemática própria)
src/game/scenes/                    Boot, Preload, Menu (seleção de herói e fase), Stage (fase genérica), UI (HUD + toque),
                                    Pause, GameOver (continue), StageClear (placar e próxima fase), Ending
src/game/entities/Fighter.ts        base x/z/h: profundidade, altura, gravidade, sombra, pivô nos pés
src/game/entities/Player.ts         8 direções, combos, especial, arma na mão, arremesso, vidas
src/game/entities/Enemy.ts          IA: alinhar na faixa, pedir vaga de ataque, flanquear, recuar, arremessar
src/game/entities/Boss.ts           chefe orientado a dados: etapas (barras), fases, tabela de golpes por distância
src/game/entities/Destructible.ts   objetos quebráveis com destroços e drops
src/game/entities/{Projectile,Pickups,Weapons}.ts
src/game/combat/Hitbox.ts           volumes de golpe em (x, profundidade, altura) e teste de acerto
src/game/combat/DamageSystem.ts     janelas ativas, knockback, hitstop, faíscas
src/game/config/                    CharacterStats, EnemyConfig, BossConfig, Weapons
src/game/world/StageDefs.ts         as cinco fases (ondas, props, itens, armas, eventos, chefe)
src/game/world/StageBuilder.ts      céu, skyline, fachadas, piso, primeiro plano, props, chuva/vapor/trem/alarmes
src/game/world/ArenaDirector.ts     ondas, bloqueio da arena, vagas de ataque, GO
src/game/audio/AudioManager.ts      efeitos e 7 trilhas sintetizados por WebAudio
tools/                              pipeline de sprites (recorte do xadrez, atlas, pivôs), recolor de inimigos, arte dos cenários
tests/e2e/                          Playwright: gameplay (22 testes) e vídeos de demonstração (5)
```

## Pipeline de arte

Os personagens vêm das referências aprovadas em `art/reference/` (fundo xadrez desenhado, sem alpha). `tools/sprite_pipeline.py` + `sprite_export.py` recortam, normalizam a escala e geram atlases com pivô nos pés. Inimigos e chefes são variações de paleta dos heróis (`tools/enemy_recolor.py`).

**Cenários pintados (IA local).** Os fundos das cinco fases são pintados pelo ComfyUI instalado nesta máquina (checkpoint SDXL RealVisXL), sem serviços externos:

```bash
python3 tools/ai_backdrops.py            # por tema: skyline (txt2img), fachadas frontais (img2img guiado pela
                                         # parede procedural de art/work/ai/guides) e textura de piso fotográfica
python3 tools/ai_assemble.py centro industrial metro entretenimento complexo
                                         # emenda tileável por crossfade, recorte do céu pela linha dos telhados
                                         # (parallax real), letreiros em português sobre as letras inventadas,
                                         # gradação de cor, meio-fio e faixa → public/assets/stages/<tema>/{sky,mid,floor}.png
python3 tools/ai_props.py && python3 tools/ai_props_atlas.py
                                         # repinta os objetos de rua por img2img usando o alpha original como máscara
```

O jogo desenha três camadas por fase: `sky` (céu + skyline, rola a 25%), `mid` (fachadas com alpha, rola a 100%, base na borda da calçada) e `floor` (faixa do chão). Os geradores procedurais antigos (`build_world_art.py`, `build_stage_art.py`) continuam no repositório como fonte dos guias e dos itens.

## Pesquisa de referência

Durante a refatoração foram analisados, como referência técnica (sem copiar código ou assets): OpenBOR (caixas de ataque com faixa de profundidade), Quiver "Downtown Beatdown" (MIT; máquina de estados de ações e IA, bloqueio de áreas), Sidewalk Kings (sem licença publicada — apenas leitura; modelo x/profundidade/altura, vagas de ataque, janelas de cancelamento) e BATMAN: Streets of Gotham (MIT; organização Phaser + Vite). Veja `docs/RELATORIO_ENTREGA.md`.
