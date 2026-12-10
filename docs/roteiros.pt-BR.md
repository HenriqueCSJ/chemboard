# Roteiros do ChemBoard 0.1.0

Use **Menu → Roteiro da página…** para animar a página atual. Use **Menu → Roteiro de animação…** para montar uma aula de várias cenas. Os dois editores aceitam palavras-chave em português e inglês. [Guia de uso do ChemBoard](README.pt-BR.md) · [Referência completa de comandos](scenes.md)

## Qual editor usar

| Objetivo | Onde começar |
| --- | --- |
| Revelar, esconder, mover ou transformar objetos já desenhados | **Menu → Passos…**, pela interface visual. [Guia de passos](README.pt-BR.md#monte-passos-pela-interface) |
| Construir objetos, associar parâmetros e programar efeitos na página atual | **Roteiro da página…**. **Aplicar** monta a página. **Aplicar e apresentar** já inicia o ensaio. |
| Escrever uma aula com páginas novas, transições e cenas reutilizadas | **Roteiro de animação…**. Abra ou cole um roteiro e escolha **Compilar em novas páginas**. |
| Animar cópias de formas ou fórmulas desenhadas no quadro com instruções curtas | **Roteiro de animação…**, sem uma linha `scene` ou `cena` no início. Selecione a forma ou equação antes de abrir o editor para priorizá-la no exemplo inicial. |

## Primeiro roteiro de página

Em uma página vazia, abra **Roteiro da página…**, cole o bloco e escolha **Aplicar e apresentar**. A borda violeta aparece na abertura. **PgDn** revela o preenchimento e muda a borda para laranja. Outro **PgDn** faz a borda sumir. **PgUp** recupera o passo anterior.

```text
quadro 2400 1350
pagina "Preenchimento e borda"
retangulo amostra de 650 450 ate 1750 900 espessura 12 corpreenchimento #207b80 opacidadepreenchimento 0 corborda #754bb5

passo "Revelar o interior"
opacidadepreenchimento amostra 1 em 0,8s
junto corborda amostra #de6d21 em 0,8s

passo "Apagar só a borda"
opacidadeborda amostra 0 em 0,6s
```

- Cada linha tem uma instrução. Use `#` para comentar. Dê a cada objeto um nome único que comece com uma letra.
- O quadro padrão tem 2400 × 1350 unidades e a origem no canto superior esquerdo. Use `em X Y`, `centro X Y`, `abaixo de nome` ou `sobre nome` para posicionar objetos.
- Declare os objetos antes de usá-los. Uma ação antes do primeiro `passo` toca na abertura. Dentro do passo, as ações tocam em sequência. `junto` inicia com a ação anterior. Use `em 0,8s` para duração ou `atraso 0,5` para adiar a ação.
- Para reutilizar um objeto desenhado, clique com o botão direito e escolha **Nome no roteiro…**. Aplicar novamente reconstrói os objetos do roteiro. **Ctrl+Z** desfaz a aplicação. Se houver um erro de compilação, o quadro aplicado anteriormente fica disponível.

## Repetições e parâmetros

`para` ou `for` percorre um intervalo inclusivo. `enquanto` ou `while` repete enquanto a condição for verdadeira. `defina` ou `let` declara um número e `atribua` ou `set` o atualiza. Feche cada laço com `fim` ou `end`. Use `${…}` para inserir valores no nome, no texto ou em um argumento. Os laços são expandidos na compilação. Os passos criados dentro deles continuam aguardando o avanço do apresentador.

```text
quadro 2400 1350
para i = 1 ate 3
  circulo ponto${i} centro ${500 + 450*i} 700 tamanho 220 corpreenchimento #217e88 corborda #544d9d espessura 9
fim

defina j = 1
enquanto j <= 3
  passo "Desenhar ponto ${j}"
  desenha ponto${j} em 0,45s
  atribua j = j + 1
fim
```

Use `for i = 3 to 1 step -1` para contar para baixo. Em `while`, use comparações como `<`, `<=`, `>`, `>=`, `==` e `!=`. Atualize a variável da condição dentro do laço.

Para variar algo **durante a aula**, use um controle deslizante ou um parâmetro de gráfico. Neste exemplo, arraste o controle à mão ou avance para executar a varredura. O texto, o preenchimento e a borda acompanham o mesmo parâmetro com regras diferentes.

```text
slider amount "T = 0 [0; 1]" at 220 150 size 420
text reading "Progresso 0.00" at 220 230 size 46 plain
circle marker center 1000 670 size 340 thickness 12 filled
bind marker fillcolor from amount "T" #247c82 #f0a44e
bind marker bordercolor from amount "T" #6153a7 #b9375e
bind reading value from amount "T" decimals 2

step "Variar o parâmetro"
vary amount.T to 1 in 2s
```

Em português, `controle` e `vincula` correspondem a `slider` e `bind`. Para um efeito por passo numa forma fechada, use `corpreenchimento`, `corborda`, `opacidadepreenchimento` ou `opacidadeborda`. As opacidades vão de 0 a 1. A cor geral `cor` altera os dois canais.

## Mais efeitos e objetos

| Para fazer | Consulte |
| --- | --- |
| Escrever no quadro, traçar contornos e destacar trechos | `write`, `indicate`, `surround`, `underline`, `strike` e `camera`. [Efeitos de apresentação](scenes.md#scene) |
| Transformar fórmulas, mover termos e mapear átomos em uma reação | `transform`, `rewrite`, `copy` e `react`. A reação em roteiro usa cada molécula explícita dos dois lados. Para inferir coeficientes a partir do desenho, use **Passos… → Transformar reação**. [Efeitos de apresentação](scenes.md#scene) |
| Fazer um objeto seguir um traçado ou mostrar um detalhe ampliado | `path`, `travel` e `inset`. [Parâmetros, trajetos e detalhes](scenes.md#shared-parameters-paths-and-insets) |
| Mostrar curvas, ajustar parâmetros ou sombrear áreas | `chart`, `vary`, `follow`, `area` e `riemann`. [Gráficos e somas de Riemann](scenes.md#areas-and-riemann-sums) |
| Construir moléculas 3D, redes, matrizes e tabelas de caracteres | `molecula3d`, `rede`, `matriz` e `caracteres`. Use a ferramenta Mão para girar o modelo durante a animação. [Objetos espaciais e matrizes](scenes.md#spatial-drawings-and-matrices) |

O roteiro usa o subconjunto de LaTeX do quadro. Em uma linha de roteiro de página, escreva `equacao energia "E=h\nu"`. No formato compacto do editor de animação, `formula energia 140 420 110 #f5f7fc "E=h\\nu"` usa aspas no formato JSON, por isso a barra é duplicada.

## Aula com transição entre páginas

No início de cada cena, `roteiro pagina` habilita os mesmos comandos do **Roteiro da página**. Para levar um objeto à cena seguinte, dê a ele o mesmo nome em ambas, deixe suas poses visíveis no fim da primeira e na abertura da próxima e declare a duração da transição em milissegundos antes do primeiro passo da cena de destino.

```text
cena "Abertura" fundo #f2ede3
roteiro pagina
circulo marca centro 550 650 tamanho 200 corpreenchimento azul
passo "Aumentar a marca"
escala marca 1,3 em 0,8s

cena "Outro enquadramento" fundo #eaf1f6
roteiro pagina
circulo marca centro 1550 650 tamanho 320 corpreenchimento verde
transicao 1200 marca
passo "Encerrar"

cena "Recapitular" de "Abertura"
```

Use `cena "Exercício" usando "Abertura"` para reaproveitar os objetos da primeira cena e escrever novos passos. `de` copia os objetos e os passos. **PgDn** percorre a aula. **PgUp** volta pelos passos e pelas transições.

## Abra, compartilhe e ensaie

1. Baixe o [roteiro Química em movimento](../examples/quimica-em-movimento.chemboard) e use **Menu → Roteiro de animação… → Abrir arquivo…**. Compile em novas páginas. Você também pode [abrir o quadro JSON da demonstração](../examples/quimica-em-movimento.json) diretamente.
2. Use **PgDn** e **PgUp** para apresentar ou **Passos…** para conferir os rótulos. O roteiro tem sete cenas e 22 passos, com reações, simetria, dispersão de London, gráficos e estado sólido.
3. Use **Salvar roteiro** para levar o arquivo `.chemboard`. Use **Salvar quadro (.json)** para compartilhar as páginas prontas. Marque **Incluir roteiros editáveis** para que o destinatário possa abrir o código nos editores. Os passos compilados são preservados no JSON mesmo sem essa opção.
4. Veja outros roteiros completos em [Bohr–Rydberg](../examples/bohr-rydberg.chemboard), [simetria da água](../examples/ic677-simetria-agua.chemboard) e [células cúbicas](../examples/ic677-celulas-cubicas.chemboard).

## Limites de compilação

O arquivo de **Roteiro de animação** aceita até 400.000 caracteres. O compilador de página limita a expansão de laços, tabelas, moléculas, redes e efeitos. Ele também contabiliza o custo acumulado de páginas novas e cenas reutilizadas. Laços sem fim, expansões grandes e instruções inválidas são rejeitados antes de aplicar. A mensagem indica a linha ao detectar o problema. Reduza a quantidade de repetições ou divida a aula em roteiros menores. O quadro JSON admite até 64 MiB e tem sua própria verificação de passos. [Referência completa e limites](scenes.md)
