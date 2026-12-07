# Santa Pancadaria — Escopo do jogo e direções daqui pra frente

*Versão 1.0 · 07/12/2026 · baseado no jogo na v0.9 e no método do repositório
[Claude Code Game Studios](https://github.com/Donchitos/Claude-Code-Game-Studios) (MIT).*

Este documento é a referência de escopo do projeto. Ele tem quatro partes:

1. **O que aprendi** com o Claude Code Game Studios e o que vamos usar dele.
2. **O jogo em uma página** (brief), pilares e direção de arte.
3. **Revisão do projeto**: o que existe, o que está bom e o que precisa de atenção.
4. **Direções**: marcos, ordem de trabalho, riscos e decisões que são suas.

Itens marcados com *(proposta)* são sugestões minhas e esperam a sua decisão.

---

## 1. O que aprendi com o Claude Code Game Studios

O repositório é um "estúdio" de 49 agentes e cerca de 70 skills para Claude Code. Ele cobre
do conceito ao lançamento, com modelos de documento e verificações. Não instalei o estúdio aqui:
li o método e trouxe para este projeto só o que serve a um jogo que **já existe e já é
jogável**. Os pontos que vamos adotar:

| Ideia do framework | Como aplicamos no Santa Pancadaria |
|---|---|
| **Brief de uma página** (`game-brief`): pitch, loop, objetivo e derrota, features, fora do escopo, ordem de construção. "Se um campo precisa de um segundo parágrafo, você está escrevendo um GDD, não um brief." | A seção 2 deste documento é o nosso brief. |
| **Pilares falsificáveis** (3 a 5), cada um com um "teste de decisão", e **anti-pilares** (o que o jogo não é). | Seção 2.2. Toda feature nova precisa servir a pelo menos um pilar. |
| **MDA** (Sensação, Fantasia, Narrativa, Desafio...) para ordenar o que o jogador deve sentir. | Ranking na seção 2.2. |
| **Direção de arte própria do jogo**, em linhas fixas: humor, câmera e escala, formas, valores, paleta com papéis, detalhe, regras, assinatura. E uma regra forte: **cada tipo de inimigo tem a própria silhueta**, não uma cor nova sobre a mesma forma. | Seção 2.3, que vira a nossa bíblia de arte. A regra das silhuetas expõe o maior problema visual atual (seção 3.3). |
| **Chipset do gênero beat 'em up**: andar e parar por arena (seta GO), comida em caixotes, barra do inimigo atingido, combo que termina em queda, agarrar e arremessar no grupo, alinhamento de faixa, golpe que limpa o cerco. | Checklist da seção 3.2. |
| **Rigor `minimal` / `standard` / `full`**: o nível "mínimo" (brief, uma feature por sessão, verificada e commitada) chega a código funcionando mais barato, sem perder qualidade. | Adotamos o **mínimo**, com uma exceção: o **combate** recebe tratamento completo (o framework chama isso de `system_overrides`). |
| **Fases de produção e portões** (Conceito → Sistemas → Técnica → Pré-produção → Produção → Polimento → Lançamento). | Estamos entre **Pré-produção e Produção**: o loop é jogável, mas falta uma fatia vertical validada por pessoas. |
| **Fatia vertical**: um ciclo completo (início, desafio, resolução) em qualidade final. Prova que o pipeline entrega e mede a velocidade real. | Marco M2: a fase 1 inteira em qualidade final (seção 4). |
| **`/scope-check` e `/cut`**: comparar o escopo atual com o plano, propor cortes e manter uma lista de polimento. **Terminar um jogo é escolher o que não fazer.** | A lista "Fora do escopo" e a revisão de escopo a cada marco. |
| **Protocolo colaborativo**: Pergunta → Opções → Decisão → Rascunho → Aprovação. | Mudanças grandes (escopo, história, estilo) passam por você antes de virar código. |
| **Arquivo de estado da sessão** (`production/session-state/active.md`): "o arquivo é a memória, não a conversa". | *(proposta)* Um `docs/ESTADO_ATUAL.md` curto, atualizado a cada versão. |
| **Testes com evidência; o jogo testado por uma pessoa é o teste real.** O relatório separa o que passou, o que está quebrado e o que foi suposto. | Toda versão termina dizendo o que foi testado de verdade e o que ainda não foi jogado por uma pessoa. |

O que **não** vamos adotar: os 49 agentes, os hooks, o `project.yaml` e os GDDs por sistema.
Para um projeto do nosso tamanho, com uma pessoa decidindo, isso seria cerimônia sem retorno.
É o próprio framework que recomenda o nível mínimo por padrão.

---

## 2. O jogo em uma página (brief)

**Pitch:** um beat 'em up de rua em pixel art 16-bit, noir e neon, em que um casal que voltou do
Japão para o Brasil enfrenta, no soco, uma seita de líderes manipuladores que domina a cidade.

**Gênero:** beat 'em up de rolagem lateral, 2.5D (rua com faixa de profundidade).

**Controles:** A/D ou ←/→ andar · W/S ou ↑/↓ profundidade · Espaço pular · Shift esquiva ·
J golpe e combo · K especial ou arremesso · T trocar de herói · P pausa. Joystick virtual no celular.

**Pergunta que o jogo precisa responder:** derrotar uma onda de capangas, trocando entre Bruno
e Miyuki, continua divertido por 20 a 30 minutos, até o fim da fase 5?

**Ganchos (o que o torna este jogo, e não "mais um beat 'em up"):**
- **Dupla na mesma partida:** troca instantânea entre Bruno (força, choque azul) e Miyuki
  (velocidade, meia-lua rosa), mantendo a posição.
- **Sátira brasileira:** vilões que encarnam o abuso de poder de líderes manipuladores. O alvo é
  a manipulação, nunca os fiéis comuns.
- **Noir de bolso com neon:** cidade fria e dessaturada em que só a luz tem cor.

**Visual e referências:** pixel art 16-bit com acabamento moderno (sel-out, luz de recorte,
paleta por personagem). Referências de clima: Streets of Rage 4 (fluidez do combate), Final
Fight (estrutura de arena), Max Payne GBA (noir, quadrinhos, marcas da violência). Usamos só o
clima e a técnica, nunca a arte, os personagens ou as fases desses jogos.

**Primeiro minuto:** o jogador escolhe Bruno ou Miyuki. A fase abre com três quadros de HQ na
chuva do centro. Ele anda, quebra um caixote, pega moedas. Logo surge a primeira dupla de
capangas, a câmera trava e o combo J-J-J derruba o primeiro deles. A seta GO aponta o caminho.
Na segunda onda o jogo sugere a troca (T): a meia-lua da Miyuki pega dois de uma vez. É aí que
o gancho paga.

**Desafio:** a primeira ameaça real é a onda 3 da fase 1 (armado + atirador). Cada fase acaba
num chefe com fases de combate. Perder todas as vidas leva ao game over com "continuar".

**Loop central:**
- Andar → a arena trava → derrotar a onda, usando o cenário (armas, caixotes, arremessos) → GO.
- Encher a barra de especial batendo, gastar no momento certo, trocar de herói para a situação.
- A cada fase: um chefe e a pontuação final com bônus de tempo e de vidas.

**Objetivo e derrota:** vencer as 5 fases e a Pastora Naira, nas duas etapas. Cada vida perdida
renasce no lugar; sem vidas, game over. Recorde por pontuação.

**Features** (`[x]` existe, `[ ]` falta):
- [x] Dois heróis jogáveis com troca instantânea, combo, ataque de corrida, especial e esquiva
- [x] Arenas com trava e GO; 6 tipos de inimigo; agarrão e arremesso que derruba quem estiver na frente
- [x] 4 armas de rua com durabilidade; caixotes com comida e moedas
- [x] 5 fases com tema, eventos (chuva, neve, trem, festa, alarme) e chefe com etapas
- [x] Menu, pausa, game over, continuar, tela de fase concluída, final
- [x] Celular (joystick virtual, paisagem) e desktop
- [ ] Barra de vida do inimigo atingido
- [ ] Inimigos com silhueta própria (hoje são recolorações dos heróis)
- [ ] Menu de opções: volume, reduzir clarões, remapear teclas, dificuldade
- [ ] Controle (gamepad)

**Seus sistemas:**
- combate (combo, especial, esquiva, agarrão, armas) · na fatia
- troca de heróis · na fatia
- ondas e arenas · na fatia
- chefes com etapas · na fatia
- história em quadrinhos entre as fases · versão mínima
- co-op local · depois (proposta)
- dificuldade e opções · depois

**Manter** (o que já funciona e não muda sem perguntar):
- Visual dos heróis aprovado: Bruno de boné preto, moletom vinho e efeito azul; Miyuki de óculos, camiseta branca, shorts azul-marinho e efeito rosa.
- Letreiros e placas **sem texto**.
- Vilões satirizam líderes manipuladores, não a fé de ninguém.
- Gradação noir com neon como única cor forte.
- Áudio procedural (sem samples licenciados).

**Evitar:**
- Copiar arte, personagens, fases ou ROMs de jogos comerciais.
- Emoji ou símbolos de fonte como arte.
- Escuro que esconde o chão e prejudica a leitura da luta.
- Efeitos de tela cheia em tempo real que derrubem o FPS (bloom, overlays aditivos).

**Fora do escopo** (a lista que salva o projeto):
- Multijogador online.
- Modificação de ROM ou de jogos comerciais (o plano CPS-1 antigo está encerrado; ver 3.4).
- Mais de 5 fases antes de a fatia vertical estar aprovada.
- Árvore de habilidades, RPG, loja, economia.
- Motor 3D ou troca de engine.

**Ordem de construção:** ver a seção 4. O risco primeiro: provar que a fase 1 inteira é
divertida em qualidade final, antes de polir as outras quatro.

### 2.2 Pilares

**Fantasia central:** *você e sua parceira são duas pessoas comuns que dão um basta, no soco,
a quem lucra manipulando os outros.*

**Ranking MDA:**

| # | Estética | Como entregamos |
|---|---|---|
| 1 | **Sensação** | Impacto do golpe (hitstop, faíscas, tremor, marcas no chão), neon, áudio |
| 2 | **Desafio** | Ondas que pedem posicionamento, chefes com etapas, pontuação |
| 3 | **Fantasia** | Dupla de heróis comuns contra a seita |
| 4 | **Narrativa** | Sátira em quadrinhos e falas dos vilões, sempre curta |
| — | Descoberta, Expressão, Submissão | Não são o foco: é um arcade de 30 minutos |

**Pilar 1: cada golpe se sente.**
Nenhuma ação de ataque sai sem resposta visual e sonora em menos de 100 ms.
*Teste:* entre um efeito bonito e um golpe que se sente, escolha o golpe que se sente.
*Arte:* faíscas, deformação e marcas servem ao impacto. *Áudio:* cada tipo de golpe tem o próprio
som. *Técnica:* nada pode derrubar o FPS durante a luta.

**Pilar 2: a dupla é a estratégia.**
Trocar de herói precisa ser uma decisão tática, não um enfeite.
*Teste:* uma onda ou chefe novo deve ter uma situação em que um herói é claramente melhor.
*Design:* inimigos rápidos favorecem a Miyuki e grupos e pesados favorecem o Bruno.
*Arte:* as cores dos efeitos (azul e rosa) nunca se repetem em inimigos.

**Pilar 3: a cidade é noir, a luz é neon.**
Tudo o que não é fonte de luz é frio e dessaturado; cor forte é luz, herói ou perigo.
*Teste:* um asset novo que traga cor saturada sem ser luz, herói ou ameaça está errado.
*Arte:* gradação `noir()` em todos os cenários. *Legibilidade:* o chão e os lutadores nunca somem.

**Pilar 4: sátira com alvo certo.**
Rimos do abuso de poder, da extorsão e do marketing da fé, nunca de quem crê.
*Teste:* uma fala ou visual que zomba de fiéis comuns, ou de uma religião real, sai.
*Narrativa:* os chefes são caricaturas de comportamento, não de crença.

**Anti-pilares (o que não somos):** não somos jogo de luta 1x1 com lista de golpes; não somos RPG
de progressão; não somos gore (as marcas de impacto são escuras, pequenas e somem); não somos
paródia de um jogo comercial.

### 2.3 Direção de arte (bíblia resumida)

- **Humor:** noite fria de cidade grande, perigosa e viva; a luz é a única promessa.
- **Câmera e escala:** 2.5D lateral, 960×540 nativos, escala por inteiro, pixels arredondados
  (`roundPixels`), filtro NEAREST nas camadas de cenário.
- **Formas:** heróis com silhueta aberta e diagonal (ação); capangas largos e quadrados;
  inimigos rápidos finos e angulosos; chefes com uma forma exagerada que os identifica de longe.
- **Valores:** heróis e perigos são os pontos mais claros e contrastados; o fundo fica numa
  faixa estreita e mais escura; o chão fica um degrau mais claro que a parede, para ler a profundidade.
- **Paleta com papéis:** neon magenta e ciano para luz; azul (Bruno) e rosa (Miyuki) **exclusivos
  dos heróis**; laranja e vermelho para ameaça e projéteis; azul-aço dessaturado para o mundo.
  Sombras frias e violeta, luzes quentes.
- **Detalhe:** em rostos, mãos, armas e letreiros de neon; nunca atrás da área de luta.
- **Regras:** uma densidade de pixel por camada; contorno seletivo (sel-out) nos personagens;
  sombreamento em 3 a 4 faixas com mudança de matiz; letreiros sem texto.
- **Assinatura:** o neon que pulsa, falha e acende a parede, e a abertura de fase em quadrinhos.
- **Falhas a evitar** (checagem do framework): suavização ligada em pixel art; câmera em
  subpixel; dois tamanhos de pixel na mesma tela; paleta pronta sem papéis.

---

## 3. Revisão do projeto (estado na v0.9)

### 3.1 O que existe

- **Código:** Phaser 3.90 + TypeScript + Vite, cerca de 3.900 linhas em `src/`, organizadas em
  cenas, entidades, combate, mundo, efeitos, áudio, controles e UI. Os dados de balanceamento
  ficam em `src/game/config/` (heróis, inimigos, chefes, armas).
- **Conteúdo:** 2 heróis, 6 inimigos (capanga, armado, ligeira, brutamontes, atirador, elite),
  5 chefes, 4 armas, 5 fases com eventos próprios e final.
- **Pipeline de arte:** Python (sprites remasterizados, cenários pixelizados, neon, chão) e um
  baker em three.js para os objetos. Tudo é regenerável por `npm run sprites | bake | stages`.
- **Testes:** 29 testes e2e com Playwright (movimento, combate, ondas, vidas, chefes, metrô,
  áudio, celular, resoluções). O FPS é medido à mão.
- **Deploy:** Vercel com cache imutável dos assets.
- **Docs:** README (com histórico de versões), `RELATORIO_ENTREGA.md` (16 seções) e dois documentos antigos.

### 3.2 Checklist do gênero (chipset beat 'em up)

| Padrão do gênero | Situação |
|---|---|
| Andar e parar por arena, com seta GO | ✅ |
| Comida e pontos em caixotes | ✅ (caixotes, coxinha, pastel, refri, coração) |
| **Barra do inimigo atingido** (nome e vida no topo) | ❌ só o chefe tem barra |
| Combo que termina em queda | ✅ J-J-J termina no golpe pesado |
| Agarrar e arremessar no grupo | ✅ o corpo arremessado derruba quem estiver na frente |
| Alinhamento de faixa (golpe não erra por estar um pouco acima ou abaixo) | ⚠️ há tolerância de faixa, mas não há o "empurrãozinho" de alinhamento |
| Golpe que limpa o cerco | ⚠️ o especial custa energia, não vida: escolha válida, mas não há saída de emergência sem energia |
| Armas que quebram | ✅ |
| Elenco de heróis com golpes diferentes | ✅ (2) |
| Co-op local, a escolha clássica do gênero | ❌ *(proposta: avaliar depois da fatia)* |

### 3.3 Pontos fortes

- O loop está completo de ponta a ponta (menu → 5 fases → final) e é coberto por testes.
- O acabamento visual subiu muito entre a v0.6 e a v0.9, com regras claras (sel-out, gradação noir, neon pré-calculado).
- Os assets são todos autorais e regeneráveis por script; o áudio é procedural e sem licenças.
- O desempenho foi tratado como requisito: culling, brilho pré-calculado, FPS medido a cada versão.

### 3.4 Problemas e riscos encontrados

**Críticos**
1. **Resquícios do plano de modificação de ROM.** `docs/MOD_ARCADE.md` e `tools/cps1_*.py`,
   `proof_graphics_patch.py` e `tile_replace_experimental.py` são de um plano antigo para
   alterar a ROM de um arcade comercial (Captain Commando). O jogo atual não usa nada disso.
   Manter isso no repositório é risco de propriedade intelectual e confunde quem chega.
   *(proposta: remover do repositório, mantendo só uma nota histórica.)*
2. **Inimigos são recolorações dos heróis.** A regra de silhuetas do framework (e do gênero) é
   violada: em luta cheia, capanga, armado e elite se confundem com o herói e entre si. É o maior
   ganho visual possível agora.

**Importantes**
3. **Documentação divergente.** `MOD_ARCADE.md` descreve outras fases ("Último Trem de Tóquio"…)
   e `UNIVERSAL_MODDER_WORKFLOW.md` chama o jogo de "plataforma". Este documento passa a ser a
   referência de escopo. *(proposta: arquivar os dois em `docs/historico/`.)*
4. **Nomes internos dos chefes não batem com os nomes do jogo** (`domneon` é o Pastor Neon,
   `ferrugem` é o Bispo Ostentação etc.). Isso confunde a manutenção.
5. **Peso do repositório:** cerca de 137 MB de histórico; as capturas de `art/screenshots` (54 MB)
   são regravadas pelos testes a cada execução e incham o git. *(proposta: gerar as capturas só
   quando pedido, ou tirá-las do versionamento.)*
6. **Testes sensíveis a tempo:** dois testes dependiam de tempo de parede, um já corrigido com
   `walkTo` na v0.9. Não há testes de unidade para regras de combate e dados.
7. **Nenhuma pessoa jogou as versões recentes de forma registrada.** Pela regra do framework, o
   teste real é o jogo nas mãos de alguém; os testes automatizados só provam que nada quebrou.

**Menores**
8. **Acessibilidade:** clarões de tela (relâmpago, faíscas, alarme, golpe final) sem opção para
   reduzir; sem remapeamento; sem gamepad.
9. **Dificuldade sem curva escrita:** valores ajustados à mão, sem documento de curva.
10. **Sensibilidade da sátira:** os títulos dos chefes (Pastor, Bispo, Apóstola, Profeta,
    Pastora) são explicitamente religiosos. Funcionam dentro do Pilar 4, mas cada fala e visual
    novo precisa passar pelo teste do pilar.

---

## 4. Direções: marcos e ordem de trabalho

A ordem segue o princípio do framework: **o risco primeiro**. Prove que o combate é divertido
em qualidade final numa fase antes de produzir as outras quatro.

### M1 — Higiene e fundação (curto)
*Objetivo:* o projeto fica limpo, documentado e com uma única fonte de verdade.
- **Obrigatório:** remover as ferramentas e o plano de ROM (3.4.1); arquivar os docs antigos;
  `docs/ESTADO_ATUAL.md` (memória entre sessões); padronizar os ids dos chefes.
- **Desejável:** parar de versionar as capturas regravadas pelos testes; testes de unidade para
  dano, combo e durabilidade de armas.
- **Pronto quando:** nenhum arquivo do repositório fala de ROM ou de outro jogo como plano atual,
  e os 29 testes passam.

### M2 — Fatia vertical: a fase 1 em qualidade final
*Objetivo:* responder à pergunta do brief para a fase 1, com uma pessoa jogando.
- **Obrigatório:** silhuetas próprias para capanga, armado e ligeira (os três da fase 1); barra
  de vida do inimigo atingido; alinhamento de faixa nos golpes; curva de dificuldade da fase 1
  escrita e ajustada; pelo menos uma sessão de playtest registrada (o que divertiu, o que irritou).
- **Desejável:** falas curtas dos capangas e do Pastor Neon em balões de HQ; som de impacto por arma.
- **Pronto quando:** uma pessoa joga a fase 1 do início ao chefe e diz que jogaria de novo; FPS ≥ 50
  na medição de referência; nenhum bug bloqueante. Medir também **quanto tempo a fatia levou**:
  esse é o ritmo real para estimar M3.

### M3 — Produção de conteúdo: fases 2 a 5
*Objetivo:* levar as fases 2 a 5 ao padrão da fatia.
- **Obrigatório:** silhuetas para brutamontes, atirador e elite; cada chefe com leitura e padrão
  próprios; uma situação por fase que favoreça um herói (Pilar 2).
- **Desejável:** um momento único por fase (o trem do metrô é o modelo); quadrinhos curtos entre as fases.
- **Revisão de escopo** no início e no meio do marco: o que entrou que não estava no brief?

### M4 — Polimento e acessibilidade
- Menu de opções: volumes, reduzir clarões, remapear teclas, dificuldade (fácil, normal, difícil).
- Gamepad.
- Teste em celulares reais (FPS e controles), não só em emulação.
- Lista de polimento vinda dos playtests.

### M5 — Lançamento
- Decidir o destino: só o link Vercel, itch.io ou outra loja (muda os requisitos).
- Checklist de lançamento: página, capturas atualizadas, créditos, licenças, versão 1.0.
- Congelar features numa data antes do lançamento; depois dela, só correções.

### Depois do 1.0 (só se a fatia provar o jogo)
- Co-op local (dois jogadores na mesma tela), a escolha clássica do gênero e natural para um casal.
- Modo de sobrevivência por ondas.
- Mais heróis ou golpes novos ao longo das fases.

---

## 5. Riscos

| Risco | Prob. | Impacto | Mitigação |
|---|---|---|---|
| Propriedade intelectual (resquícios de ROM, referências próximas demais) | Média | Alto | M1 remove os resquícios; o Pilar 3 e a lista Evitar proíbem cópia |
| Sátira lida como ataque à fé | Média | Alto | Teste do Pilar 4 em cada fala e visual; revisão sua antes de publicar |
| Produzir as 4 fases antes de provar a diversão | Alta | Alto | M2 vem antes de M3; nada de fase nova antes da fatia aprovada |
| Polimento visual sem fim, sem ganho de jogabilidade | Alta | Médio | Pilares como filtro; revisão de escopo a cada marco |
| Desempenho em celulares fracos | Média | Médio | FPS medido a cada versão; teste em aparelho real no M4 |
| Repositório pesado demais | Média | Baixo | Capturas fora do versionamento (M1) |

---

## 6. Decisões que são suas

1. **Objetivo do jogo:** hobby/portfólio, lançamento gratuito (itch.io) ou venda? Isso muda o M5 e o tamanho do corte.
2. **Remover as ferramentas e o plano de ROM** do repositório (recomendo sim)?
3. **Co-op local:** entra no 1.0 ou fica para depois?
4. **Nomes e títulos dos chefes:** mantemos os títulos religiosos atuais (Pastor, Bispo, Apóstola,
   Profeta, Pastora) dentro do Pilar 4, ou suavizamos para cargos inventados da Ordem dos Iluminados?
5. **Quem vai jogar o playtest do M2** e como registramos o retorno?

## 7. Como vamos trabalhar daqui pra frente

- **Uma feature por sessão:** nomear, construir, verificar (testes e capturas) e commitar.
- **Pergunta → opções → decisão → rascunho → aprovação** para mudanças de escopo, história ou estilo.
- **Toda feature nova cita o pilar que serve**; se não serve a nenhum, vai para "Fora do escopo".
- **Todo relatório de versão diz o que foi testado de verdade e o que ainda não foi jogado por uma pessoa.**
- **Este documento é atualizado a cada marco** (features marcadas, cortes registrados com motivo e data).
