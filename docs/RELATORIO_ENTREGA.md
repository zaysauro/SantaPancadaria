# Relatório técnico de entrega — Santa Pancadaria (beat 'em up, 5 fases)

Data: 20/11/2026 · Branch: `feat/stage-one-complete` (mesclado em `main`) · Produção: https://santa-pancadaria.vercel.app

## 1. Auditoria e decisão de arquitetura

A versão anterior (entregue mais cedo no mesmo dia) era um jogo de plataforma com física Arcade: saltos entre plataformas suspensas, buracos e checkpoints. Sistemas aproveitados sem mudança: pipeline de sprites, atlases de Bruno e Miyuki, retratos, gerenciador de entrada, áudio procedural, efeitos, menu, HUD base, testes Playwright e a configuração Vite/Vercel. Sistemas substituídos: física Arcade (trocada por cinemática própria em x/profundidade/altura), cena da fase, construtor de cidade, dados de nível, inimigos, chefe e checkpoints.

Pesquisa nos repositórios indicados (código lido, nada copiado): **Sidewalk Kings** (Godot; `Actor.gd` com x = rua, y = profundidade, `z_height` com gravidade; `Hitbox.gd` com `lane_tolerance` e faixa de altura; `EnemyDirector.gd` com 2 vagas de ataque; janelas de cancelamento só após acerto) — sem arquivo de licença, usado apenas como referência; **Quiver template-beat-em-up** (MIT; estados de ação/IA, `QuiverAttackData` com knockback e ângulo de lançamento, bloqueio de área); **OpenBOR** (BSD; `s_hitbox`/`s_attack` por quadro com profundidade); **BATMAN: Streets of Gotham** (MIT; Phaser + Vite, níveis em JSON). Dessas leituras vieram: a faixa de tolerância de profundidade (26 px), o teste de altura separado do plano, a disciplina de vagas de ataque, o cancelamento após acerto e a direção de ondas com limite de inimigos em tela.

## 2. O que foi implementado

**Movimentação de beat 'em up** — `Fighter` guarda `x`, `z` (profundidade, também a ordem de desenho) e `h` (altura, com gravidade própria). Oito direções com aceleração e desaceleração, velocidade vertical a 62% da horizontal, faixa da rua de 352 a 512 px, sombra que encolhe no pulo, ordenação por profundidade automática (sprite.depth = z). Pulo é ação de combate; não há plataformas nem buracos.

**Combate** — golpes com startup/ativo/recuperação; o acerto exige sobreposição em x, |Δprofundidade| ≤ 26 e faixa de altura compatível (pular por cima de ondas de choque funciona). Combo de três golpes com cancelamento antecipado após acerto, golpe de investida (correndo + J), golpe aéreo, especial com energia (onda azul do Bruno, crescente rosa da Miyuki), esquiva com i-frames, knockback, atordoamento, queda, levantar, invulnerabilidade piscante, hitstop (congelamento do loop) e shake moderado. **Armas**: cano, taco, garrafa e placa no chão ou saídas de objetos; J pega, J balança (alcance e dano próprios, durabilidade), K arremessa (projétil giratório; garrafa estilhaça). Inimigos "Armado" carregam cano e o deixam cair ao morrer.

**Inimigos e IA** — Capanga, Ligeira (rápida), Brutamontes (blindado), Atirador (mantém distância, arremessa garrafas), Armado (cano), Capitão Roxo (mini-chefe com barra). O `ArenaDirector` concede no máximo duas vagas de ataque; quem não tem vaga circula, flanqueia pelo outro lado ou espera; separação evita empilhamento; ataques só quando alinhados na faixa.

**Chefes (5)** — motor orientado a dados (`BossConfig.ts`): tabela de golpes ponderada por distância (perto/médio/longe) e por fase de vida, com velocidade e cooldown por fase. Dom Neon (soco, pancada, dash, tiro, tiro triplo, ondas de choque), Ferrugem (arremesso de tambores, investidas, ondas), Faísca (chutes rápidos, dashes, arremesso de placas; na fase do metrô o trem passa e pune quem fica na borda), MC Blitz (chama capangas, tiros em leque), Comandante (duas etapas com barra cheia na segunda, tinta vermelha, ondas, leque e capangas armados). Todo ataque tem janela de recuperação; golpes pesados e dano acumulado causam stagger.

**Cinco fases** (`StageDefs.ts`), cada uma com 5–6 ondas, mini-chefe a partir da fase 2, 20–30 props, 10–18 destrutíveis, moedas, comida, energia, vidas extras e armas, eventos próprios (chuva, vapor e faíscas, trem, festa de luzes, alarme) e chefe no fim. Cenário por tema gerado em `build_stage_art.py`: céu, skyline em parallax, parede de fachadas (lojas, galpões corrugados, estação azulejada, bares com telões, painéis blindados com câmeras e bandeiras), piso texturizado (asfalto, concreto, azulejos, paralelepípedo, grade metálica) e, no metrô, trilhos em primeiro plano.

**Objetos e itens** — 17 tipos de destrutíveis (`Destructible.ts`) com flash, tremor, destroços, estilhaços e drops; pastel, coxinha, açaí, pizza, refrigerante, coração, energia e 1UP; moedas com rotação.

**Interface** — HUD com retrato, nome, vidas, vida, especial com marca de custo, arma na mão, moedas, pontuação, tempo, indicador FASE n/5, barra do chefe com cor por fase/etapa, faixa de abertura de fase, avisos, seta GO; tela inicial com seleção de herói e de fase (fases desbloqueadas ficam salvas), pausa (continuar, som, reiniciar, menu), game over com contagem de continue, placar entre fases com bônus de tempo e vidas, final com créditos. Celular: joystick virtual de 8 direções que segue o próprio toque, botões GOLPE/ESPEC./PULAR/ESQUIVA/TROCAR/pausa, largura lógica adaptativa até 1280 px, aviso para girar em retrato.

**Áudio** — 7 trilhas sintetizadas (cidade, industrial, metrô, festa, fortaleza, chefe, vitória) e 27 efeitos (golpes, impactos, quebra, arremesso, trem, alarme, comida, 1UP, fase concluída…).

## 3. Artes utilizadas

- Referências aprovadas: `art/reference/01…03` (retratos, Bruno, Miyuki). Nenhuma roupa foi alterada.
- Inimigos e chefes: trocas de paleta dos atlases dos heróis (11 variantes) — não havia arte de inimigos; é a técnica clássica de arcade e mantém as animações completas.
- Cenários, objetos, itens, destroços: procedurais em PIL (originais), quantizados para 256 cores. Total de assets: ~3 MB.

Limites honestos: a folha do Bruno não tem chute, dano e queda próprios (usa agachamento, quadros de pulo rotacionados e a pose do especial); o especial da Miyuki usa os quadros de chute mais um projétil porque o efeito da folha tinha o xadrez dentro; inimigos e chefes compartilham a silhueta dos heróis.

## 4. Testes executados

`tsc --noEmit` sem erros; `vite build` OK (jogo 123 KB / 35 KB gzip; Phaser 1,48 MB / 338 KB gzip).

Playwright, `tests/e2e/gameplay.spec.ts` (22 testes) contra o servidor de desenvolvimento, o build de produção (`vite preview`) e a URL publicada (ver seção 6):

1. Menu → fase 1; Bruno em `idle`, altura 0, pés na linha da profundidade.
2. Movimento em 8 direções: corrida (vx > 220), parada por atrito, profundidade limitada à rua (352–512), diagonal mantém animação.
3. Pulo com altura, aterrissagem; esquiva com velocidade > 500 e cooldown.
4. Combo J-J-J termina no golpe pesado; nunca fica preso; especial consome energia; golpe de investida ao correr.
5. Troca T preserva x e profundidade; Miyuki anda, chuta (3º golpe), especial.
6. Moedas coletadas na rua.
7. Caixa grande quebra em ~8 golpes, solta taco; arma é pega com J, balançada (estado attack) e arremessada com K.
8. Onda: arena trava, inimigos aparecem, no máximo 2 com vaga de ataque ao mesmo tempo, jogador perde vida, derrotá-los libera o GO e pontua.
9. Vidas: morrer renasce no lugar com vida cheia; última vida → GAME OVER → R continua com 3 vidas.
10. Pausa (P) pausa a cena e retoma.
11. Chefe da fase 1: entrada, barra, luta real com golpes, derrota, tela de fase concluída, ENTER leva à fase 2 com a mesma heroína.
12–15. Fases 2, 3, 4 e 5 carregam com seus temas, a primeira onda trava a arena, o chefe de cada fase entra e luta.
16. Comandante: primeira barra zerada → segunda etapa com barra cheia; derrota → fase concluída → final.
17. Metrô: ficar na borda da plataforma durante a passagem do trem causa dano.
18. Áudio: 19 efeitos e 7 trilhas sem erros.
19. iPhone paisagem emulado: joystick move em x e profundidade, solta sem travar, PULAR e GOLPE funcionam.
20–22. 1920×1080, 1366×768, 667×375 sem corte do canvas.

`tests/e2e/demo.spec.ts` (5 testes com gravação) produziu os vídeos em `art/videos/`: Bruno andando e lutando, Miyuki andando e lutando (com especial), objetos destruídos e arma, luta contra chefe (Faísca), transição entre fases. Screenshots reais das cinco fases, chefes, HUD, mobile e telas em `art/screenshots/`.

## 5. Limitações reais

- Teste mobile por emulação (Chromium com toque, UA e viewport de iPhone); não houve aparelho físico.
- Inimigos e chefes são variações de paleta dos heróis; arte própria exigiria novas referências.
- Cenários e objetos são procedurais (sem ilustração à mão); ricos em elementos, mas com acabamento geométrico-estilizado.
- Não há agarrões/arremessos de inimigos nem bloqueio; a "interrupção" é o hitstun e a esquiva.
- Música e efeitos são sintetizados, sem trilha composta.
- Sem salvamento de progresso além do desbloqueio de fases.

## 6. Publicação

- Commit publicado: `97a425d` em `main` ("feat: rebuild as a five-stage beat 'em up with depth movement"), mesclado por fast-forward a partir de `feat/stage-one-complete`.
- Deployment Vercel: `dpl_2f5HjWDqWn652np8dTjsButAo6sn`, target production, estado READY, `githubCommitSha = 97a425d…`, aliases https://santa-pancadaria.vercel.app e https://santa-pancadaria-bruno-02a0.vercel.app. Mesmo projeto Vercel de sempre (`santa-pancadaria`, integração Git com `zaysauro/SantaPancadaria`, branch de produção `main`); nenhum projeto novo foi criado.
- Verificação na URL pública: o HTML referencia `assets/index-CxJoXphH.js`, o mesmo hash do build local; `stages/metro/front.png`, `enemies/comandante.json` e `props/props.png` respondem 200; a suíte Playwright completa (22 testes) rodou com `BASE_URL=https://santa-pancadaria.vercel.app` e passou 22/22; a fase 4 foi aberta no navegador interno a partir da URL pública (`?stage=4&hero=miyuki`).
- Este relatório e o README foram adicionados em um commit posterior apenas de documentação, que gera um deploy idêntico em código.

## 7. Cenários pintados (atualização)

O usuário rejeitou as fachadas procedurais ("chapado, parece Flash") e escolheu, entre quatro opções apresentadas com mockups (atual, cidade 3D procedural, híbrido, tudo pintado por IA), a opção **tudo pintado por IA**. Implementação:

- `tools/ai_backdrops.py` fala com o ComfyUI local (SDXL RealVisXL, Apple Silicon, 2–5 min por imagem). Por tema gera o skyline com céu, a parede de fachadas e a textura do piso. As fachadas são geradas por img2img a partir da parede procedural antiga como guia, o que força a vista frontal paralela à câmera (texto puro insistia em perspectiva de rua).
- `tools/ai_assemble.py` torna cada pintura tileável (crossfade de 14% da largura), recorta o céu das fachadas detectando a linha dos telhados por energia de alta frequência (ignorando chuva), redimensiona para a base na borda da calçada, cobre os letreiros inventados pelo modelo com neons legíveis em português (PASTEL, LANCHES, BAR DO ZÉ, AÇAÍ, FARMÁCIA; BAR DA LUA, KARAOKÊ, SUSHI & CERVEJA, CLUBE NEON, SHOW, LIVE; SETOR 9, RESTRITO), aplica gradação de cor por tema e desenha meio-fio e faixa no piso.
- `tools/ai_props.py` repinta os objetos de rua por img2img (denoise 0,55) mantendo a silhueta original como máscara; `ai_props_atlas.py` funde no atlas. Objetos ainda não repintados mantêm a versão vetorial.
- `StageBuilder`, menu, placar e final passaram a usar `sky` (rolagem 0,25), `mid` (rolagem 1,0, com alpha) e `floor`.

Decisões honestas: o ComfyUI desta máquina é controlado por outro aplicativo que o desliga após 15 min ocioso; o gerador sobe uma instância própria quando a porta está fechada, sem tocar no supervisor nem no token daquele app. As texturas de piso usam prompt fotográfico porque o prompt "pintado" produzia manchas abstratas.

## 8. v0.3 — fluidez, personagens 3D pré-renderizados e cenário 2.5D (05/12/2026)

**Jogabilidade mais fluida**
- Buffer de 170 ms para golpe, especial, pulo e esquiva: a ação apertada pouco antes do fim de um golpe, da aterrissagem ou do levantar sai no primeiro quadro possível.
- Cancelamentos após acerto: a recuperação de um golpe que conectou pode virar especial, esquiva ou pulo.
- Movimento com aceleração independente da taxa de quadros (antes o `Linear` por quadro mudava o comportamento entre 30 e 144 Hz), virada rápida e esquiva com desaceleração suave.
- Câmera com suavização exponencial por tempo e antecipação na direção do olhar; o herói nunca sai da tela.
- Impacto: hitstop em todos os golpes (42 ms leve, mais nos pesados), o alvo treme durante o congelamento, squash & stretch no pulo, na aterrissagem, ao receber e ao dar golpes.
- Agarrão: andar contra um capanga o agarra; J dá joelhadas; o 3º J ou J para trás arremessa, e o corpo arremessado derruba outros inimigos.
- Animações novas: ~129 quadros por lutador (antes 30 a 40), com clipes próprios de jab, direto, pesado, chute, rasteira, arma, arremesso, dano alto/baixo, queda e levantar; os golpes usam o clipe inteiro ajustado à duração do ataque.

**Personagens** — os 13 lutadores foram remodelados em 3D (three.js, `tools/baker/`) e renderizados como sprites com luz principal, contraluz, sombras próprias e contorno fino. Bruno e Miyuki mantêm os figurinos das folhas aprovadas (boné, moletom vinho, bolsa transversal, jeans e tênis brancos; camiseta branca, short jeans, óculos e cabelo longo). Os inimigos deixaram de ser trocas de paleta: cada um tem silhueta, roupa e proporções próprias (Brutamontes careca e barrigudo, Ligeira de rabo de cavalo, Atirador de capuz e óculos escuros, Capitão Roxo de moicano e sobretudo, Ferrugem de capacete e macacão, Comandante de boina e colete…).

**Cenários** — 35 objetos de rua remodelados em 3D com a mesma luz dos personagens; camada `Atmosphere` com reflexo molhado, sombreamento de profundidade, neblina, chuva em duas profundidades, primeiro plano em parallax, poças de luz e luz colorida sobre os lutadores; escala por profundidade (quem está mais perto da câmera aparece maior).

**Limites honestos** — os modelos são procedurais (formas primitivas), não esculpidos: de perto têm aparência de bonecos articulados, e os rostos são simples (a ~130 px de altura isso pouco aparece). O bpy/Blender não pôde ser instalado nesta sessão, por isso o baker usa three.js no Chromium headless. Os cenários pintados de fundo foram mantidos; a camada 2.5D é aplicada em tempo real sobre eles.

## 9. v0.4 — reskin 16-bit dos personagens e dos cenários (05/12/2026)

Pedido: deixar os personagens 3D parecidos com os personagens 2D originais e refazer o visual do cenário.

- **Personagens**: os modelos e as 29 animações continuam (a fluidez não muda), mas a renderização agora imita as folhas de `art/reference/`: cel-shading em 3 faixas, sombras arroxeadas e luz quente, cabeça e mãos maiores, olhos e óculos legíveis em tamanho de sprite. Cada quadro vira pixel art de verdade (1:1 no jogo, filtro "nearest"): paleta de 44 cores por personagem, linhas internas tiradas de um passe de profundidade e contorno escuro de 1 px. Sombras projetadas foram desligadas (geravam manchas nas faixas de luz).
- **Objetos de rua**: mesmo tratamento (paleta de 40 cores por objeto, linhas e contorno).
- **Cenários**: as cinco fases passaram por `tools/pixelize_stages.py` (paleta limitada, dither ordenado, linhas nas bordas fortes, gradação roxo/quente). As pinturas originais ficam em `art/stages_hd/`. O primeiro plano da camada de atmosfera agora tem silhuetas nítidas em vez de desfocadas, e o reflexo do chão ficou mais definido.
- **Escalas**: `CHAR_SCALE = 1`; inimigos e chefes com escala 1 (os chefes grandes são renderizados maiores no baker). Menus e telas de resultado foram reajustados.
- **Testes**: 29/29 passando (`PW_CHROMIUM=/opt/pw-browsers/chromium npx playwright test`), capturas atualizadas em `art/screenshots/`.

## 10. v0.5 — volta aos personagens 2D originais, remasterizados (05/12/2026)

Pedido: voltar os personagens para o visual original e só melhorar os gráficos deles.

- **Heróis**: Bruno e Miyuki usam de novo os desenhos 2D das folhas de referência. Uma ferramenta nova (`tools/remaster_2d.py`) parte dos atlases originais (guardados em `art/sprites_2d_src/`) e faz o seguinte:
  - remove o xadrez de fundo que sobrava, inclusive dentro dos efeitos de chute e de choque;
  - apaga pixels soltos e limpa o ruído de compressão;
  - reforça um pouco o contraste e a cor, e adiciona contorno fino;
  - redimensiona para o tamanho exato de tela, com nitidez.
- **Quadros com defeito corrigidos**: os socos e o dano da Miyuki estavam com calça jeans (recorte errado da folha). Agora usam as pernas de short e tênis da pose de guarda dela. A corrida dela, que tinha os mesmos jeans, passou a usar os quadros da caminhada em velocidade maior. O quadro da caminhada do Bruno com as pernas da Miyuki foi retirado.
- **Inimigos e chefes**: voltaram a ser trocas de paleta dos heróis, como era originalmente, mas refeitas com regiões suavizadas e cores que preservam o sombreamento. Os efeitos de golpe mantêm suas cores.
- **Jogo**: personagens desenhados 1:1 com filtro suave. Cenários e objetos continuam com o reskin 16-bit da v0.4.
- **Testes**: 29/29 passando, capturas atualizadas.

## 11. v0.6 — fachadas naturais, carros clássicos e a Ordem dos Iluminados (05/12/2026)

Pedido: tirar as logos genéricas com texto nas placas, trocar os carros por modelos tipo Fusca e Camaro, e aproximar os vilões do projeto original (pastores e fanáticos religiosos).

- **Placas**: as 15 placas com texto coladas sobre as fachadas (Centro, Entretenimento, Industrial e Complexo) foram removidas e a parede foi reconstruída a partir das bordas e da textura logo acima (`tools/clean_signs.py`). Também saíram as pichações com palavras ("SANTA", "PANCADA", "NEON"); a placa "SAÍDA" do metrô virou um pictograma (porta, figura correndo e seta) e o cartaz "2026" do ponto de ônibus ficou só com luz.
- **Carros**: três clássicos genéricos, sem emblemas, modelados pelo perfil lateral: tipo Fusca (amarelo, arredondado, para-lamas separados e faróis redondos), muscle car tipo Camaro (laranja, capô longo, traseira fastback, faixas pretas e spoiler) e sedã tipo Opala (verde, três volumes, teto de vinil e frisos cromados).
- **Vilões — Ordem dos Iluminados** (conceito de `docs/MOD_ARCADE.md`, sátira de líderes manipuladores, não de fiéis): os inimigos continuam sendo trocas de paleta dos heróis, agora com colarinho e gravata pintados no peito, sapato social e a aba do boné recortada para virar cabelo.

  | Antes | Agora |
  |---|---|
  | Capanga | Obreiro (terno preto, gravata vermelha) |
  | Armado | Missionário (camisa branca, gravata preta) |
  | Ligeira | Missionária (blusa branca, saia azul-marinho) |
  | Brutamontes | Diácono (terno cinza, careca) |
  | Atirador | Fanático (túnica branca) |
  | Elite | Capitão da Ordem (terno roxo, gravata dourada) |
  | Dom Neon | Pastor Neon (terno rosa, gravata dourada) |
  | Ferrugem | Bispo Ostentação (terno dourado) |
  | Faísca | Apóstola do Caos |
  | MC Blitz | Profeta do Apocalipse (túnica vermelha, cabelo branco) |
  | Comandante | Pastora Naira (agora baseada na Miyuki) |

  Os chefes mostram um balão com as falas do projeto original ao entrar e ao provocar.
- **Testes**: 29/29 passando, capturas atualizadas.

## 12. v0.7 — arte dos objetos e dos fundos (05/12/2026)

- **Objetos em cena:** bake com material padrão + desgaste procedural (sujeira no rodapé, manchas, escorridos, granulação, lascas) e sombras suaves; mais detalhe em contêineres, caixa de som, máquina industrial, caixotes, caçamba e máquina de venda. Placas brancas vazias removidas.
- **Chão:** novo `tools/detail_floors.py` (idempotente, parte de `floor_base.png`) com textura, remendos, rachaduras, manchas de óleo, bueiros/grelhas e elementos por fase, além de reflexo molhado colorido.
- **Primeiro plano:** silhuetas pretas substituídas por objetos com sombreamento em faixas, destaque superior e luz de recorte na cor da fase.
- Pipeline: `node tools/baker/bake.mjs props && python3 tools/pack_props.py`, `python3 tools/detail_floors.py && python3 tools/pixelize_stages.py`.

## 13. v0.7.1 — polimento dos personagens (05/12/2026)

- **Tamanho estável:** escala por desenho (`DRAW_SCALE`) medida na cabeça e na altura em pé; idle/vitória do Bruno ×0,86, vitória ×0,9, início de pulo ×0,95 e especial ×0,88 da Miyuki. Squash & stretch reduzido para 15%/25% do valor anterior.
- **Sem sobra de recorte:** alfa duro, remoção das casas escuras do xadrez (neutras, nunca azuladas nem castanhas) numa faixa junto à borda, abertura morfológica contra fiapos; candidatos precisam ser lisos como o xadrez, então realces do jeans e solas brancas ficam.
- **Miyuki sem "calça":** as manchas escuras atrás da coxa nos chutes eram fundo; foram removidas. Os quadros de soco com jeans recebem as pernas de short com sobreposição (sem vão na cintura). Buracos na camiseta/tênis (vitória, golpe sofrido) são repintados; o tênis direito apagado da pose de vitória é copiado do esquerdo; o quadro de dano muito danificado (`hit/2`) saiu de uso.
- **Inimigos:** herdam os quadros limpos; calças claras sem manchas de jeans.

## 14. v0.7.2 — cena mais integrada (05/12/2026)

- **Luz e reflexo:** `Atmosphere.propTint` (70% neutro + 20% da cor ambiente) aplicado aos objetos; `Atmosphere.wet` liga reflexos espelhados (achatados, 16–18% de opacidade) de objetos e lutadores no centro, metrô e entretenimento.
- **Objetos:** carros com calotas, caixas de roda, frisos, maçanetas, retrovisores e vidro com reflexo; moto refeita; cartaz luminoso no ponto de ônibus; letreiro da máquina de venda. Todos sem texto.
- **Metrô:** via em primeiro plano repintada (`tools/paint_metro_front.py`) e pilastras do primeiro plano com azulejos.
- **Desempenho:** objetos, reflexos, sombras, poças e decoração de parede fora da câmera ficam invisíveis (o Phaser desenha imagens fora da tela); com os reflexos o jogo mantém o mesmo FPS de antes (~54 no Chromium com renderização por software dos testes).

## 15. v0.8 — acabamento visual com referências (05/12/2026)

- **Pesquisa:** sombreamento com mudança de matiz (sombras frias/violeta, luzes quentes), contorno seletivo colorido, luz de recorte nas bordas voltadas para a fonte de luz, e brilho de neon em camada pré-calculada em vez de bloom (o `BloomFX` do Phaser é só WebGL e custa um desfoque de tela inteira por quadro).
- **Personagens (`tools/remaster_2d.py`):** `denoise` (bilateral 3×3), `hue_shift`, paleta única de 96 cores por personagem (corte mediano sobre todos os quadros), `quantize`, `rim_light` e `selout`. Os 13 personagens foram regenerados.
- **Cenários:** `tools/bake_glow.py` embute o halo do neon e das janelas acesas nas camadas `sky` e `mid` (intensidade por fase; o metrô, iluminado por fluorescentes, recebe menos). Testado como camada aditiva em tempo real: custava ~25% do FPS, por isso foi para o pipeline.
- **Letreiros de neon:** `tools/neon_signs.py` gera 8 letreiros sem texto, empacotados no atlas de objetos (56 quadros); no jogo cada um tem uma cópia aditiva que respira, falhas aleatórias e uma luz na parede. Estão nas fases centro e entretenimento.
- **Desempenho:** FPS igual ao da v0.7.2 (fase 1 ≈ 52–53, fase 4 ≈ 55–57 no Chromium com renderização por software).

## 16. v0.9 — noir de bolso (05/12/2026)

- **Referência:** Max Payne para Game Boy Advance (Mobius Entertainment, 2003), usado só como referência de clima: as resenhas destacam cores escuras que combinam com o tema, a violência que marca chão e paredes e a história contada em quadros de história em quadrinhos. Nada do jogo foi copiado.
- **Gradação noir (`tools/pixelize_stages.py`, `noir()`):** dessatura para azul-aço frio tudo o que não é fonte de luz e aplica um contraste em S suave que mantém o brilho (a primeira versão, com pretos esmagados, escondia o chão e foi descartada). Força por fase em `NOIR`.
- **Nevasca:** evento `snow` (fases 2 e 5), com flocos finos atrás da rua e flocos grandes na frente da câmera.
- **Marcas de impacto:** `Effects.splat`, chamado pelo `DamageSystem` em golpes fortes e nocautes de lutadores; somem depois de ~16 s, no máximo 28 ao mesmo tempo.
- **Vinheta:** textura pré-calculada em `Atmosphere`.
- **Abertura em quadrinhos:** `UIScene.buildComicIntro` pinta cada quadro uma vez numa textura de canvas própria (recortes do cenário em tom frio, close do herói, legenda) na criação da cena; `playComicIntro` só anima. A primeira versão, com textos e recortes soltos, custava quadros no renderizador por software.
- **Golpe final no chefe:** faixas de cinema (`StageScene.cinematicBars`) e clarão frio.
- **Testes:** os testes de onda e de vidas agora caminham até passar do gatilho da primeira onda (`walkTo` em `tests/e2e/helpers.ts`) em vez de segurar a tecla por 1,7 s: a distância percorrida depende do tempo de jogo, que no renderizador por software varia com a carga.
- **Desempenho:** fase 1 ≈ 53, fase 2 ≈ 56, fase 5 ≈ 58 FPS (Chromium com renderização por software), o mesmo da v0.8.
