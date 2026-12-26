<p align="center"><img src="../favicon.png" width="48" height="48" alt=""></p>

<h1 align="center">ChemBoard</h1>

<p align="center"><strong>Desenhe a química ao vivo. Apresente a aula passo a passo.</strong></p>

<p align="center">
  <a href="https://henriquecsj.github.io/chemboard/"><strong>Abrir o ChemBoard ↗</strong></a> ·
  <a href="https://github.com/HenriqueCSJ/chemboard/raw/refs/heads/main/index.html">Baixar o HTML para uso offline</a> ·
  <a href="guia.pt-BR.md">Guia de ferramentas</a> ·
  <a href="../README.md">English</a>
</p>

**Versão desta cópia** · [v0.2.0-rc.4](../CHANGELOG.md) · [Como preparar uma versão](releases.md#português)

O ChemBoard é uma lousa de química que roda no navegador. Desenhe uma estrutura de Lewis com a caneta do tablet, leve os mesmos átomos a um modelo 3D que você pode girar e use o passador para conduzir uma reação no ritmo da turma. Páginas, animações e mídias locais ficam juntas em um arquivo JSON editável. O uso dispensa conta e instalação.

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="https://raw.githubusercontent.com/HenriqueCSJ/chemboard/bb17bfd41811890abeeeb7a31cc926336fc7592f/docs/media/bond-formation-poster.png">
  <img src="https://raw.githubusercontent.com/HenriqueCSJ/chemboard/8fc3a38008385a03bf1b94ae992bb0549d3d6804/docs/media/bond-formation.gif" alt="A caneta de Lewis mostra a ligação H–H crescer a partir do par compartilhado, um elétron de Na chegar a Cl antes de surgirem os íons e a atração pontilhada, e um mar de elétrons se formar ao redor dos íons de sódio.">
</picture>

*Pressione **L** para usar a caneta química. Arraste o elétron de um H até o elétron do outro H, ou arraste o elétron de Na até Cl ou outro Na. [Abrir a animação em tamanho original](https://raw.githubusercontent.com/HenriqueCSJ/chemboard/8fc3a38008385a03bf1b94ae992bb0549d3d6804/docs/media/bond-formation.gif).*

## Experimente uma aula

1. Abra **Menu → Carregar exemplo**. Na primeira visita, escolha **Abrir um exemplo**. *Química em movimento* acrescenta sete cenas editáveis e preserva as páginas existentes.
2. Toque em **▶ Apresentar** ao lado do contador de páginas. Avance com **PgDn** ou com a seta para a direita. Use **PgUp** para voltar. Os mesmos controles funcionam em páginas estáticas.
3. Use a **caneta temporária** para marcar um detalhe ou o **laser** para apontar. Pressione **B** para ocultar a lousa enquanto a turma discute uma pergunta. Avance uma vez para retomar no mesmo ponto.
4. Toque em **×** ou pressione **Esc** para voltar ao editor. Use **Menu → Salvar quadro (.json)** para guardar uma cópia da aula.

[Configurar o tablet e o passador](aula.pt-BR.md) · [Quadro de exemplo](../examples/quimica-em-movimento.json) · [Roteiro editável](../examples/quimica-em-movimento.chemboard)

## Monte sua própria aula

| O que mostrar | Por onde começar |
| --- | --- |
| Como uma estrutura plana ganha volume | Selecione a molécula → **Animar em 3D** → confira o movimento dos átomos e das ligações → **Adicionar ao passo**. [Girar e explorar o modelo](guia.pt-BR.md#da-estrutura-ao-modelo) |
| Para onde vai cada átomo de uma reação | Desenhe os dois lados, selecione a seta e escolha **Animar reação**. Confira os coeficientes sugeridos e o mapeamento dos átomos. [Equações compactas e expandidas](guia.pt-BR.md#monte-passos-pela-interface) |
| O que muda ao aproximar duas moléculas | Abra **Inserir → Interações intermoleculares…** e varie a distância e a polarizabilidade. [Interpretar as cores da nuvem](guia.pt-BR.md#explore-interações-intermoleculares) |
| Como construir a resposta com a turma | Selecione um objeto e abra **Menu → Passos…**. Revele uma fórmula, mova um desenho ou coordene várias ações em um clique. [Tempos e ensaio](guia.pt-BR.md#combine-ações-no-mesmo-passo) |
| Como reproduzir um cálculo | Abra a **Calculadora** com **C**, use **COMP**, **STAT** ou **TABLE** e envie o resultado ao quadro. [MODE e SETUP](guia.pt-BR.md#use-a-calculadora-científica) |

**No tablet**, escreva com a caneta, mova o quadro com um dedo e faça uma pinça com dois. **Menu → Preferências… → Geral** permite ajustar o toque e o desempenho. Em **Menu → Configurar passador…**, teste os botões e atribua outras teclas. O passador precisa enviar comandos de teclado ao aparelho que executa o ChemBoard. [Controles e solução de problemas](aula.pt-BR.md)

## Aulas de exemplo

Escolha **Menu → Aulas prontas…** para inserir uma aula depois da página atual. A interface está disponível em português do Brasil e inglês. As aulas incluídas estão em português.

- [Animações](../examples/animation-examples.json) reúne reações, sobreposição de orbitais e mecanismos com setas curvas. [Assistir ao exemplo do metano](media/reaction-playback.mp4)
- [Interações intermoleculares](../examples/intermolecular-interactions.json) compara movimento das partículas, dipolos, dispersão de London e ligações de hidrogênio.
- [Bohr–Rydberg](../examples/bohr-rydberg.chemboard) acompanha um risco a lápis pelo espectro de Balmer. [Ver todas as aulas e atividades](guia.pt-BR.md#aulas-de-exemplo)

### Aulas de IC677

[**Simetria molecular**](../examples/ic677-simetria-molecular.json) tem 48 cenas e 225 passos. [**Estado sólido**](../examples/ic677-estado-solido.json) tem 15 cenas e 71 passos. As duas incluem modelos interativos. [Roteiros das aulas e exercícios complementares](guia.pt-BR.md#aulas-de-ic677)

## Escolha o arquivo certo

| Arquivo | Como abrir | Conteúdo |
| --- | --- | --- |
| [`index.html`](../index.html) | Em um navegador | O aplicativo, as aulas incluídas e o exemplo. Guarde o arquivo para dar aula sem internet. |
| [`.pdf`](guia.pt-BR.md#compartilhe-um-pdf-com-a-turma) | Qualquer leitor de PDF | Em **Menu → Exportar PDF…**, escolha um resumo, os passos ou só o início de cada parada. Para imprimir, use A4 com linhas para anotações. |
| [`.json`](../examples/) | **Menu → Abrir quadro…** | Páginas, objetos editáveis, passos e mídias locais. Ao salvar, inclua os roteiros editáveis se quiser alterar o texto depois. |
| [`.chemboard`](../examples/bohr-rydberg.chemboard) | **Menu → Roteiro de animação… → Abrir arquivo…** | Código da aula. Escolha **Compilar em novas páginas** para ensaiar uma cópia editável. |

O salvamento automático fica associado ao navegador e ao endereço em que você abriu o quadro. **Salve uma cópia em JSON antes de trocar de aparelho, navegador ou endereço.** O editor sugere intervalos de páginas para quadros que ultrapassam os limites de salvamento. [Cópias de segurança e exportação](guia.pt-BR.md#prepare-e-apresente-sua-aula)

## Uso local e licença

Se o link para uso offline abrir o código como texto, use **Salvar link como…** e mantenha o nome `index.html`. Abra esse arquivo em um navegador que execute HTML local. A lousa e as aulas incluídas funcionam offline. A busca online de moléculas, mídias remotas e fontes da web usam a internet. Para executar um servidor local, rode `python -m http.server 8000 --bind 127.0.0.1` na pasta do projeto e abra [localhost](http://127.0.0.1:8000/).

O site público e o download acima acompanham a branch `main`. Para testar outra branch, abra o `index.html` dela. Confira a versão em **Menu → Sobre o ChemBoard…**.

Criado por **Henrique C. S. Junior** · [Contato](mailto:henriquecsj@ufrrjj.br) · [Apache 2.0](../LICENSE). O [Three.js](https://github.com/mrdoob/three.js) incorporado usa a licença MIT, incluída em `index.html`.

## Roteiros e integrações

- O guia de [roteiros de página e cenas](roteiros.pt-BR.md) explica os laços de repetição, as animações de borda e preenchimento, as fórmulas, os gráficos com parâmetros, o movimento em 3D e as transições entre páginas. [Referência de comandos](scenes.md)
- O guia de [MCP e IA](../connectors/README.md#resumo-em-português) explica o conector local opcional, os clientes e provedores, o pareamento e as permissões. A lousa funciona de forma independente.

## Relate um problema ou contribua

[Abra um relato](https://github.com/HenriqueCSJ/chemboard/issues/new) com a versão, o aparelho, o navegador e os passos para reproduzir o problema. Para questões de toque ou passador, informe a caneta usada ou a tecla exibida em **Configurar passador…**. Inclua um quadro pequeno de exemplo quando possível.

O projeto usa Node.js 24 nos testes automatizados. O [script de compilação](../scripts/build-offline.mjs) inclui os [módulos](../src/), o exemplo e a [versão](../package.json) no HTML. Altere o código-fonte dos módulos e atualize o arquivo único com os comandos abaixo.

```sh
npm ci
npm run build
npm run check:offline
npm test
npm ci --prefix connectors
npm --prefix connectors test
npm run test:browser
```

Os testes de navegador abrem o HTML local com a rede desativada. No Windows, fora do ambiente de integração contínua, usam o Edge. Para Chromium, execute `npx playwright install chromium` uma vez. Use `npm run package:offline` para gerar o HTML numerado em `dist/`. [Versionamento e publicação](releases.md#português) · [Verificação do site público](https://github.com/HenriqueCSJ/chemboard/actions/workflows/verify-pages.yml)
