# SANTA PANCADARIA — Plano de modificação arcade CPS-1

## Fonte e segurança
A ROM fornecida pelo usuário é `captcomm.zip` (conjunto arcade CPS-1), não a versão SNES. **Nunca versionar arquivos de ROM, gráficos originais ou dumps de memória no GitHub.** Trabalhar localmente, manter original intacto e distribuir somente patches/dados autorais. O editor CCREE é direcionado ao *Captain Commando Readjusted (CAPTRE) v1.2*, e NÃO deve ser presumido compatível com o conjunto original sem conversão.

## Identidade visual canônica
- **Bruno**: boné preto, barba/bigode, moletom vinho, bolsa transversal preta, calça cargo escura, tênis; efeitos azuis. Corpo adulto, expressivo, golpes de rua.
- **Miyuki**: cabelo preto longo, óculos, camiseta branca larga, bolsa transversal preta, shorts azul-marinho, tênis; efeitos rosa. Corpo adulto, chutes acrobáticos.
- Referência: arte aprovada pelo usuário em 2026-10-10, com poses parado/andar/correr/pular/ataque 1/ataque 2/especial. Não substituir por desenhos geométricos.

## História — casal Brasil/Japão
Bruno e Miyuki viveram anos no Japão e voltam ao Brasil para recomeçar. Uma organização fictícia de líderes manipuladores, **Ordem dos Iluminados**, usa extorsão, marketing religioso e violência para dominar bairros. O casal enfrenta os capangas para recuperar a própria liberdade. A sátira mira abuso de poder e oportunismo, não fiéis comuns.

## Progressão de fases (alvos de arte, não implementados)
1. **Último Trem de Tóquio**: rua japonesa chuvosa, letreiros neon, estação e fábrica; inimigos missionários caricatos. Cores azul/roxo e chuva.
2. **Bem-vindos ao Brasil**: terminal urbano e centro de Curitiba, ônibus, pixações, comércio e vielas; chefe Bispo Ostentação. Paleta laranja/magenta.
3. **Marcha dos Escolhidos**: bairros industriais, depósito de doações e caminhões, barricadas; chefe Apóstolo do Caos. Paleta ferrugem/verde.
4. **Profecia do Apocalipse**: estúdio de transmissão e megatelões, antenas e sirenes; chefe Profeta do Apocalipse. Paleta vermelho/ciano.
5. **O Grande Templo**: salão de luxo, cofres e palco; **Pastora Naira**, três fases de combate. Dourado, vermelho e roxo.

## Vozes dos vilões
'A PAZ DO SENHOR, VARÃO!', 'TÁ AMARRADO!', 'CADÊ OS OBREIROS?!', 'RECEBA ESSA REVELAÇÃO!', 'DESCE O MANTO!', 'FOI PROVAÇÃO!'. Bruno e Miyuki NÃO usam essa linguagem.

## Marcos técnicos e critérios de pronto
- [x] Identificar o arquivo de ROM arcade e chips esperados.
- [ ] Verificar hashes contra variante e revision exata suportada pelo patcher.
- [ ] Extrair e documentar tilemaps, paletas e sprites CPS-1; reconstruir frames e índices.
- [ ] Construir pipeline **imagem autoral → paleta indexada → tiles CPS-1 → patch reversível**.
- [ ] Substituir frames completos dos dois protagonistas (incluindo hitboxes e animações, se necessário).
- [ ] Substituir fundos e elementos dos cenários, não apenas mudar tonalidades.
- [ ] Ajustar textos e inimigos sem corromper dados de jogo.
- [ ] Testar em emulador compatível (entrada, luta, mudança de fase, chefes, final).
- [ ] Gerar patch e instruções de aplicação local, sem arquivos originais.

**Status honesto:** planejamento de mod e validação de conteúdo concluídos; a ROM ainda não foi alterada. A versão browser é protótipo independente, não modificação do arcade.
