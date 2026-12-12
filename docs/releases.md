# ChemBoard releases

[Change history](../CHANGELOG.md) · [English](#english) · [Português](#português)

## English

**Menu → About ChemBoard…** shows the app version and release channel, including offline. The root [package.json](../package.json) supplies this number. The [MCP companion](../connectors/package.json) and the JSON file format have their own versions. An app update alone does not require either to change.

### Choose a number

| Change | Example |
| --- | --- |
| Next candidate for classroom testing | `0.2.0-rc.1` → `0.2.0-rc.2` |
| Promote a tested candidate | `0.2.0-rc.2` → `0.2.0` |
| Compatible bug fix | `0.2.0` → `0.2.1` |
| New capabilities | `0.2.1` → `0.3.0` |
| First stable compatibility commitment | `1.0.0` |

Use a new minor version for breaking changes during 0.x. From 1.0.0 onward, increase the major number for incompatible changes. Document any migration of boards, scripts or integrations. Documentation-only changes can keep the app number.

### Prepare and test

1. Work on a branch. Add a dated entry at the top of [CHANGELOG.md](../CHANGELOG.md), for example `## 0.2.0-rc.2 - YYYY-MM-DD`. Describe user-visible changes in both languages.
2. Run the following from the repository root with Node.js 24. Substitute the intended version. The npm version hook refreshes the HTML and documentation after npm updates the package and lockfile.

```sh
npm ci
npm version 0.2.0-rc.2 --no-git-tag-version
npm run package:offline
npm test
npm ci --prefix connectors
npm --prefix connectors test
npm run test:browser
```

3. Open the numbered HTML from `dist/` offline. Check About, a saved JSON board and the built-in example. A second packaging run accepts identical contents and refuses to replace different contents under the same filename.
4. Commit the source, manifests, generated `index.html`, changelog and guides together. The numbered copy stays outside Git. Tag the tested commit with an annotated tag such as `git tag -a v0.2.0-rc.2 -m "ChemBoard 0.2.0-rc.2"`. Keep existing tags intact. For a final release, use the tested commit on `main`.

### Publish separately

A local tag does not publish anything. When publishing is authorized, push the intended branch and individual tag. GitHub Pages serves `main`. The test workflow checks the version against the base commit for pull requests into `main` and pushes to `main`. An HTML change needs a higher version. A push of a `v*` tag checks its exact match and uploads the tested HTML as a workflow artifact. A GitHub Release is a separate publication step.

After deploying `main`, run `python scripts/verify_pages.py --wait 600` to compare the site with the remote commit. Open the live About dialog to confirm its number.

## Português

**Menu → Sobre o ChemBoard…** mostra o número e o canal da versão, mesmo sem internet. A fonte desse número é o [package.json da raiz](../package.json). O formato JSON dos quadros e o [conector MCP](../connectors/package.json) têm versões independentes.

### Qual número usar

- Para testar novas alterações antes do lançamento, avance de `0.2.0-rc.1` para `0.2.0-rc.2`. Ao promover a candidata, use `0.2.0`.
- Uma correção compatível leva de `0.2.0` a `0.2.1`. Novos recursos levam de `0.2.1` a `0.3.0`. Alterações apenas na documentação podem manter a versão.
- Na série 0.x, alterações incompatíveis avançam o segundo número. A partir de 1.0.0, avançam o primeiro. Registre como migrar quadros, roteiros e integrações quando necessário.

### Preparação e publicação

1. Na branch de trabalho, abra [CHANGELOG.md](../CHANGELOG.md) e acrescente no topo uma entrada no formato `## 0.2.0-rc.2 - AAAA-MM-DD`. Resuma as mudanças nos dois idiomas.
2. Execute os [comandos de preparação](#prepare-and-test) na raiz do projeto com Node.js 24. Troque o número pelo desejado. O comando `npm version` atualiza os dois arquivos do npm e aciona a atualização do HTML e dos guias.
3. Abra o HTML numerado de `dist/` sem internet. Confira o menu Sobre, um JSON salvo e o exemplo incluído. A geração aceita uma cópia idêntica e recusa sobrescrever um arquivo diferente com o mesmo nome.
4. Faça o commit das fontes, dos arquivos do npm, do `index.html`, do histórico e dos guias. A cópia de distribuição fica fora do Git. Crie uma tag anotada no commit testado, por exemplo `git tag -a v0.2.0-rc.2 -m "ChemBoard 0.2.0-rc.2"`. Preserve as tags existentes. Para uma versão final, use o commit testado na `main`.
5. A publicação é uma decisão separada. Quando autorizada, envie a branch e a tag específica. A automação compara a versão com a base nas propostas de integração à `main` e nos envios a essa branch. Mudanças no HTML exigem uma versão superior. O envio de uma tag `v*` confere a numeração e disponibiliza o HTML testado como artefato do GitHub Actions. Uma publicação em GitHub Releases é opcional e separada.
6. O site acompanha a `main`. Depois de publicar, execute `python scripts/verify_pages.py --wait 600` e confira o número em **Sobre o ChemBoard…** no site.
