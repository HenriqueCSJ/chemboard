# Do tablet à sala de aula

[ChemBoard](README.pt-BR.md) · [Guia de ferramentas](guia.pt-BR.md) · [Roteiros](roteiros.pt-BR.md) · [English](classroom.md)

Para experimentar, abra **Menu → Carregar exemplo**. Na primeira cena de *Química em movimento*, toque em **▶ Apresentar** ao lado do contador de páginas. Avance com a seta da barra inferior ou com o passador. Ao chegar à reação, volte uma vez e avance de novo para repetir o movimento. Toque em **×** para voltar à edição.

![Barra Apresentar na primeira de duas páginas, com a seta de avanço destacada.](images/class-bar-pt.png)

**Da esquerda para a direita** — Voltar, posição atual, avançar, caneta temporária, limpar anotações, laser, reenquadrar, tela preta, tela cheia e sair. A seta de voltar fica indisponível no início da aula.

## Escreva com a mão apoiada

Em **Menu → Preferências… → Geral → Mouse, trackpad e toque**, ajuste **Um dedo na tela**.

| Escolha | Quando usar |
| --- | --- |
| **Automático** | Comece com o dedo. Quando o navegador identificar uma caneta, escreva com ela e mova o quadro com o dedo. |
| **Usa a ferramenta** | Desenhe, selecione ou apague com o dedo conforme a ferramenta ativa. É uma boa opção para uma ponta capacitiva que o navegador identifica como dedo. |
| **Move o quadro** | Reserve o dedo para navegar desde o início. Use a caneta para escrever. |

Com dois dedos, arraste o quadro ou faça uma pinça. Ao soltar um deles, continue deslocando a página com o outro. Se a pinça começar durante um gesto com o dedo, o quadro cancela a tentativa de desenho, seleção ou apagamento. Enquanto a ponta de uma caneta reconhecida está escrevendo, os contatos da mão são ignorados. Levante a caneta antes de aproximar a página.

- **Traço** — Experimente **Caneta → Suavizar**. Em **Formas**, desative a conversão para escrever à mão livre. A pressão depende dos eventos enviados pelo navegador e pela caneta.
- **Desempenho** — Em **Geral → Desempenho**, comece com **Automático**. Se o quadro demorar a acompanhar o gesto, teste **Mais fluido**. A imagem é redesenhada em detalhe quando o movimento termina.
- **Espaço** — Gire o aparelho para ver a reorganização das barras. Toque em **…** para ver opções adicionais. Em tela dividida, deslize a barra de ferramentas para chegar aos últimos itens. Se a tabela periódica for mais larga que o painel, deslize na horizontal e depois toque no elemento.

## Prepare uma sequência sem roteiro

1. Faça o primeiro desenho. Para revelar uma resposta depois, escreva-a, selecione-a e abra **Menu → Passos… → Aparecer**.
2. Adicione uma página com **+** ao lado do contador. Ela pode ter apenas texto, uma imagem ou uma estrutura manipulável. Uma página estática também entra na apresentação.
3. Para voltar várias vezes a detalhes de uma página grande, enquadre cada região e escolha **Guardar esta vista como parada** no menu de contexto do fundo. Sem paradas, **Apresentar** enquadra o conteúdo da página.
4. Escolha **Ensaiar com PgDn / PgUp** no painel **Passos…** para revisar os tempos. **Esc** retorna ao painel. Para dar a aula, escolha a página inicial e toque em **▶** ou use **Menu → Apresentar**.

O ensaio mantém as ferramentas de edição à vista. **Apresentar** abre uma barra compacta, começa na página atual e respeita o passo ativo. O contador inclui a posição inicial de cada página. Uma parada é um enquadramento da câmera. Cada parada pode ter várias ações reveladas em sequência.

[Animar em 3D, animar uma reação e combinar ações](guia.pt-BR.md#monte-passos-pela-interface) · [Escrever uma aula com várias cenas](roteiros.pt-BR.md#aula-com-transição-entre-páginas)

## Teste o passador antes da aula

Conecte o receptor USB ou emparelhe o passador por Bluetooth **no aparelho que está executando o ChemBoard**. O navegador precisa receber eventos de teclado. Abra **Menu → Configurar passador…** e pressione os dois botões. A caixa mostra a tecla recebida e a ação correspondente sem mudar de página.

Se aparecer **Sem ação** ou o sentido estiver invertido, toque em **Avançar**, aperte o botão correspondente e repita com **Voltar**. Escolha **Salvar**. **Esc** cancela a leitura de uma tecla. **Restaurar padrões → Salvar** remove as atribuições. As preferências ficam no navegador desse aparelho, separadas do arquivo da aula.

| Durante a apresentação | Teclas padrão |
| --- | --- |
| Avançar um passo e depois passar à próxima página | PgDn, →, ↓, Espaço, Enter ou N |
| Voltar um passo ou à última posição da página anterior | PgUp, ←, ↑, Backspace ou P |
| Ir ao início ou ao fim do quadro inteiro | Home ou End |
| Ocultar a aula com uma tela preta | B ou ponto final |
| Voltar à mesma posição da tela preta | Toque na tela ou use uma tecla de navegação |
| Alternar tela cheia, quando o navegador permite | F |
| Retornar à edição | Esc ou × |

Mantenha a aba ativa. Se o navegador usar o primeiro **Esc** para sair da tela cheia, pressione novamente ou toque em **×**. Inicie com **▶**. Fora da apresentação, **F5** pode recarregar a página. Botões de volume, atalhos do sistema e laser físico podem não enviar uma tecla que o navegador consiga ler. Se a caixa de teste ficar vazia, procure o modo teclado ou apresentação do passador. As setas na tela funcionam sem ele.

## Anote sem alterar o desenho original

A apresentação começa com a **Mão**. Arraste para deslocar a página ou gire um modelo 3D diretamente. Use **Reenquadrar** para recuperar o enquadramento do passo. Toque na caneta para escrever ou no laser para apontar. Toque de novo na ferramenta ativa para voltar à mão.

A caneta temporária guarda os traços por página e posição enquanto o quadro está aberto. Ao voltar ao passo, suas anotações reaparecem. A borracha da barra limpa as anotações daquela posição. **Ctrl+Z** desfaz e **Ctrl+Y** refaz. Para conservar um comentário no JSON, saia da apresentação e escreva no editor. Ao sair, o ChemBoard recupera a página, a seleção, a ferramenta e o enquadramento de edição.

## Entregue um exercício e depois a resolução

Mostre a pergunta no primeiro passo e deixe a resposta para o próximo clique. Em **Menu → Exportar PDF…**, escolha **Só o início** e **A4 com anotações**. Confira as folhas e baixe o exercício. Ao fim da aula, escolha **Passo a passo** e **Uma tela por página** para distribuir a resolução comentada. Os nomes terminam em `-Inicio-A4.pdf` e `-Passos.pdf` para diferenciar as duas versões. [Opções de exportação](guia.pt-BR.md#compartilhe-um-pdf-com-a-turma)

## Leve a aula a outro aparelho

Use **Menu → Salvar quadro (.json)**. Inclua os roteiros editáveis se quiser modificá-los depois. No outro aparelho, abra o ChemBoard e escolha **Menu → Abrir quadro…**. O salvamento automático fica no navegador de origem. Para uma sala sem internet, abra o HTML local em um navegador que execute arquivos locais, carregue o JSON e teste em modo avião. Troque mídias remotas por arquivos locais antes de sair.

O fluxo usa quadros JSON e roteiros `.chemboard`. Para aproveitar uma página de uma apresentação existente, exporte-a como imagem e insira a imagem no quadro. A imagem preserva o aspecto da página. Animações e objetos editáveis de um arquivo `.pptx` não são importados.
