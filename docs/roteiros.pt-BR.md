# Roteiros do ChemBoard

[v0.2.0-rc.3](../CHANGELOG.md) · [Guia do ChemBoard](README.pt-BR.md) · [Tablet e passador de slides](aula.pt-BR.md) · [Referência bilíngue de comandos](scenes.md)

Comece pelo [primeiro roteiro](#primeiro-roteiro-de-página) para testar uma animação em dois passos. Depois experimente [controles deslizantes](#repetições-e-parâmetros), [reações e modelos 3D](#reações-e-modelos-3d) ou uma [aula com transições](#aula-com-transição-entre-páginas).

## Qual editor usar

| Objetivo | Onde começar |
| --- | --- |
| Revelar, esconder, mover ou transformar objetos já desenhados | **Menu → Passos…**, pela interface visual. Em páginas com roteiro, o painel serve para conferir e ensaiar a sequência. |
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

- Cada linha tem uma instrução. Use `#` ou `//` no começo da linha para comentar. Você pode misturar os comandos em português e inglês no roteiro de página.
- Dê a cada objeto um nome único, como `amostra1` ou `amostra_a`. O nome diferencia maiúsculas de minúsculas. Evite espaços, pontos e palavras reservadas como `x`, `y`, `centro` e `tudo`. Em `curva.T`, o ponto separa o gráfico do parâmetro.
- O quadro padrão tem 2400 × 1350 unidades e a origem no canto superior esquerdo. Use `em X Y`, `centro X Y`, `abaixo de nome` ou `sobre nome` para posicionar objetos.
- Declare os objetos antes de usá-los. Ações antes do primeiro `passo` começam na abertura. Dentro do passo, elas ocorrem em sequência. `junto` inicia com a ação anterior. Use `em 0,8s` ou `em 800ms` para duração, `atraso 0,5` para adiar uma ação e `espera 0,5` para pausar o passo. `cascata` escalona os alvos da mesma instrução.
- Use cores por nome, canetas `p0` a `p7` ou códigos hexadecimais de 3, 4, 6 ou 8 dígitos. Em `#RGBA` e `#RRGGBBAA`, o último componente controla a opacidade.

### Aproveite desenhos da página

1. Clique com o botão direito no desenho e escolha **Nome no roteiro…**. Para uma molécula, o nome abrange os átomos e as ligações. O editor lista os desenhos nomeados.
2. Use o nome diretamente em uma ação, como `aparece amostra`. Um objeto sem ação de entrada já aparece na abertura. Para trazer de volta um objeto que saiu, coloque a nova entrada em outro passo.
3. **Aplicar** recompõe os objetos e efeitos criados pelo roteiro. Para guardar uma variação manual, selecione um objeto gerado e use **Ctrl+D**. A cópia recebe um nome independente, como `amostra_copy`, e permanece quando você aplica o roteiro novamente.
4. **Ctrl+Z** desfaz a aplicação. Um erro de compilação indica a linha e mantém a página anterior.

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

Use `para i = 3 ate 1 passo -1` para contar para baixo. Em `enquanto`, use comparações como `<`, `<=`, `>`, `>=`, `==` e `!=` ou uma expressão numérica em que zero significa falso. Atualize a variável da condição dentro do laço. Uma variável declarada dentro do bloco vale apenas naquela repetição.

As expressões aceitam `+`, `-`, `*`, `/`, `^`, parênteses, `pi`, `e`, `exp`, `ln`, `log` (base 10), `sqrt`, `abs`, `sin`, `cos` e `tan`. As funções trigonométricas recebem radianos.

Para variar algo **durante a aula**, use um controle deslizante ou um parâmetro de gráfico. Neste exemplo, arraste o controle à mão ou avance para executar a varredura. O texto, o preenchimento e a borda acompanham o mesmo parâmetro com regras diferentes.

```text
controle ajuste "T = 0 [0; 1]" em 220 150 tamanho 420
texto leitura "Progresso 0.00" em 220 230 tamanho 46
circulo marca centro 1000 670 tamanho 340 espessura 12 corpreenchimento #247c82
vincula marca corpreenchimento de ajuste "T" #247c82 #f0a44e
vincula marca corborda de ajuste "T" #6153a7 #b9375e
vincula leitura valor de ajuste "T" casas 2

passo "Variar o parâmetro"
varia ajuste.T ate 1 em 2s
```

`controle` e `vincula` correspondem a `slider` e `bind`. A mesma variável pode controlar `x`, `y`, `angulo`, `escala`, `largura`, `altura`, as extremidades de uma linha ou seta livre (`x1`, `y1`, `x2`, `y2`) e o primeiro número de um texto (`valor`). Experimente inserir `vincula marca x de ajuste "700 + 1000*T"` antes do passo para mover o círculo enquanto as cores mudam.

Em formas fechadas, use `corpreenchimento`, `corborda`, `opacidadepreenchimento` ou `opacidadeborda` para controlar cada parte. As opacidades vão de 0 a 1. Mudar a cor de um preenchimento com opacidade zero mantém o interior transparente. A cor geral `cor` altera as duas cores.

## Mais efeitos e objetos

| Para fazer | Consulte |
| --- | --- |
| Escrever, desenhar e controlar a visibilidade | `escreve`, `desenha`, `aparece`, `cresce`, `some`, `apaga`, `encolhe` e `esmaece`. [Efeitos de apresentação](scenes.md#scene) |
| Destacar termos | `destaca`, `pisca`, `balanca`, `contorna`, `sublinha` e `risca`. Em `risca eq1 "x" 2 fica`, o número seleciona a segunda ocorrência e `fica` mantém o risco. |
| Transformar objetos e reescrever equações | `transforma a em b` substitui o original. `copia a em b` o preserva. Em `reescreve a em b`, use a mesma marca `\term{nome}{…}` nas duas equações para identificar um termo ambíguo. |
| Mover, girar e mudar de escala | `move a para 1200 600` posiciona o centro. `move a por 300 0` desloca 300 unidades. `gira a 30` usa graus e `escala a 1,5` amplia. |
| Seguir um traçado ou mostrar um detalhe ampliado | `trajeto`, `percorre` e `detalhe`. [Parâmetros, trajetos e detalhes](scenes.md#shared-parameters-paths-and-insets) |
| Mostrar curvas, ajustar parâmetros ou sombrear áreas | `grafico`, `funcao`, `parametro`, `varia`, `segue`, `area` e `riemann`. Uma curva com nome permite exibir um valor integral ou uma soma com até 256 retângulos. [Gráficos e somas de Riemann](scenes.md#areas-and-riemann-sums) |
| Construir moléculas 3D, redes, matrizes e tabelas de caracteres | `molecula3d`, `rede`, `matriz` e `caracteres`. Use a ferramenta Mão para girar o modelo durante a animação. [Objetos espaciais e matrizes](scenes.md#spatial-drawings-and-matrices) |

O roteiro usa o subconjunto de LaTeX do quadro. Em uma linha de roteiro de página, escreva `equacao energia "E=h\nu"`. No formato compacto do editor de animação, `formula energia 140 420 110 #f5f7fc "E=h\\nu"` usa aspas no formato JSON, por isso a barra é duplicada.

### Trajetos e câmera

`trajeto` aceita de 2 a 128 pares `x,y` com ponto decimal. Acrescente `angular` para unir os pontos por segmentos retos. `percorre` também aceita uma linha, uma seta livre ou um traço à mão nomeado. Neste exemplo, cada `camera` ocupa um avanço do passador.

```text
circulo marca centro 500 700 tamanho 90 corpreenchimento azul
trajeto curva "500,700 880,410 1430,520 1830,700" oculto
camera 300 200 2050 980
passo "Acompanhar a marca"
percorre marca por curva em 2s rastro cor azul
camera tudo
```

`camera marca margem 80` enquadra um objeto. `camera tudo` retorna ao quadro inteiro. Em páginas montadas à mão, apagar as paradas preserva a ordem dos passos. **Desfazer** recupera as vistas. Para alterar paradas de um roteiro editável, ajuste as instruções de câmera na origem.

### Reações e modelos 3D

- **No roteiro**, `reage h1, h2, oxigenio em agua1, agua2` precisa de cinco objetos moleculares. Declare cada cópia com seu próprio nome. Reserve um passo para a reação e deixe os produtos sem entrada anterior. Acrescente `some` para retirar os reagentes. Sem essa opção, eles ficam esmaecidos. Veja a segunda cena de [Química em movimento](../examples/quimica-em-movimento.chemboard).
- **No desenho**, use uma página sem roteiro. Coloque moléculas editáveis dos dois lados de uma seta. Selecione a seta e escolha **Animar reação**. Inclua as demais estruturas na seleção se estiverem em outras linhas. Quando o desenho já está balanceado, o ChemBoard preserva as quantidades. Caso contrário, sugere coeficientes se houver uma única proporção positiva que conserve átomos e carga.
- **Na prévia**, informe a proporção se houver várias soluções. Se não houver solução positiva, confira as espécies incluídas e as cargas. Cada coeficiente deve ser inteiro de 1 a 99, com até 128 átomos por lado. Escolha **Adicionar passo da reação** para aproveitar um desenho compatível ou **Criar página animada** quando a prévia exigir outra página.
- **Do desenho 2D ao modelo 3D**, selecione a molécula, escolha **Animar em 3D**, confira a prévia e use **Adicionar ao passo**. Para usar um modelo no roteiro, escolha **Ver em 3D → Inserir modelo 3D**. Abra **Roteiro da página…** para consultar o nome do modelo e os identificadores dos átomos. [Exemplo com eixos e matrizes](scenes.md#spatial-drawings-and-matrices)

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

Use `cena "Exercício" usando "Abertura"` para reaproveitar os objetos da primeira cena e escrever novos passos. `de` copia os objetos e os passos. A transição aceita de 100 a 6.000 ms. Separe por espaços os nomes dos objetos que atravessam a mudança de página. Mantenha texto e fonte iguais se quiser levar um rótulo de uma página para outra.

Cada compilação insere páginas depois da página atual. Para preservar a sequência anterior, selecione a última página dela antes de compilar outra aula. Se uma edição em **Roteiro da página…** quebrar uma transição existente, o ChemBoard preserva a página. Corrija as poses e a transição em **Roteiro de animação…** e compile a nova versão.

### Movimento compacto

Em uma página com desenhos, selecione uma forma, abra **Roteiro de animação…** e consulte **Objetos do roteiro**. O exemplo inicial nomeia até 12 formas ou fórmulas compatíveis, começando pela seleção. Se a forma se chamar `forma1`, uma linha `passo Deslocamento` seguida de `mover forma1 160 0 1200` cria um movimento de 160 unidades em 1,2 s numa cópia da página.

Nesse formato, ações de um passo começam juntas. Use `depois 250` para atrasar uma em 250 ms. Cada objeto aceita uma ação por passo. Em `transformar a b 1200`, `b` é a pose de destino e o objeto transformado continua se chamando `a`. [Comandos e exemplos do formato compacto](scenes.md#compact-motion-syntax)

## Abra, compartilhe e ensaie

1. Baixe o [roteiro Química em movimento](../examples/quimica-em-movimento.chemboard) e use **Menu → Roteiro de animação… → Abrir arquivo…**. Compile em novas páginas. Você também pode [abrir o quadro JSON da demonstração](../examples/quimica-em-movimento.json) diretamente.
2. Use **PgDn** e **PgUp** para avançar e voltar pelos passos e pelas transições. O roteiro tem sete cenas e 22 passos, com reações, simetria, dispersão de London, gráficos e estado sólido. Se você iniciou o ensaio pelo painel **Passos…**, **Esc** recupera a página, a vista, a seleção e o painel de origem, mesmo após uma página sem animações. [Guia de apresentação](aula.pt-BR.md)
3. Para distribuir uma cópia estática, use **Menu → Exportar PDF…**. O PDF registra as posições, as cores e os valores ao fim de cada passo. Escolha **Resumo** para guardar o último estado visível de cada parada ou **Passo a passo** para a sequência. [PDF para os alunos](guia.pt-BR.md#compartilhe-um-pdf-com-a-turma)
4. Use **Salvar roteiro** para levar o arquivo `.chemboard`. Use **Salvar quadro (.json)** para compartilhar as páginas prontas. Marque **Incluir roteiros editáveis** para que o destinatário possa abrir o código nos editores. Os passos compilados são preservados no JSON mesmo sem essa opção.
5. Veja outros roteiros completos em [Bohr–Rydberg](../examples/bohr-rydberg.chemboard), [simetria da água](../examples/ic677-simetria-agua.chemboard) e [células cúbicas](../examples/ic677-celulas-cubicas.chemboard).

Para a aula, teste os botões em **Menu → Configurar passador…** e escolha **Menu → Apresentar**. A apresentação começa na página atual e mantém o passo em andamento, se houver. Também percorre páginas sem animações. **Esc** restaura a sessão anterior, inclusive um ensaio aberto.

Use **Caneta** ou **Marca-texto** no ensaio e a caneta temporária da barra em **Apresentar**. As anotações ficam na posição atual enquanto o quadro está aberto. Para guardar uma anotação no JSON, faça-a na edição.

## Limites de compilação

| Conteúdo | Limite |
| --- | --- |
| Roteiro de página | 1.000.000 de caracteres, 12.000 instruções e 1.024 passos e paradas de câmera somados |
| Laços | 4.096 iterações no total, 24 níveis de aninhamento, 12.000 instruções executadas e 1.000.000 de caracteres após a expansão |
| Tabelas e moléculas em roteiro | 8.192 células por tabela após completar as linhas. Até 128 átomos por estrutura de Lewis ou por lado de uma reação |
| Roteiro de animação | 400.000 caracteres e 128 cenas, incluindo as reutilizadas |
| Movimento compacto sobre página existente | 64.000 caracteres, 5.000 objetos de origem, 1.000 nomes, 256 passos e 2.048 ações |
| Quadro JSON | 64 MiB por arquivo e 8.192 posições por página, incluindo a abertura de cada parada. Há também limites de profundidade e complexidade do JSON |

O compilador considera o custo total dos objetos e efeitos, inclusive nas cenas reutilizadas. Uma rede densa ou muitas repetições podem atingir esse limite antes dos valores acima. Reduza as repetições ou divida a aula. Se a exportação oferecer **Salvar em partes**, salve cada intervalo sugerido. Cada arquivo abre separadamente e o quadro aberto permanece inteiro. Se uma única página exceder os limites, simplifique a página ou retire mídias grandes.

Para automatizar uma página pelo MCP, consulte [as ferramentas de roteiro e apresentação](../connectors/README.md#resumo-em-português).
