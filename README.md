<p align="center"><img src="favicon.png" width="48" height="48" alt=""></p>

<h1 align="center">ChemBoard</h1>

<p align="center"><strong>Draw chemistry live. Teach it one step at a time.</strong></p>

<p align="center">
  <a href="https://henriquecsj.github.io/chemboard/"><strong>Open ChemBoard ↗</strong></a> ·
  <a href="https://github.com/HenriqueCSJ/chemboard/raw/refs/heads/main/index.html">Download the offline HTML</a> ·
  <a href="docs/guide.md">Tool guide</a> ·
  <a href="docs/README.pt-BR.md">Português do Brasil</a>
</p>

**Version in this checkout** · [v0.2.0-rc.4](CHANGELOG.md) · [Release guide](docs/releases.md)

ChemBoard is a chemistry whiteboard that runs in a browser. Sketch a Lewis structure with a stylus, turn the same atoms into a rotatable 3D model, then use a slide clicker to advance a reaction one step at a time. Your pages, animations and local media travel together in an editable JSON file. No account or installation is required.

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="https://raw.githubusercontent.com/HenriqueCSJ/chemboard/bb17bfd41811890abeeeb7a31cc926336fc7592f/docs/media/bond-formation-poster.png">
  <img src="https://raw.githubusercontent.com/HenriqueCSJ/chemboard/8fc3a38008385a03bf1b94ae992bb0549d3d6804/docs/media/bond-formation.gif" alt="Lewis pen close-ups show the H–H bond growing from a shared pair, one electron moving from Na to Cl before the ions and their dotted attraction appear, and an electron sea forming around sodium ions.">
</picture>

*Press **L** for the Lewis pen. Drag one H electron onto the other H electron, or drag a Na electron onto Cl or a neighboring Na. [Open the full-size animation](https://raw.githubusercontent.com/HenriqueCSJ/chemboard/8fc3a38008385a03bf1b94ae992bb0549d3d6804/docs/media/bond-formation.gif).*

## Try a lesson

1. Open **Menu → Load example**. On a first visit, choose **Open an example**. *Química em movimento* adds seven editable scenes in Portuguese and preserves your existing pages.
2. Tap **▶ Present** next to the page counter. Advance with **Page Down** or the right arrow. Go back with **Page Up** to revisit the previous position. The same controls work on static pages.
3. Use the **temporary pen** to mark a detail, or the **laser** to point. Press **B** to cover the board while the class discusses a question. Advance once to reveal the same position.
4. Tap **×** or press **Esc** to return to your editing view. Use **Menu → Save board (.json)** to keep a copy of the lesson.

[Set up a tablet or clicker](docs/classroom.md) · [Get the example board](examples/quimica-em-movimento.json) · [Read its script](examples/quimica-em-movimento.chemboard)

## Build your own class

| What you want to show | Start here |
| --- | --- |
| How a flat structure becomes a spatial model | Select the molecule → **Animate to 3D** → preview the atom and bond paths → **Add to step**. [Rotate and inspect the model](docs/guide.md#connect-a-structure-to-its-geometry) |
| Where each atom goes in a reaction | Draw both sides, select the arrow and choose **Animate reaction**. Check the proposed coefficients and atom mapping before accepting. [Compact and expanded equations](docs/guide.md#build-steps-without-a-script) |
| What changes as two molecules approach | Open **Insert → Intermolecular interactions…** and change distance and polarizability. [Read the cloud colors](docs/guide.md#explore-intermolecular-interactions) |
| How the answer emerges | Select an object and open **Menu → Steps…**. Reveal a formula, move a drawing or combine several actions on one click. [Timing and rehearsal](docs/guide.md#combine-actions-in-one-step) |
| How to reproduce a calculation | Open the **Calculator** with **C**, choose **COMP**, **STAT** or **TABLE**, and send the result to the board. [MODE and SETUP](docs/guide.md#use-the-scientific-calculator) |

**On a tablet**, write with the pen, move the board with one finger and pinch with two. **Menu → Preferences… → General** controls finger behavior and rendering speed. **Menu → Set up clicker…** tests the buttons before class and learns custom keys. The remote must send keyboard events to the device running ChemBoard. [Classroom controls and troubleshooting](docs/classroom.md)

## Teaching examples

Choose **Menu → Ready-made lectures…** to insert a lesson after the current page. The interface supports English and Brazilian Portuguese. The bundled lessons are in Portuguese.

- [Animations](examples/animation-examples.json) explores reaction steps, orbital overlap and curved arrows. [Watch the methane example](docs/media/reaction-playback.mp4)
- [Intermolecular interactions](examples/intermolecular-interactions.json) compares particle motion, dipoles, London dispersion and hydrogen bonding.
- [Bohr–Rydberg](examples/bohr-rydberg.chemboard) follows a pencil mark through the Balmer spectrum. [Browse all lessons and activities](docs/guide.md#teaching-examples)

### IC677 lectures

[**Molecular symmetry**](examples/ic677-simetria-molecular.json) has 48 scenes with 225 cues. [**Solid state**](examples/ic677-estado-solido.json) has 15 scenes with 71 cues. Both include interactive models. [Lecture scripts and related exercises](docs/guide.md#ic677-lectures)

## Choose the right file

| File | Open it with | What it contains |
| --- | --- | --- |
| [`index.html`](index.html) | A browser | The app, built-in lessons and example. Save the actual file for offline use. |
| [`.pdf`](docs/guide.md#share-a-pdf-with-students) | Any PDF reader | **Menu → Export PDF…** offers a summary, completed steps or just the opening of each stop. Choose A4 with note lines for print. |
| [`.json`](examples/) | **Menu → Open board…** | Pages, editable objects, steps and local media. Include editable scripts when saving if you want to change the source later. |
| [`.chemboard`](examples/bohr-rydberg.chemboard) | **Menu → Animation script… → Open file…** | Lesson source. Choose **Compile into new pages** to rehearse an editable copy. |

Autosave belongs to the browser and address where you opened the board. **Save a JSON copy before switching devices, browsers or addresses.** The editor offers page ranges for boards above its save limits. [Backups and exports](docs/guide.md#prepare-a-board-for-class)

## Run locally

If the offline link opens as text, use **Save link as…** and keep the filename `index.html`. Open it directly in a browser that runs local HTML. The core whiteboard and built-in lessons work offline. Online molecule lookup, remote media and web fonts use the network. For a local web server, run `python -m http.server 8000 --bind 127.0.0.1` from the repository and visit [localhost](http://127.0.0.1:8000/).

The public site and the HTML download above follow `main`. To try changes on another branch, open its own `index.html`. Check **Menu → About ChemBoard…** for the version.

## Scripts and integrations

- [Page scripts and scenes](docs/scenes.md) cover loops, animated borders and fills, formulas, live chart parameters, 3D motion and transitions between pages. [Portuguese reference](docs/roteiros.pt-BR.md)
- [MCP and AI](connectors/README.md) covers the optional local companion, supported clients and providers, pairing, tool calls and permissions. The whiteboard works independently.

## Report a problem or contribute

[Open an issue](https://github.com/HenriqueCSJ/chemboard/issues/new) with the version, device, browser and steps to reproduce. For input issues, include the stylus type or the key displayed by **Set up clicker…**. Share a small example board when possible.

Use Node.js 24 as in CI. The [build script](scripts/build-offline.mjs) bundles the [source modules](src/), example lesson and [app version](package.json) into the committed HTML. Edit the modules at their source and keep the generated sections in sync.

```sh
npm ci
npm run build
npm run check:offline
npm test
npm ci --prefix connectors
npm --prefix connectors test
npm run test:browser
```

Browser tests open the local HTML with networking disabled. They use Edge on Windows outside CI. For Chromium, run `npx playwright install chromium` once. Run `npm run package:offline` for a versioned HTML file in `dist/`. Follow the [release guide](docs/releases.md) to prepare a candidate or a stable version. [Pages verification](https://github.com/HenriqueCSJ/chemboard/actions/workflows/verify-pages.yml) checks the public HTML, downloads and media after pushes to `main` and daily.

## License

Created by **Henrique C. S. Junior** · [Contact](mailto:henriquecsj@ufrrjj.br) · [Apache 2.0](LICENSE). The bundled [Three.js](https://github.com/mrdoob/three.js) uses the MIT license. Its notice is included in `index.html`.
