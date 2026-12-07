# SANTA PANCADARIA

Beat 'em up arcade 2D de rolagem lateral para navegador, estrelado por **Bruno** e **Miyuki**. Cinco fases, cinco chefes, movimentação em profundidade no estilo Captain Commando / Final Fight. Phaser 3 + TypeScript + Vite.

Jogar: https://santa-pancadaria.vercel.app

Escopo, pilares, direção de arte e próximos marcos: [`docs/ESCOPO_E_DIRECOES.md`](docs/ESCOPO_E_DIRECOES.md).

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

Correr e apertar J dá um golpe de investida; J no ar dá um golpe aéreo. **Andar contra um capanga** o agarra: J dá joelhadas, o 3º J (ou J segurando para trás) arremessa — o corpo arremessado derruba quem estiver no caminho.

Todas as ações (golpe, especial, pulo, esquiva) ficam num buffer de 170 ms: apertar um pouco antes do fim de um golpe, da aterrissagem ou do levantar já executa a próxima ação. Depois de um golpe que acerta, a recuperação pode ser cancelada em especial, esquiva ou pulo.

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
npm run bake       # renderiza e empacota personagens e objetos 3D (three.js + Python 3/Pillow/numpy)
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

**Personagens: sprites 2D originais remasterizados (v0.5).** Os lutadores voltaram a ser os desenhos 2D originais recortados das folhas de `art/reference/` (os atlases da v0.2 ficam intactos em `art/sprites_2d_src/`). `python3 tools/remaster_2d.py` (ou `npm run sprites`) gera as versões que o jogo carrega:
- remove restos do fundo quadriculado e pixels soltos;
- corrige quadros recortados errados: os socos e o dano da Miyuki desenhados com calça jeans ganham as pernas dela (short e tênis) da pose de guarda, e o quadro de caminhada do Bruno com as pernas da Miyuki foi retirado;
- limpa o ruído de compressão sem borrar detalhes, com um pouco mais de contraste e cor;
- redimensiona uma única vez para o tamanho de tela (Lanczos + nitidez), então o jogo desenha 1:1 em vez de encolher os sprites borrados em tempo real;
- adiciona um contorno escuro fino;
- refaz os inimigos e chefes como trocas de paleta dos heróis, como no jogo original, mas com regiões de cor suavizadas que mantêm o sombreamento. Desde a v0.6 eles são a **Ordem dos Iluminados** do conceito original (`docs/MOD_ARCADE.md`): obreiros e diáconos de terno e gravata (colarinho e gravata pintados no peito, aba do boné vira cabelo), missionários de camisa branca, fanáticos de túnica, e os chefes Pastor Neon, Bispo Ostentação, Apóstola do Caos, Profeta do Apocalipse e Pastora Naira, que provocam com as falas do projeto ("TÁ AMARRADO!", "RECEBA ESSA REVELAÇÃO!"…);
- mapeia os nomes antigos de animação para o conjunto de golpes atual (jab, direto, rasteira, agarrão, joelhada…).

**Objetos de rua: 3D com reskin pixel art 16-bit.** Os 35 objetos são modelados em three.js e reduzidos a pixel art por `tools/pixelart.py` (cel-shading, paleta limitada, linhas internas e contorno). O mesmo baker ainda sabe renderizar lutadores 3D (`npm run bake:3d-fighters`), mas isso sobrescreveria os sprites 2D.

**Fachadas sem placas de texto (v0.6).** `python3 tools/clean_signs.py` remove as placas com nomes genéricos (LANCHES, FARMÁCIA…) que tinham sido coladas sobre as pinturas e reconstrói a parede por baixo; pichações com palavras saíram das fases, a placa de saída do metrô virou pictograma e o cartaz do ponto de ônibus ficou só com luz. Os carros são clássicos genéricos modelados pelo perfil lateral: um tipo Fusca, um muscle car tipo Camaro com faixas e um sedã tipo Opala com teto de vinil.

**Cenários 16-bit.** `python3 tools/pixelize_stages.py` lê as pinturas em alta definição guardadas em `art/stages_hd/<tema>/` e grava as camadas do jogo em `public/assets/stages/`: paleta limitada por camada (neon e janelas acesas pesam mais), dither ordenado 4×4 só nos degradês, linhas escuras nas bordas fortes e gradação de cor para o tom dos sprites. Nunca lê a própria saída, então pode ser rodado de novo à vontade.

```bash
node tools/baker/bake.mjs                 # renderiza todos os personagens (Chromium headless + three.js) → art/work/baked/
node tools/baker/bake.mjs bruno --only=kick,jab   # só alguns clipes de um personagem
python3 tools/pack_baked.py               # pixel art (paleta, linhas, contorno), recorta e empacota → public/assets/{characters,enemies}/
node tools/baker/bake.mjs props && python3 tools/pack_props.py   # objetos de rua → public/assets/props/
```

`tools/baker/rig.js` monta o esqueleto e as roupas, `anims.js` tem as poses (29 clipes, ~129 quadros por personagem: andar, correr, jab, direto, pesado, chute, rasteira, golpe com arma, arremesso, agarrão, joelhada, dano alto/baixo, queda, levantar, vitória…), `chars.js` define cada lutador e `props.js` os objetos. O pivô de cada quadro fica nos pés.

**Cenário 2.5D em tempo real** (`src/game/world/Atmosphere.ts`): reflexo molhado das fachadas no chão, sombreamento de profundidade da rua, neblina no horizonte, chuva em duas camadas de profundidade, silhuetas nítidas em pixel art no primeiro plano com parallax mais rápido que a rua, poças de luz dos postes e letreiros, e a luz colorida do ponto mais próximo aplicada aos lutadores (cópia aditiva do sprite). Lutadores mais perto da câmera são desenhados um pouco maiores.

### Pipeline anterior (cenários pintados e referências)

Até a v0.2 os personagens eram recortados das referências (`tools/sprite_pipeline.py`, `sprite_export.py`) e os inimigos eram trocas de paleta (`tools/enemy_recolor.py`); essas ferramentas continuam no repositório, mas `npm run art` não deve mais ser usado para personagens, pois sobrescreveria os atlases 3D.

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

**Objetos e chão com acabamento pintado (v0.7).** Os objetos 3D deixaram o sombreamento toon chapado: `tools/baker/main.js` aplica um desgaste procedural no espaço do mundo (sujeira junto ao chão, manchas, escorridos de chuva, granulação de tinta e lascas) e sombras suaves de contato; contêineres ganharam colunas, cantoneiras e travas de porta, a caixa de som tela e quinas metálicas, a máquina faixa de perigo, parafusos e exaustor, os caixotes tábuas, e a máquina de venda mostra latas atrás do vidro. `python3 tools/detail_floors.py` pinta o chão de cada fase (granulação do asfalto, remendos, rachaduras, óleo, bueiros, grelhas, faixa de pista apagada, faixa de perigo, piso tátil do metrô, juntas de laje e brilho molhado tingido pelo neon) partindo de `floor_base.png`, e as silhuetas do primeiro plano passaram de blocos pretos a objetos sombreados com luz de recorte colorida.

**Polimento dos personagens (v0.7.1).** `tools/remaster_2d.py` agora: deixa cada desenho na mesma escala do ciclo de caminhada (o idle do Bruno e algumas poses da Miyuki vinham ~10–16% maiores nas folhas originais, e o lutador "crescia" ao parar); remove também as casas escuras do xadrez de fundo que sobravam em volta do cabelo e atrás das pernas (nos chutes da Miyuki pareciam uma calça), com alfa duro, sem franja semitransparente e sem fiapos de 1px; preserva as solas brancas e os realces do jeans; tapa os buracos que o recorte original abriu na camiseta e no tênis; e emenda as pernas de short nos quadros que tinham jeans sem deixar vão na cintura. O squash & stretch do jogo ficou sutil (antes esticava o sprite em até 26%), e as calças claras dos chefes são sombreadas a partir de uma luminância suavizada.

**Cena integrada (v0.7.2).** Os objetos recebem a luz da fase (tinta multiplicativa a partir da cor ambiente) e, nas fases de chão molhado (centro, metrô, entretenimento), objetos e lutadores ganham reflexo espelhado no piso. Carros com calotas cromadas, caixas de roda, frisos de porta, maçanetas, retrovisores e vidro com reflexo do céu; moto café racer refeita (rodas raiadas, tanque gota, motor aletado, escapamento cromado); o ponto de ônibus tem um cartaz luminoso de pôr do sol neon e a máquina de venda um letreiro com onda, ambos sem texto. `python3 tools/paint_metro_front.py` pinta a via do metrô em primeiro plano (borda da plataforma, brita, dormentes com grampos, trilhos com boleto polido, terceiro trilho com proteção amarela, cabos), e as pilastras próximas da câmera repetem os azulejos das do fundo.

**Acabamento 16-bit (v0.8).** Seguindo referências de pixel art (sombreamento com mudança de matiz, contorno seletivo, luz de recorte), `npm run sprites` agora termina cada personagem com: suavização bilateral leve, sombras puxadas para o violeta e luzes para o quente (efeitos rosa/ciano preservados), uma paleta de 96 cores comum a todos os quadros do personagem (a cor não muda entre animações), luz de recorte fria nas bordas voltadas para a luz e contorno seletivo (o contorno escuro herda a cor do pixel vizinho). Nos cenários, `tools/bake_glow.py` embute o brilho do neon e das janelas acesas nas camadas de céu e fachada durante `npm run stages`, em vez de usar bloom em tempo real (caro no WebGL e impossível no Canvas). `python3 tools/neon_signs.py` desenha 8 letreiros de neon sem texto (estrela, coração, taça, nota, seta, lábios, raio, coroa) com tubo, núcleo branco, presilhas e halo; no jogo eles pulsam e piscam e iluminam a parede (fases centro e entretenimento).

**Noir de bolso (v0.9).** Tendo como referência o clima do Max Payne de Game Boy Advance (2003), sem copiar personagens, cenas nem arte: `npm run stages` aplica uma gradação noir (`noir()` em `tools/pixelize_stages.py`) que leva tudo o que não é fonte de luz para um azul-aço frio e dessaturado, com contraste em S suave, de modo que neon e janelas acesas são a única cor forte da tela (intensidade por fase; o distrito do entretenimento guarda mais cor). Nas fases 2 e 5 cai uma nevasca em duas profundidades. Golpes fortes e nocautes deixam marcas de impacto no chão que somem após ~16 s (máx. 28). Uma vinheta escurece os cantos. Cada fase abre como uma história em quadrinhos (três quadros inclinados, com recortes frios do cenário, o close do herói e caixas de legenda em creme), e o golpe final no chefe ganha faixas de cinema e um clarão frio, além da câmera lenta que já existia.

## Pesquisa de referência

Durante a refatoração foram analisados, como referência técnica (sem copiar código ou assets): OpenBOR (caixas de ataque com faixa de profundidade), Quiver "Downtown Beatdown" (MIT; máquina de estados de ações e IA, bloqueio de áreas), Sidewalk Kings (sem licença publicada — apenas leitura; modelo x/profundidade/altura, vagas de ataque, janelas de cancelamento) e BATMAN: Streets of Gotham (MIT; organização Phaser + Vite). Veja `docs/RELATORIO_ENTREGA.md`.
