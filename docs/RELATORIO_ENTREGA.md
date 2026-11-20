# Relatório técnico de entrega — Santa Pancadaria, Fase 1 (Cidade Neon)

Data: 20/11/2026 · Branch: `feat/stage-one-complete` (mesclado em `main`) · Produção: https://santa-pancadaria.vercel.app

## 1. Auditoria do projeto anterior

O repositório continha um protótipo de 117 linhas em um único `src/main.ts`: inimigos e plataformas como retângulos, duas spritesheets de 64×72 px com apenas 7 quadros por personagem (recorte automático com resíduo do xadrez), fundo com prédios em retângulos, sem `vite.config`, sem `vercel.json` (o preset "Other" da Vercel servia a pasta `public`), sem testes. Ferramentas antigas em `tools/` tratavam de uma modificação de ROM CPS-1 que nunca saiu do planejamento (`docs/MOD_ARCADE.md`).

Decisão: reconstruir o jogo inteiro sobre Phaser 3.90 + TypeScript + Vite, preservando o histórico do Git, as referências aprovadas e a identidade do projeto. O código antigo foi removido (não havia sistema aproveitável além da ideia de controles por toque).

## 2. O que foi implementado

**Pipeline de sprites (`tools/`)** — `sprite_pipeline.py` detecta os níveis do xadrez de cada folha, classifica o fundo por croma/luminância, preenche a partir das bordas (protege cabelo preto, óculos e camiseta branca), remove túneis finos, rótulos e resíduos, agrupa componentes em quadros e gera imagens de depuração. `sprite_export.py` mapeia cada quadro para uma animação por coordenada na folha, normaliza a escala (altura em pé = 180 px), calcula o pivô nos pés por quadro e empacota atlases JSON hash com `pivot` lido pelo Phaser. `enemy_recolor.py` deriva quatro inimigos e o chefe por troca de paleta em HSV (técnica clássica de arcade), limitada por região (boné/cabelo só na cabeça). `build_world_art.py` gera o cenário ilustrado em camadas, tiles, objetos de rua, moedas e efeitos. `pngopt.py` quantiza todos os PNGs (1,8 MB de assets no total).

**Gameplay (`src/game`)** — corpo físico invisível separado do sprite (`Fighter`), que é reancorado nos pés a cada frame; aceleração/atrito, corrida por velocidade, pulo com altura variável, buffer e coyote time, aterrissagem, dash com i-frames, rastro e cooldown; combo de três golpes com janelas de startup/ativo/recuperação, finalizador pesado, golpe aéreo, especial com custo de energia (Bruno: onda de choque azul; Miyuki: crescente rosa como projétil), barra de energia que cresce ao acertar; troca de personagem com preservação de posição e corpo; dano com knockback, hitstun, knockdown, invulnerabilidade piscante, hitstop e shake de câmera.

**Inimigos e chefe** — Capanga (corpo a corpo), Ligeira (rápida, chutes), Brutamontes (lento, blindado, golpe pesado), Atirador (mantém distância, arremessa garrafas em arco). Máquina de estados patrulha → perseguição → ataque → dano → knockdown → levantar → morte com moedas. DOM NEON: entrada, provocação, três fases por vida (socos e pancadas; + dash neon e tiro triplo; enfurecido com ondas de choque no chão), janela de recuperação após cada ataque, stagger só com golpes pesados, derrota em câmera lenta.

**Fase 1 — Cidade Neon** — 7 800 px em cinco trechos (Centro, Avenida Neon, Becos com muros de tijolo, Área do Chefe com portões, Saída), 16 plataformas (passarelas neon e beirais), dois buracos sinalizados, 92 moedas, corações e células de energia, placas-tutorial, três checkpoints com bandeiras, arena do chefe com bloqueio da câmera, saída e resumo de vitória (pontuação, moedas, inimigos, tempo, bônus).

**Cenário** — céu com lua e nuvens, skyline distante com torre, fachadas com janelas acesas, letreiros neon em português (BAR DO ZÉ, PASTEL, AÇAÍ, KARAOKÊ…), toldos, caixas d'água, antenas e outdoors; muros de tijolo com grafites nos becos; postes com luz pulsante, carros estacionados e em movimento, lixeiras, caçambas, hidrantes, cones, cabines, pontos de ônibus, poças refletivas; chuva em partículas, névoa neon pulsante e relâmpagos ocasionais; parallax em três planos.

**Interface e controles** — HUD arcade com retrato, nome, vida segmentada, energia com marca do custo do especial, moedas, pontuação, cronômetro, barra do chefe com fases, faixas de trecho e avisos; botão de som; controles de toque multi-ponto (◀ ▶ deslizáveis, PULAR, GOLPE, ESPEC., DASH, TROCAR) que soltam em `pointerup`/`pointerout`/perda de foco; largura lógica adaptativa (960–1280) para telefones largos, com relayout; aviso para girar o aparelho em retrato; teclado A/D/setas, ESPAÇO, SHIFT, J, K, T, R, M.

**Áudio** — `AudioManager` sintetiza todos os efeitos e três trilhas (cidade, chefe, vitória) com WebAudio; inicia só após gesto do usuário; volume e mudo persistidos.

## 3. Artes utilizadas

- `art/reference/01_character_select_sheet.webp` — retratos de Bruno e Miyuki para o HUD, menu e tela de vitória.
- `art/reference/02_bruno_sprite_sheet.webp` — idle (4), andar (5), correr (6), agachar (3), pulo (4), soco (4), especial (5).
- `art/reference/03_miyuki_sprite_sheet.webp` — idle (4), andar (7), correr (3), pulo (3), soco (3), chute (5), dano (3), queda/derrota (4), levantar, vitória (2), efeitos.

Limites honestos das referências: a folha do Bruno não tem chute, reação a dano, queda nem vitória. Soluções: reação a dano usa o quadro agachado; queda/deitado usam o quadro do pulo rotacionado; vitória usa a pose final do especial; o "Ataque 2" do Bruno é o golpe pesado da folha de especial. O especial da Miyuki na folha tem o xadrez visível dentro do efeito rosa translúcido, então o jogo usa os quadros de chute com um crescente de energia como projétil. Inimigos e chefe são trocas de paleta dos heróis porque não havia arte de inimigos.

## 4. Testes executados

Suíte Playwright (`tests/e2e/gameplay.spec.ts`, 16 testes) executada contra o servidor de desenvolvimento, contra o build de produção (`vite preview`) e contra a URL publicada:

1. Menu carrega; fase inicia com Bruno em `idle`, pés no chão (bbox do sprite ≤ 6 px do piso).
2. Andar → correr (vx > 250), parar por atrito, pular (vy < −200), aterrissar.
3. Dash: velocidade > 500, duração limitada, cooldown respeitado.
4. Combo: soco, soco, golpe pesado; nunca fica preso na pose.
5. Especial consome energia; sem energia, usa o golpe alternativo.
6. Troca T: Miyuki no mesmo x/y, animações de andar/correr/soco/chute/pulo/especial.
7. Moedas coletadas e pontuação.
8. Inimigo derrotado por golpes reais; jogador perde vida ao ser atingido.
9. Checkpoint alcançado; morte → tela "VOCÊ CAIU" → continuar no checkpoint com vida cheia.
10. Chefe: entrada, barra de vida, derrota, saída e tela de vitória.
11. Fase inteira percorrível a pé até a arena (buracos transponíveis).
12. Áudio procedural toca 12 efeitos e música sem erros.
13. iPhone paisagem (844×390, toque): controles aparecem, botão ▶ move e solta sem travar, PULAR pula, canvas ocupa a largura.
14–16. 1920×1080, 1366×768, 667×375: canvas ajustado sem corte.

Resultado: 16/16 passando no build de produção (ver seção 6 para a URL publicada). Também: `tsc --noEmit` sem erros, `vite build` ok (Phaser 1,48 MB / 338 KB gzip; jogo 87 KB / 26 KB gzip).

Screenshots reais em `art/screenshots/` (menu, idle/andar/correr/pular/dash/soco/pesado/especial do Bruno; idle/andar/soco/chute/pulo/especial da Miyuki; combate, dano, game over, chefe, vitória, avenida, becos, iPhone, resoluções).

## 5. Problemas que permanecem / não realizados

- Não foi testado em um iPhone físico: o teste mobile usa emulação do Chromium (toque, user-agent e viewport de iPhone). Safari iOS real não foi exercitado.
- Inimigos e chefe são variações de paleta dos heróis; arte própria exigiria novas referências.
- Bruno não tem quadros originais de chute, dano e queda (ver seção 3).
- Música e efeitos são sintetizados; não há trilha composta.
- Remapeamento de teclas não tem interface (as teclas ficam centralizadas em `InputManager`).

## 6. Publicação

- Commit do jogo publicado: `519f0aca675725b20b1d7024efdf4cfbde106562` (`main`, "test: capture stage segment screenshots by position", que inclui o commit principal `0bc7a3d feat: rebuild Santa Pancadaria stage one as a complete Phaser game`).
- Deployment Vercel: `dpl_3qTE5Tp4NirYEyxFS2qULQ5zsxHm`, target production, status READY (build 18 s), aliases https://santa-pancadaria.vercel.app e https://santa-pancadaria-bruno-02a0.vercel.app. Metadados do deploy confirmam `githubCommitSha = 519f0ac…`, ref `main`.
- Validação da versão publicada: o HTML em produção referencia `assets/index-DRHyOSYq.js`, o mesmo hash do build local; atlases, cenário, itens e retratos respondem 200; a suíte Playwright completa (16 testes) foi executada com `BASE_URL=https://santa-pancadaria.vercel.app` e passou 16/16; o menu foi aberto no navegador interno a partir da URL pública.
- Este relatório foi adicionado em um commit posterior (somente documentação), que gera um novo deploy idêntico em código.
