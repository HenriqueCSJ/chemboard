# ChemBoard tool guide

[Overview](../README.md) · [Tablet and clicker](classroom.md) · [Script reference](scenes.md) · [Português](guia.pt-BR.md)

[Drawing](#draw-and-rotate-on-the-board) · [3D models](#connect-a-structure-to-its-geometry) · [Media](#add-media-tables-charts-and-models) · [Lectures](#teaching-examples) · [Preparing a class](#prepare-a-board-for-class) · [Visual steps](#build-steps-without-a-script) · [Calculator](#use-the-scientific-calculator)

## Put a structure on the board

1. [Open ChemBoard](https://henriquecsj.github.io/chemboard/) and choose **Start with an empty board**. English is the default. Select **Português (Brasil)** in the welcome dialog or main menu to switch.
2. Press **L** to switch to the Lewis pen. Choose **O** in the element strip and click the board to place oxygen.
3. Choose **H** and drag twice from oxygen to add the two O–H bonds. Click in two separate spots beside oxygen to add its lone pairs.

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="media/lewis-pen-poster.webp">
  <img src="media/lewis-pen.webp" alt="The Lewis pen places oxygen, draws two bonds to hydrogen, and adds two lone pairs to oxygen on a blank ChemBoard.">
</picture>

*Building water directly on the board. [Play the recording with controls](https://henriquecsj.github.io/chemboard/docs/media/lewis-pen.mp4).*

Use **Charges** to calculate and show formal charges for the selected atoms. Click it again to hide those labels and keep the calculated charges. With **Select** or the **Lewis pen**, drag a formal or partial charge label to reposition it. The label follows its atom when you move or rotate the structure. Double-click the label to restore automatic placement.

Drag a lone pair with **Select** to move it around its atom. With the **Lewis pen**, hold **Shift** before you start dragging the pair to move it without a chemistry action. Use **Undo** to reverse the placement.

## Draw carbon chains and add hydrogens

- Press **Z** and drag on the board. The zigzag preview shows the carbon count before you release. Hold **Shift** to snap the direction in 15° steps. Drag from a carbon with an available valence to extend the structure, or choose **Insert by count…** for a chain of 2–80 carbons. New chains use skeletal notation by default.
- Click **Complete H** to add the missing hydrogens to the selection while preserving bond orders. The new chain is selected after drawing. Double-click an atom or bond with **Select** to select an existing molecule.
- Use **Remove H** to remove explicit hydrogens attached to selected atoms or the endpoints of selected bonds. Locked H and the remaining bond orders are preserved. A single **Undo** reverses the edit.

Press **R** for rings. Click a bond to fuse a ring or an atom to make a spiro ring. With the rings tool, click an explicit H to replace it with the chosen ring. Click the center of a benzene ring to cycle its two alternating-bond drawings and the aromatic circle. Use the **Skeletal** style to hide carbon labels and attached H, and **Optimize (Q)** to space bonds and electrons in a Lewis drawing.

## Draw and rotate on the board

For a stylus, set **Preferences… → General → One finger on the screen** to **Automatic**. Once the pen has touched the board, a finger can pan without drawing. Lift the pen to zoom with two fingers. [Tablet settings](classroom.md#write-with-a-stylus)

- **Outline and fill.** Select a closed shape and open **Fill and border…**. Edit the two colors and opacities independently. The same channels can change over time in a morph or script. [Style animation reference](scenes.md#animate-fill-and-border)
- **Quick align.** Select two or more objects with Shift-click or drag a selection box. Open **Align** in the selection toolbar to match an edge or center. With three or more objects, you can make the horizontal or vertical gaps equal. Selected atoms and bonds move with their whole molecule.
- **Align and space.** With **Select and move**, drag a shape, molecule, drawing, image, or selection toward other objects. Pink guides mark matching edges, centers, or text baselines. Teal measurements mark equal gaps when centering an object between two neighbors or extending a row or column. Double-click an atom or bond to select its whole molecule. Press **N** to toggle the magnet or hold **Alt** during a drag to place freely.
- **Rotate.** Select one atom to rotate its whole molecule. You can also rotate drawings, text, images and videos, individually or as a selection. Use **−90°**, **+90°**, or **Rotate…** for an exact angle. Drag the round handle for 1° steps and hold **Shift** to snap to 15°. Press **Esc** to cancel the drag.
- **Freehand.** Open the **Pen** and enable **Smooth** to reduce wobble. Under **Shapes**, **Auto** converts clear shapes on release and keeps short marks as ink. Circles and ovals can have a small gap or overlap where the stroke closes. Tilted rectangles and ellipses keep their angle. Use **Hold** and pause at the end of a stroke to convert smaller shapes deliberately, or choose **Off** for unrestricted ink.
- **Eraser.** Press **E** and drag to erase at the selected size, even on a fast sweep. Shake the pointer quickly back and forth to widen one pass. You can shake before pressing or while erasing. Release to restore the selected size.
- **Preset shapes.** Press **S**, choose a shape and hold **Shift** while dragging for a circle, square or equilateral triangle. The **Constrain proportions** toggle offers the same control on a touchscreen.

## Compare elements on the board

Open the periodic table with **Tab**, choose **EN**, **Radius**, or **IE**, and mark the elements you want. **Only the selection on board** places those cells with the chosen values. The full-table insertion also carries the values. A dash marks unavailable data.

Right-click any cell on the board to highlight it or separate it from a crop as a movable tile. From a full table, the same option copies the cell. On a touchscreen, select the table and open **Table elements…** to make these edits or switch the displayed property.

## Connect a structure to its geometry

Press **K** to open **Templates and Lewis generator**, choose **CH₄**, and insert it into the board. With the molecule selected, press **D** to open the 3D VSEPR model. Rotate the model, compare ball-and-stick with space filling, or use the measurement controls to examine bond angles.

Select **Insert live 3D model** to place a rotatable object on the board. Choose **Orbit 3D** in the selection toolbar or use the Hand tool, then drag inside the model to turn it. Drag near the edge to roll it, or hold **Shift** with the Hand tool to pan the board. With the model selected, use **Lone pairs** to show or hide its electron domains. You can name the model in a page script and apply a symmetry operation in a cue. [3D scripting examples](scenes.md#spatial-drawings-and-matrices)

![ChemBoard showing a methane Lewis structure next to its rotatable tetrahedral VSEPR model.](images/methane-3d.png)

Press **W** to open **Atomic orbitals**. Change the quantum numbers and compare the surface, cloud, 2D cut, and radial views. The **Nodes** and **Axes** controls help orient the class before you insert a view on the board.

![ChemBoard's enlarged atomic-orbital viewer showing a 3d z-squared surface and controls for quantum numbers, views, nodes, and axes.](images/atomic-orbitals.png)

## Explore intermolecular interactions

Choose **Insert → Intermolecular interactions…** to explore London dispersion or a permanent dipole inducing a dipole in its neighbor. Adjust relative distance and polarizability to see a cloud change shape and shift around its positive center. In London mode, play the fluctuation or pause and scrub its phase. In induced-dipole mode, reverse the permanent dipole.

The cloud gradient shifts with the dipole. Blue marks relative electron enrichment (δ−) and rose marks depletion (δ+). Amber shows the magnitude of the relative attraction energy. The clouds and the London cycle form a qualitative teaching model. Use **Insert on board** to save the settings in the board and double-click the model to edit them during class.

## Build a molecular orbital diagram

Press **Y**, click open space to start a diagram, and choose degeneracy and type under **Next level**. Click a column to place the level. To change a level already on the board, double-click it or select it and choose **Edit level**.

The level, column, gap, and axis labels accept inline math such as `$\frac{\Delta_o}{2}$` alongside text. The label editor previews the result and has buttons for bold, italic, underline, fractions, and roots.

## Write and format board text

Press **T** and click where the text should go. The editor previews multiline text, chemistry notation such as H₂O, and inline LaTeX such as `$\frac{\Delta E}{RT}$`. Select a passage to apply bold, italic, underline, or scripts. Choose **Equation mode** to write an entire block in math notation.

Use **Apply** or **Ctrl/⌘ + Enter** to keep your edit. Clicking the board also applies it. Press **Esc** or choose **Cancel** to discard the edit.

## Add media, tables, charts and models

- **Insert → Image, video or file… (I).** Drop an image, GIF, browser-supported video (such as MP4 or WebM), MDL V2000 MOL/SDF structure, or board JSON on the board. You can also paste text, images and links. Double-click an image to crop it. Its context menu offers rotation, flip, opacity, background removal and locking. A supported local video plays on the board. Remote media needs a connection.
- **Insert → Table / Chart… / Equation.** Double-click cells or a chart to edit their contents. Tables support rows, columns, headers and highlighting. Plot data series or functions and set axis limits and the legend. A parameter such as `T = 300 [100; 2000] K` gives the chart a slider that can be dragged or played.
- **Insert → Other models…** houses the solid, liquid and gas particle models, a configurable electron cloud and interacting orbitals (LCAO). The latter illustrates bonding and antibonding combinations and how separation affects overlap. [Intermolecular interaction tool](#explore-intermolecular-interactions)

## Connect an AI assistant

Press **J** to open the assistant. The local companion works with ChatGPT through Secure MCP Tunnel and with local MCP clients such as Claude Desktop, Claude Code and Codex. To draw from inside the board, configure an OpenAI, Anthropic, or compatible API such as Gemini or Ollama. [Connector setup and tool catalog](../connectors/README.md)

## Teaching examples

Choose **Menu → Load example**, or **Open an example** on the welcome screen, to start **Química em movimento**. It adds seven editable scenes and leaves existing pages in place. Choose **▶ Present** beside the page counter. Press **PgDn** to advance and **PgUp** to go back. Use **Esc** or **×** to restore the editor. The previous one-page sample is available through **Menu → Ready-made lectures… → Open tool gallery**.

Open **Menu → Ready-made lectures** (**Aulas prontas**) and insert a lecture after the current page. Expand **Related activities** within a lecture to insert a shorter activity or a set of exercises. All teaching material is editable and in Portuguese.

| Lecture | A place to start | Editable board |
| --- | --- | --- |
| **Química em movimento** · 7 scenes, 22 cues | Follow atom mapping, a molecular symmetry rotation, the London model, an Arrhenius graph, and a crystal lattice. Open it from **Load example** or **Ready-made lectures**. The files let you import the board or edit its script separately. | [Board JSON](../examples/quimica-em-movimento.json) · [Editable script](../examples/quimica-em-movimento.chemboard) |
| **Animations: examples** · 8 pages | Open the reaction page, double-click the methane combustion panel with the Hand tool, then press **→** to begin. Advance through the reactants and products. Later pages build MO diagrams and animate orbital overlap and curved-arrow mechanisms. | [Download JSON](https://henriquecsj.github.io/chemboard/examples/animation-examples.json) · [Reaction page overview](images/reaction-lesson.png) |
| **Intermolecular interactions** · 9 pages | Start with the moving solid, liquid, and gas models. Advance to compare ion–dipole, dipole–dipole, induced-dipole, London dispersion, and hydrogen-bonding examples. | [Download JSON](https://henriquecsj.github.io/chemboard/examples/intermolecular-interactions.json) |
| **O risco a lápis · Bohr–Rydberg** · 7 scenes | Ask why 550 nm sits between two Balmer lines. The spectrum, pencil mark, and energy caliper carry across scenes. The related activity adds a draggable Balmer graph and worked problems on photon energy and copper deposition. | [Scene source](../examples/bohr-rydberg.chemboard) · **Ready-made lectures** |
| **Cenas: exemplos** · 5 pages | Watch Arrhenius equations transform, trace a Lewis acid–base reaction, and vary a Maxwell–Boltzmann graph whose labels update live. | [Download JSON](../examples/scene-examples.json) · **Ready-made lectures** |

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="media/reaction-playback-poster.webp">
  <img src="media/reaction-playback.webp" alt="During a ChemBoard presentation, the atoms in methane and oxygen move into carbon dioxide and water as the teacher advances a step.">
</picture>

*One step in the methane combustion panel. The original reactants fade as the products form. [Play the recording with controls](https://henriquecsj.github.io/chemboard/docs/media/reaction-playback.mp4).*

![The first page of the intermolecular interactions lecture, with moving particle models above a comparison table.](images/intermolecular-lesson.png)

To use a downloaded copy, save the JSON locally and choose **Menu → Open board** (**Abrir quadro**). ChemBoard asks whether to add the pages or replace the current board when it already contains work.

### IC677 lectures

Open **Menu → Ready-made lectures** to insert an editable copy. In the editor for the full molecular symmetry course, **Menu → Lecture chapters…** jumps to a topic. Use **Page Down** and **Page Up** to step through the cues. The Hand tool lets you rotate the 3D structures and lattices.

| Lecture | What it covers | Files |
| --- | --- | --- |
| **Molecular symmetry** · 48 scenes, 225 cues | Start with symmetry elements and point groups, then move through matrices and character tables to spectroscopy and vibrational modes. The related activity works through the symmetry matrices for water. | [Board JSON](https://henriquecsj.github.io/chemboard/examples/ic677-simetria-molecular.json) · [Scene source](../examples/ic677-simetria-molecular.chemboard) · [Water activity source](../examples/ic677-simetria-agua.chemboard) |
| **Solid state** · 15 scenes, 71 cues | Build unit cells from repeating patterns, compare the Bravais lattices, and explore packing, voids and crystal structures. The related activity compares the three cubic cells side by side. | [Board JSON](https://henriquecsj.github.io/chemboard/examples/ic677-estado-solido.json) · [Scene source](../examples/ic677-estado-solido.chemboard) · [Cubic cells activity source](../examples/ic677-celulas-cubicas.chemboard) |

Open a board JSON in **Menu → Open board…**. To read or edit a standalone `.chemboard` file, choose **Menu → Animation script… → Open file…**.

## Prepare a board for class

| Task | In ChemBoard |
| --- | --- |
| Build a sequence | Add pages with **+** beside the page counter. Zoom to a panel, right-click an empty part of the board, and choose **Save this view as a stop**. |
| Teach the lesson | Tap **▶ Present** beside the page counter or use **Menu → Present**. Use the arrows or the clicker to cross page boundaries. **B** covers the screen. **Esc** restores the editing view. [Clicker setup and practice](classroom.md#test-your-clicker-before-class) |
| Rehearse in the editor | Use **→ / ←** to navigate saved views and reveals. Use the step toolbar to restart, pause, or change speed. Press **Esc** to return to the full board. |
| Direct attention in the editor | Press **F** for full screen, **U** to hide the controls, **X** for the laser pointer, or **O** for the spotlight. Press **X** or **O** again, or click the active pointer button, to return to the previous tool. |
| Protect a finished drawing | Right-click an object and choose **Lock**, or use the lock icon on a selection. Right-click a locked object and choose **Unlock** when you need to edit it. |
| Share the lesson | **Save board (.json)** keeps the pages, cues, animations and embedded local media in one file. **Include editable scripts** also saves the source text. **Export image (PNG)** captures the page or selection as a still image. |

Board JSON files can be up to 64 MiB. Dense handwriting can also reach the object and point limit. If you see **Save in parts**, click each suggested page range in turn. Each file opens independently with its own media. The board on screen stays intact. If a single page is too complex, spread its content across pages. If media is missing, reinsert it or remove the affected item before saving.

A rejected import keeps the current board open. Undo keeps recent edits within a shared limit across pages. During rehearsal, **Esc** returns to the original Steps panel and selection even after you advance onto a page without cues.

During rehearsal, use Pen or Highlighter to annotate the current cue. In **Present**, the compact bar offers a temporary pen and a laser. The marks stay with that cue for the session. The eraser on the playback bar clears them, and **Ctrl+Z** undoes the last annotation on the current cue.

### Build steps without a script

Select an editable molecule and choose **Animate to 3D** in the selection toolbar. Preview the atoms and bonds moving on the board, then choose **Add to step**. A new model matches the scale of the drawing and starts with atom labels hidden. Select it and use **Atom labels** to show them. Select a reaction arrow and choose **Animate reaction** to preview its atom mapping. For a compact equation, check the suggested coefficients and choose **Create animated page**. For a balanced drawing that already has all copies, choose **Add reaction step**. Use **Edit reaction…** to adjust the detected species and **Esc** to cancel a preview.

An empty canvas click keeps rehearsal running. Use **Esc** or the exit button to return to editing. When rehearsal starts from **Steps…**, exiting restores that panel, the original view and the selection.

1. Open **Menu → Steps…**. Select unlocked objects and choose **Show** or **Hide** to add a cue at the current camera stop. With **Move selection…**, click where the center of the selection should end. A connected molecule, multiple pen strokes, an image or a live model can move as a unit.
2. To morph two poses, select the starting object and Shift-click the destination. In **Move between steps…**, check the direction, choose the transition step and confirm. A closed pen outline can become a filled native shape. Plain text and formulas can carry shared glyphs. For a pair of formulas, you can adjust the term matches. To test an image, duplicate it and move or resize its copy. To test two poses of a model, use two copies of the same live model.
3. To choose the 3D pose yourself, select an atom and use **View in 3D → Insert live 3D model**. Rotate it to the desired pose. Select the original 2D atom, Shift-click the live model and choose **Move between steps…**. Matching elements, connectivity and bond types and orders let atoms and bonds move into their projected positions. The model stays rotatable after the cue. For a pair with no compatible geometry, or a detailed pair that exceeds the playback budget, ChemBoard offers an aligned dissolve.
4. To set up a reaction in **Steps…**, draw the reactants and products as editable molecules, select the arrow and choose **Transform reaction**. If automatic detection misses off-axis rows, select the structures with the arrow or draw a frame around the equation. A balanced expanded drawing can animate on the current page. A compact or incomplete drawing opens **Reaction coefficients**, where equivalent species share a row. A unique whole-number ratio is filled in automatically when the structures determine one. Check the coefficients and atom and charge counts, then create the separate editable reaction page. It keeps the relative sizes of the original species. Large reactions can play in waves of product molecules.
5. Choose **Rehearse with PgDn / PgUp**. The list can reorder adjacent, independent show and hide steps. Scripted cues appear in the list for rehearsal and are edited in the script editor. Save the board as JSON to keep the authored steps.

To try coefficient detection, draw one molecule each of benzene and oxygen on the left and carbon dioxide and water on the right. Show all atoms, including the H on benzene. The dialog should fill 2 C₆H₆ + 15 O₂ → 12 CO₂ + 6 H₂O. **Create reaction page** lays out the required copies.

### Combine actions in one step

Choose an existing step under **Destination step** to add another action to the same click. Select the object or group on the board, then choose **Next action timing…** to set a delay, duration and easing. Leave duration empty for the effect’s usual timing. You can move a chart, reveal a formula, recolor a molecule or animate an existing chart parameter, all from one step. For closed shapes, you can recolor the fill or border separately.

The settings icon beside a step edits the timing for that step’s authored actions. **Rehearse with PgDn / PgUp** plays the same cue forward and backward. Save the board as JSON to keep the effects and timing editable.

### Share a PDF with students

Open **Menu → Export PDF…** on a page of the lesson you want to share. When a board contains several lessons, **Current lesson** is selected by default. Each inserted lecture, compiled animation script or appended JSON stays separate. Pages you add within a lesson belong to that lesson. Select **All pages** to combine them.

On older boards, ChemBoard recognizes bundled lectures and ordered scenes when that information is available. Check the preview. For unmarked pages, select **Current page** or enter a range such as `1, 3–5` in **Choose pages…**. The export preserves board order and removes overlapping selections. For a detail, zoom in and choose **Current screen at this zoom** on a static page or while rehearsing a step.

- **Summary** keeps the last visible step at each camera stop. If the closing step clears the board, the PDF uses the last screen with content. Without camera stops, the export fits the content even when it extends beyond the window.
- **Step by step** keeps a stable frame as the sequence unfolds. It shows each completed step, skipping empty screens and consecutive visual duplicates within a stop.
- **Opening only** keeps the initial position of each stop and skips empty openings. For worksheets, leave the question visible at the start and reveal the solution later. Check the preview before sharing. ChemBoard cannot identify answers automatically.

Choose **One screen per page** for reading on a device or **A4 with note lines** for two screens per printed sheet with space to write. Browse the preview and select **Download PDF**. Page names appear in PDF bookmarks. HTTP and HTTPS link cards open in compatible readers.

The browser generates the file locally. Each screen is a high-resolution still image in the lesson colors. Text inside the image is not searchable. The PDF omits editing tools, the grid, temporary presentation ink and script source. Save the JSON for editing or animation playback.

For visible embedded videos, substitute a still image or select other pages. For blocked or missing images, insert a local copy. A PDF can contain up to 200 screens and 64 MiB. Planning also limits steps and objects to protect memory. Use smaller page ranges for large lessons.

### Export a video

Choose **Menu → Export video (WebM)…** for the current page or the whole board. Choose 720p at 30 FPS or 480p at 24 FPS and set how long each step stays on screen. The browser records the existing presentation automatically. Keep its tab visible. The file is silent. Export supports up to three minutes and requires a browser with a WebCodecs VP8 encoder. Boards with inserted video or blocked cross-origin media may require exporting another page or using local images.

### Write a page script

Open **Menu → Page script…** to author a single page in English or Portuguese. Name an existing drawing from its context menu to animate it in the script. You can place objects relative to one another, trace or morph shapes and equations, count numbers, and bind displayed values to live chart sliders. **Apply** edits the page. **Apply and present** starts playback. **Undo** restores its script, objects, and frame. [Page script reference](scenes.md)

The language supports `for` and `while`, nested repetition, numeric variables, and expressions in names, labels and coordinates. A step can animate fill, border and their opacities independently. A live slider or chart parameter can also drive those properties continuously. The compiler bounds generated work and reports the line if a loop or object expansion is too large. [Loops](scenes.md#repeat-instructions) · [Fill and border](scenes.md#animate-fill-and-border) · [Portuguese guide](roteiros.pt-BR.md)

### Write a scene

Open **Menu → Animation script…** on any board. A script can define the entire lesson, including backgrounds, text, editable LaTeX, and diagrams. Each `scene` or `cena` creates a page, 2400 × 1350 by default. Add `page script` after the scene header to write objects and cues in English or Portuguese. **→** or **Page Down** advances, and **←** or **Page Up** goes back.

Use `scene "Recap" from "Opening"` to replay an earlier scene or `scene "Exercise" using "Opening"` to reuse its objects with new cues. [Scene scripting reference](scenes.md#reuse-a-scene)

```text
cena "Photon energy" fundo #101c30
texto title 140 140 88 #f5f7fc "Photon energy" negrito
formula energy 140 420 110 #f5f7fc "E=h\\nu" oculto
linha underline 140 650 950 650 8 #ff847d oculto

passo "Show the relation"
  mostrar energy
  traçar underline 950
```

Use `linha`, `seta`, `retangulo`, `circulo`, or `caminho` to draw diagrams. Quote text and LaTeX as JSON strings, doubling each LaTeX backslash. The optional `oculto` flag starts an object hidden. `mostrar` and `ocultar` control visibility. `traçar` draws a stroke over time. `mover`, `girar`, and `transformar` animate compatible objects. Paths with the same point count can morph point by point and change stroke color. In formula poses, matching `\\term{id}{…}` groups carry their identity between expressions.

To carry an object between pages, give it the same name in both scenes and add `transicao 1600 axis marker` to the destination scene before its first `passo`. Each named object needs a visible closing pose in the preceding scene and a visible opening pose in the destination. The next click moves those poses over 1600 ms. The previous key reverses the handoff. Use compatible shapes, matching point counts for paths, identical labels for plain text, or matched LaTeX formulas.

Add `roteiro pagina` immediately after a `cena` line to use English or Portuguese page-script effects within that scene. A cue can morph a circle and count a value in parallel, and the following scene can carry the transformed shape to a new location. [Combined example](scenes.md#combine-page-scripts-and-scene-transitions)

**Open file…** loads a script and **Compile into new pages** inserts an editable rehearsal copy after the current page. **Save script** saves the text as a `.chemboard` file. Open [the Bohr–Rydberg source](../examples/bohr-rydberg.chemboard) for a multi-scene example. To script shapes already on the board, select a shape before opening the editor.

## Use the scientific calculator

Press **C** to open the calculator. **MODE → 1** is COMP for ordinary calculations. **MODE → 2** opens STAT. Choose a calculation type, enter the values with **=**, and press **AC** to reach the calculation screen. Use **SHIFT → 1** for statistics commands such as mean, standard deviation, regression coefficients, and estimates.

**MODE → 3** opens TABLE. Enter **f(X)**, using **ALPHA → )** for X. Press **=** to advance through **Start**, **End**, and **Step**. Use **Start < End** and a positive **Step**. The table shows up to 30 rows. An undefined value is shown as a dash. Use **AC** to return to the function.

Open **SHIFT → MODE** for SETUP. **MthIO** offers MathO (natural input and output) and LineO (natural input, linear output). **LineIO** uses linear input and output. The same page sets Deg/Rad/Gra and Fix/Sci/Norm (1 or 2). Press **▼** for mixed/improper fractions, STAT frequency, decimal mark, and contrast. **SHIFT → 9** resets setup, memory, or both.

STAT supports one-variable summaries and linear, quadratic, logarithmic, exponential, power and inverse fits. Enable the **FREQ** column in SETUP before entering weighted data. Toggling it in STAT clears the data grid. **Constants** inserts a physical or chemical constant. **Send to board** places a literal or a constant as a single number and a calculation as an expression and its result.
