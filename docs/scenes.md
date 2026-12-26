# ChemBoard script reference

ChemBoard [v0.2.0-rc.4](../CHANGELOG.md) · [Guia em português](roteiros.pt-BR.md) · [App guide](../README.md) · [Tablet and presenter controls](classroom.md)

Choose an editor by what you want to keep. **Page script** changes one existing page. **Animation script** inserts a new sequence of pages. **Steps** lets you build or rehearse a sequence visually.

[First page](#page-scripts) · [Objects](#objects) · [Cues](#scene) · [Loops](#repeat-instructions) · [Present and save](#presenting) · [Multi-page lessons](#combine-page-scripts-and-scene-transitions) · [Limits](#compilation-limits)

| Editor | Use it for | What **Apply** or **Compile** does |
| --- | --- | --- |
| **Menu → Page script…** | An animated board page, including objects you draw by hand | Updates the current page. **Apply and present** also starts playback. |
| **Menu → Animation script…** with a `scene` header | A lesson with one or more scenes | **Compile into new pages** inserts editable pages after the current page and starts the first scene. |
| **Menu → Animation script…** with a `passo` line on an existing board page | [A short motion script for native objects](#compact-motion-syntax) | Makes a new animated copy from the objects on the current page. |
| **Menu → Steps…** | Visual authoring and rehearsal | Creates visual steps on an unscripted page or lists existing scripted cues for rehearsal. |

## Page scripts

A page script turns a ChemBoard page into an animated slide. Write one instruction per line. Declare each object before its first use, then add cues with `step` or `passo`. On an empty page, open **Menu → Page script…**. Choose **Example** for the built-in Arrhenius script or paste the block below. Choose **Apply and present**, then press **PgDn** for the first cue.

Applying a script creates editable board objects and sets the page's cues. Applying it again updates the objects and effects owned by the script. Existing drawings stay on the page and can take part in cues by name. A script error identifies its line and preserves the last applied page. Use **Undo** to restore the previous version after a successful apply.

```text
page "Arrhenius equation"
equation e1 "k = A\,\mathrm{e}^{-\frac{E_a}{RT}}" center 1200 650 size 144
equation e2 "\ln(k) = \ln\left(A\,\mathrm{e}^{-\frac{E_a}{RT}}\right)" over e1 size 144
equation e3 "\ln(k) = \ln(A) + \ln\left(\mathrm{e}^{-\frac{E_a}{RT}}\right)" over e1 size 144
equation e4 "\ln k = \ln A - \frac{E_a}{RT}" over e1 size 144

step "Write the Arrhenius equation"
write e1
step "Apply ln to both sides"
rewrite e1 into e2
step "Split the product"
rewrite e2 into e3
step "Cancel ln and the base e"
strike e3 "\ln" 3 keep color orange
with strike e3 "\mathrm{e}" keep color orange
step "Bring down the exponent"
rewrite e3 into e4
```

Page scripts accept English and Portuguese keywords, including mixed use in one script. Names such as `sample1` and `sample_a` are case-sensitive. Avoid spaces, dots and reserved words such as `x`, `y`, `center` or `all`. A dot addresses a parameter, as in `chart.T`. Numbers accept a decimal comma or point (`1,5` or `1.5`). Separate list items with a comma followed by a space. A line starting with `#` or `//` is a comment. In a page script, write LaTeX commands with literal backslashes, as in the example.

## Page

| English | Portuguese | What it does |
| --- | --- | --- |
| `frame 2400 1350` | `quadro 2400 1350` | Sets the slide frame. The view fits it when the page opens. A new page gets this frame by default. |
| `page "Name"` | `pagina "Nome"` | Renames the page. |

## Objects

The name comes right after the instruction. Coordinates are board units, with the origin at the top left of the frame.

| English | Portuguese | Notes |
| --- | --- | --- |
| `text t "Hello" at 140 110 size 60 bold` | `texto t "Olá" em 140 110 tamanho 60 negrito` | `\\` breaks the line. `width 900` wraps the text. `serif`, `mono`, `hand` and `plain` (no chemical formatting) are available. Inline LaTeX goes between `$…$`. |
| `equation e "E = mc^2" center 1200 500 size 120` | `equacao e "E = mc^2" centro 1200 500 tamanho 120` | The same LaTeX subset as board equations. |
| `molecule m "H2O" below e size 44` | `molecula m "H2O" abaixo de e tamanho 44` | A Lewis structure generated from the formula. `size` is the atom letter size. An explicit `color` (`cor`) colors both atoms and bonds. |
| `rect r from 100 100 to 600 400 color blue` | `retangulo r de 100 100 ate 600 400 cor azul` | Also `box` (rounded), `ellipse`, `circle`, `triangle`, `diamond`, `line` and `arrow`. Shapes also accept `center X Y size W H`. A circle takes one size for its diameter. Use `thickness 4`, `filled`, `soft` or `dashed` where applicable. For an arrow, `kind eq` makes an equilibrium arrow and `kind dip` makes a dipole arrow. |
| `panel p 100 300 1100 900 color green` | `painel p 100 300 1100 900 cor verde` | A soft background panel (x, y, width, height), locked and behind everything. |
| `chart g center 1200 800 size 900 520 font 28` | `grafico g centro 1200 800 tamanho 900 520 letra 28` | Followed by the chart lines below. |
| `table tb at 200 700 font 30` | `tabela tb em 200 700 letra 30` | Followed by one line per row, such as `\| a \| b \| c`. `width 600` limits the width of a column. |
| `slider amount "T = 0 [0; 1]" at 120 100 size 410` | `controle amount "T = 0 [0; 1]" em 120 100 tamanho 410` | Adds a standalone control. Bind it to geometry, color or a number using [shared parameters](#shared-parameters-paths-and-insets). |
| `path routeName "300,600 480,410 715,380" hidden` | `trajeto routeName "300,600 480,410 715,380" oculto` | Defines a route for `travel`. Use decimal points within the list of coordinate pairs. |
| `inset detail at 1350 400 size 800 460 source 300 400 650 300` | `detalhe detail em 1350 400 tamanho 800 460 origem 300 400 650 300` | Shows a live magnified region. |
| `matrix`, `spatial`, `crystal`, `molecule3d`, `lattice`, `chartable` | `matriz`, `espacial`, `cristal`, `molecula3d`, `rede`, `caracteres` | See [spatial drawings and matrices](#spatial-drawings-and-matrices) for the declarations and their dedicated cues. |

### Chart settings

Keep these settings immediately after their chart. A function definition may include a name, a formula in `x`, and its interval in square brackets. Graph functions can refer to the chart's parameters. Append `point` to a parameter definition to mark its x value on each curve. You can also add [areas and Riemann sums](#areas-and-riemann-sums).

| English | Portuguese |
| --- | --- |
| `title "N₂"` | `titulo "N₂"` |
| `x "v / m s⁻¹" from 0 to 2000` and `y "f(v)"` | `x "v / m s⁻¹" de 0 ate 2000` and `y "f(v)"` |
| `function "London: -1/x^6 [1; 4]" color blue` | `funcao "London: -1/x^6 [1; 4]" cor azul` |
| `parameter "T = 300 [100; 2000] K"` | `parametro "T = 300 [100; 2000] K"` |
| `series "data" 1 2 2 4 3 3 points color red` | `serie "dados" 1 2 2 4 3 3 pontos cor vermelho` |
| `hline 25 "room temperature"` | `referencia 25 "temperatura ambiente"` |
| `legend box`, `legend end` or `legend none` | `legenda caixa`, `legenda fim` or `legenda nenhuma` |

### Position

| English | Portuguese | Meaning |
| --- | --- | --- |
| `at X Y` | `em X Y` | Top-left corner. |
| `center X Y` | `centro X Y` | Center. |
| `below e 40`, `above e`, `right of e`, `left of e` | `abaixo de e 40`, `acima de e`, `direita de e`, `esquerda de e` | Next to another object, centered on it. The number is the gap. |
| `over e` | `sobre e` | Same center as another object, which suits the target of a transformation. |

Where the declaration supports relative positioning, an object without a position goes below the previous one. Colors include `blue`, `red`, `green`, `orange`, `violet`, `pink`, `yellow`, `gray` and `main`. Use `p0` to `p7` for the board pens. Page scripts accept hex colors with 3, 4, 6 or 8 digits (`#RGB`, `#RGBA`, `#RRGGBB`, `#RRGGBBAA`). The last component in the 4- and 8-digit forms is alpha.

## Scene

`step` (or `click`, `passo`, `clique`, or a line of dashes) waits for the presenter to advance. Lines before the first step play when the presenter arrives at the page. Inside a step, each line starts when the previous one ends. Use a short quoted label after `step` to identify the cue in **Steps**.

| English | Portuguese | What it does |
| --- | --- | --- |
| `write a, b` | `escreve a, b` | Text is written glyph by glyph, and figures, molecules, tables and charts are traced. `draw` and `create` (`desenha`, `cria`) do the same. |
| `appear a from below` | `aparece a de baixo` | Fades in, optionally arriving from `below`, `above`, `left` or `right`. |
| `grow a` | `cresce a` | Grows from its center. |
| `disappear a to above` | `some a para cima` | Fades out. |
| `erase a` and `shrink a` | `apaga a` and `encolhe a` | The reverse of `write` and of `grow`. |
| `transform a into b` | `transforma a em b` | Matching glyphs and strokes travel to their new place, and the rest fades out and in. `a` leaves the scene. On a later step, `transform b into a` brings the same named object back. |
| `rewrite a into b` | `reescreve a em b` | For equations. Erases old notation, moves shared terms, then writes new notation. Give an ambiguous term the same `\term{name}{...}` tag in both equations to pair it explicitly. |
| `copy a into b` | `copia a em b` | The same transformation, keeping `a`. |
| `react h1, h2, oxygen into w1, w2` | `reage h1, h2, oxygen em w1, w2` | Maps atoms of the same element and animates the change in bonding. Give each molecule copy a name and include every atom on both sides. Add `out` (`some`) to remove the reactants after the effect, or leave them dimmed. Use a separate step for the reaction, which starts at the beginning of its cue. |
| `indicate a "part" color orange` | `destaca a "trecho" cor laranja` | Pulses and changes color for a moment. Without a part, the whole object. |
| `flash a` and `wiggle a` | `pisca a` and `balanca a` | Other ways of calling attention. |
| `surround a "part" keep oval` | `contorna a "trecho" fica oval` | Draws a box around the object or part and removes it. `keep` leaves it, and `oval` changes the shape. |
| `underline a "part" keep` | `sublinha a "trecho" fica` | Draws a line under the object or part. |
| `strike a "part" 2 keep` | `risca a "trecho" 2 fica` | Draws a cancellation slash through the second occurrence. Omit the number to strike every occurrence. `keep` leaves the slash attached while the object remains visible. |
| `color a "part" red` | `cor a "trecho" vermelho` | Changes the color for the rest of the page. |
| `move a to 1200 600` or `move a by 300 0 scale 0.8` | `move a para 1200 600` or `move a por 300 0 escala 0,8` | Moves the center to a point, or by an offset. `scale a 1.5` and `rotate a 30` also work alone. |
| `count n to 1200` | `conta n ate 1200` | The first number in text `n` counts up or down to the value. `from 0` and `decimals 2` are optional. |
| `vary g.T to 1200` | `varia g.T ate 1200` | Parameter `T` of chart `g` sweeps to the value, and the curves follow. |
| `follow n g.T` or `follow v g "sqrt(2*8.314*T/0.028)"` | `segue n g.T` or `segue v g "sqrt(2*8,314*T/0,028)"` | From this step on, the first number in text `n` shows parameter `T` of chart `g`, or a formula of the chart's parameters. It tracks scripted sweeps and the slider moved by hand. The number keeps the decimals written in the text, or `decimals 1` sets them. |
| `play d` | `anima d` | Plays a supported object's own animation, such as building an MO diagram, bringing interacting orbitals together, running a curved-arrow mechanism or sweeping a graph parameter. |
| `dim a` | `esmaece a` | Dims the object for the rest of the page. |
| `camera a, b margin 80` or `camera all` | `camera a, b margem 80` or `camera tudo` | Adds its own click to frame objects or return to the full frame. Use `camera X1 Y1 X2 Y2` to frame specific corners. |

A quoted part is a piece of the text or equation written the way it appears in the object, such as `"E_a"` or `"\frac{1}{T}"`. A number after it picks one occurrence: `indicate e "x" 2`.

A declaration can serve several cues. After an object disappears or transforms into another object, bring it back on a later step with `appear`, `write`, or by making it the target of a transformation. Its name and board ID stay the same. Use a separate `step` before the return.

An object with no entrance cue is visible at the opening. `write`, `appear` and transformation targets schedule an entrance when the page compiles. For `react`, declare product objects that have never entered the scene and reactants that have not left and returned. A mismatch in the element counts generates a warning.

### Reactions and 3D previews

For a scripted reaction, name every molecule separately. For instance, `react h1, h2, oxygen into w1, w2` needs two hydrogen objects, one oxygen object and two water objects. A number in a text label does not create additional molecules.

For a compact equation, start on a page without a script. Draw editable molecules on both sides of a reaction arrow. Select the arrow and choose **Animate reaction**. Include the other structures in the selection if the equation spans multiple rows.

- A balanced drawing keeps its copy counts. Otherwise ChemBoard can suggest a unique positive ratio that conserves atoms and charge. If several ratios work, enter the counts. If none work, check the included structures and their charges.
- Use whole-number counts from 1 to 99, up to 128 atoms per side. Check the preview and choose **Add reaction step** to keep a compatible layout or **Create animated page** when ChemBoard needs a new layout or page.
- To move an editable 2D molecule into a live model, select the molecule and choose **Animate to 3D → Add to step** after watching the preview. To insert a model for subsequent script commands, use [View in 3D](#spatial-drawings-and-matrices).

### Timing

| English | Portuguese | What it does |
| --- | --- | --- |
| `with …` | `junto …` | Starts the line together with the previous one. |
| `… in 2s` | `… em 2s` | Sets the duration. `in 800ms` also works. |
| `… cascade` | `… cascata` | Staggers the targets of the line. A number sets the delay between them. |
| `… delay 0.5` | `… atraso 0,5` | Starts the line half a second later. A bare number in `delay`, `cascade` or `wait` is in seconds. |
| `wait 0.5` | `espera 0,5` | Pauses inside the step. |

## Numeric expressions

Chart functions, slider bindings and loop expressions share arithmetic with `+`, `-`, `*`, `/`, `^` and parentheses. They support `pi` and `e` and the functions `exp`, `ln`, `log` (base 10), `sqrt`, `abs`, `sin`, `cos` and `tan`. Trigonometric arguments use radians. A chart function reads `x` or `r` and its declared parameters. A binding references parameters on its source. A loop expression can read the numeric variables in scope.

## Repeat instructions

Page scripts and Animation scenes with `page script` support numeric variables and nested loops. Use `for i = 1 to 3` to include 3. The default increment is 1. Specify `step 0.5` for fractional steps or `for i = 3 to 1 step -1` to count down. `let` declares a variable and `set` updates one already declared. Insert a value or a calculation into a command, name, or quoted label with `${i}` or `${200 * i}`. Assign distinct names to repeated declarations.

```text
let i = 1
while i <= 3
  circle dot${i} at ${200 * i} 220 size 80 fillcolor blue bordercolor violet thickness 5
  step "Show dot ${i}"
  write dot${i} in 0.4s
  set i = i + 1
end
```

In Portuguese, use `defina`, `atribua`, `para i = 1 até 3 [passo valor]`, `enquanto` and `fim`. A `while` loop checks its condition before each iteration. It accepts a numeric expression, with zero treated as false, or a comparison using `<`, `<=`, `>`, `>=`, `==` or `!=`. Use `set` inside the block to update the variable that controls the loop. A variable declared in a block is local to that iteration. Loop bodies expand at compilation, so the playhead follows the resulting cues and live sliders supply values through `bind`.

### Compilation limits

| Scope | Limits in this version |
| --- | --- |
| Page script | Up to 1,000,000 characters, 12,000 instructions, 1,024 steps and camera stops combined. |
| Loop expansion | Up to 4,096 iterations across all loops, 24 nested levels, 12,000 executed instructions and 1,000,000 characters of expanded instructions. |
| Tables and molecules | Up to 8,192 cells in a table after padding. A scripted Lewis structure or a side of a reaction can contain up to 128 atoms. |
| Animation script | Up to 400,000 characters and 128 scenes. The compiler checks the cumulative work of the lesson, including each reused scene. |
| Compact motion syntax | Up to 64,000 characters when scripting an existing page, 5,000 source objects, 1,000 names, 256 steps and 2,048 actions. |
| Board JSON | Up to 64 MiB per file and 8,192 timeline positions per page, including the initial position at each stop. The loader also limits JSON depth and structural complexity. |

The compiler also limits the total work of creating objects and effects. Rendering a large lattice, mapping a reaction, applying a long path to many objects or reusing a dense scene can hit that limit earlier. Reduce the repeated geometry or divide the lesson into smaller scripts if you reach it. A failed compilation preserves the page, and the Animation editor inserts its new pages only after the whole script compiles.

## Animate fill and border

For a closed shape, set its colors and opacities in the declaration or right-click it and choose **Fill and border…**. Script opacities run from 0 (transparent) to 1 (opaque). Declaring `fillcolor` alone enables a solid fill. An explicit `fillopacity 0` starts it hidden. A `fillcolor` cue changes the color at the current opacity. Use a separate `fillopacity` cue to reveal or fade the fill.

```text
rect tile at 230 220 size 320 180 thickness 8 fillcolor blue fillopacity 0 bordercolor violet
step "Reveal the fill"
fillopacity tile 1 in 0.8s
with bordercolor tile orange in 0.8s
step "Fade the border"
borderopacity tile 0 in 0.6s
```

`color tile green` changes both colors together. Given a slider named `amount` with a parameter `T` from 0 to 1, `bind tile fillcolor from amount "T" blue violet` blends the fill from blue to violet. `bordercolor` blends the outline independently. Bind `fillopacity` or `borderopacity` to an expression from 0 to 1 to control transparency. In Portuguese, the property names are `corpreenchimento`, `corborda`, `opacidadepreenchimento` and `opacidadeborda`. In the visual **Steps** editor, a morph between closed shapes also interpolates their fill and border styles.

## Objects drawn by hand

Right-click an object and choose **Name in the script…**. For a molecule, the name covers all of its atoms and bonds. The script can then use that name like any other. To give an object an entrance without a script, right-click it, choose **Appear at step N**, and turn on **Enter being written or drawn**.

Use `appear` and `disappear` to fade in or out images, videos, orbital drawings, interacting orbitals and particle simulations. The Page script editor warns by line when it cannot render a requested effect on those objects. Specialized 3D models can use the [spatial cues](#spatial-drawings-and-matrices), and the visual **Steps** panel supports moving media and live models.

## Presenting

**Apply and present** starts the script at its opening. Advance with **→** or **PgDn** and return with **←** or **PgUp**. A camera cue takes its own advance. Moving back across a scene boundary reverses a compatible handoff.

For class, choose **Menu → Present**. It starts on the current page and keeps the current cue if one is active. The class controls also work on pages without cues. Use **Menu → Set up clicker…** to test or assign the remote’s buttons. **F** toggles full screen. In the editor, **U** hides the interface. See [tablet and presenter controls](classroom.md) for the full key map and touch workflow.

**Esc** leaves **Present** and restores the session you had open, including an active rehearsal. When you exit a rehearsal launched from **Steps**, **Esc** restores the original page, view, selection and panel, even after a page without animation. Leave rehearsal or close the preview before opening an editing menu. Objects that have left a scene appear faint in the editor so successive versions of an equation remain distinguishable. Selecting one shows it at full strength.

During rehearsal you can annotate a cue with Pen or Highlighter. In **Present**, use the temporary pen on the class toolbar. The marks belong to the current position for the session. Undo or clear them without changing the saved page. To keep a note in the JSON, add it while editing.

A chart slider stays live during the presentation. Drag it or press **▶** at any step. The curves and linked numbers respond where the chart is drawn, even after a scripted move, scale or rotation.

- A chart created by the script, or a parameter used by a sweep or a linked number, keeps your adjustment for the scene. The next sweep starts from that value. Going back to an earlier step restores the earlier state. Reopening the scene starts from the saved value.
- Other charts save the adjustment as an ordinary page edit.

### Saving and editing a lesson

**Save board (.json)** includes the compiled pages and presentation cues. Leave **Include editable scripts** checked to keep the page and lecture scripts in the same JSON. After reopening it, use **Page script…** or **Animation script…** to edit the embedded source. Clear the checkbox to share the presentation with its cues and animations while omitting the source text. **Save script** in the animation editor still exports a separate `.chemboard` file.

If export offers **Save in parts**, save each suggested range. Each file opens independently. Keep the entire board open until all downloads are complete. If a single page exceeds the [limits](#compilation-limits), simplify it or remove large media before exporting. Keep an editable copy of the lesson source if you need to rebuild the complete sequence.

To keep a manual variation of a scripted object, select it and press **Ctrl+D**. The duplicate gets its own name, such as `seed_copy`. Applying the script again rebuilds the original and keeps the copy. When you duplicate a whole group, the new members still share one name.

Removing camera stops on a manually authored page preserves cue order. Use **Undo** to restore the views. To change camera stops generated by an editable script, edit the camera instructions in the script.

**Menu → Export PDF…** renders completed steps with their scripted positions, colors and values. Choose **Summary** for the last visible step at each stop or **Step by step** for the sequence. See [student PDFs](guide.md#share-a-pdf-with-students).

An image of a scripted page (**Export image (PNG)**, **Copy page image** and the image an assistant requests) leaves out the objects that have left the scene. Numbers that count and objects that move appear in their starting state. An image of a selection contains exactly what is selected.

## For AI assistants

`get_page_script` returns the current page script, its available object names and a compact syntax reference. An empty script can mean the source was omitted when the JSON was saved. Check `get_presentation` before overwriting a page that already has cues. Use `name_objects` to name hand-drawn objects and `set_page_script` to apply a whole page script. Inspect any `warnings` in the result. Compile full `.chemboard` lessons in the Animation editor. [Connector examples](../connectors/README.md#example-calls)

## Combine page scripts and scene transitions

Open **Menu → Animation script…** for a multi-page lesson. Start a page with `scene "Title" [background #rrggbb]` or `cena "Título" [fundo #rrggbb]`. Put `page script` or `roteiro pagina` after its header to use the rich Page script commands on that scene. **Open file…** loads a plain-text `.chemboard` or `.txt` file. **Save script** saves the text as `.chemboard`. **Compile into new pages** builds the lesson after the current page. A board export with editable scripts stores each distinct full lesson script once, even when many pages share it.

Each compilation adds new pages. Select the last page of an existing sequence before compiling another lesson so its pages stay together. **Page script…** can update an individual scripted page. If an edit would break a transition to or from a neighboring scene, ChemBoard keeps the page intact. Change the matching objects and transition together in **Animation script…** and compile the revised lesson.

For a handoff, write `transition MS NAME [NAME ...]` or `transicao MS NOME [NOME ...]` in the receiving scene before its first cue. Use a duration from 100 to 6,000 ms. Separate the names with spaces. Each named object must be visible in the previous scene's final state and in the receiving scene's opening state. The poses must be compatible for a continuous handoff. For a plain text label, for example, keep its text and font the same across the boundary. In the example below, one click morphs the circle and counts to 100. The next click carries the rectangle to its new location.

```text
scene "Shape and measure" background #f3efe4
page script
circle seed center 460 520 size 240 filled color red
rect marker center 820 520 size 300 240 filled color blue
text value "25 points" at 240 800 size 88
appear seed
step "Change the shape and measure"
transform seed into marker in 1.2s
with count value to 100 in 1.2s

scene "Another view" background #f5f0f0
page script
rect marker center 1800 520 size 410 240 filled color green
transition 1600 marker
step "Hold here for discussion"
```

Page-script effects preserve their timing within each cue. Formula poses that contain matching `\term{id}{…}` annotations preserve the identity of those terms. Press **PgUp** to reverse a scene handoff. Open [Química em movimento](../examples/quimica-em-movimento.chemboard) for a seven-scene example with loops, color and geometry binding, reactions, a live 3D model, a lattice and an Arrhenius plot. The [same lesson as a board](../examples/quimica-em-movimento.json) opens through **Menu → Open board…**.

### Reuse a scene

`scene "Replay" from "Shape and measure"` adds another occurrence with the same background, objects, and cues. It starts at the original opening and advances normally with the clicker. In Portuguese, use `cena "Revisão" de "Shape and measure"`.

`scene "A different total" using "Shape and measure"` keeps the background and object declarations so you can write new cues. In Portuguese, use `cena "Outro total" usando "Shape and measure"`. The reused scene inherits page-script syntax. Append the following block to the previous example before compiling.

```text
scene "Replay" from "Shape and measure"

scene "A different total" using "Shape and measure"
appear seed
step "Count to 250 instead"
transform seed into marker in 1.2s
with count value to 250 in 1.2s
```

Refer to an earlier scene by its exact title. Each occurrence gets its own editable page and object IDs. To update the shared layout everywhere, change its original declaration and recompile the lesson. To carry an object from the immediately preceding scene, declare a new `transition` on the reused scene.

## Compact motion syntax

The Animation editor also reads scenes with a small set of Portuguese drawing and motion commands. Use a `scene` or `cena` header and place the declarations before the first `passo`. For lessons with loops, color animation, graphs or chemistry objects, use `page script` instead.

```text
scene "Two poses" background #121D2B
circulo marker 450 600 80 8 #7CE2DB cheio
retangulo target 940 500 240 200 8 #F3AE57 cheio
linha guide 450 760 1060 760 6 #ABC2D0 oculto
passo "Move and trace"
  transformar marker target 1200
  tracar guide 900 depois 250
```

| Declaration | Arguments after the object name |
| --- | --- |
| `texto` | `X Y SIZE #rrggbb "text" [negrito] [centro] [oculto]` |
| `formula` | `X Y SIZE #rrggbb "LaTeX" [centro] [oculto]` |
| `linha`, `seta` | `X1 Y1 X2 Y2 WIDTH #rrggbb [oculto]` |
| `retangulo` | `X Y WIDTH HEIGHT STROKE #rrggbb [cheio] [oculto]` |
| `circulo` | `CX CY RADIUS STROKE #rrggbb [cheio] [oculto]` |
| `caminho` | `STROKE #rrggbb "x,y x,y …" [oculto]` |

Use JSON strings for titles and text, with double quotes. In this syntax duplicate backslashes inside a LaTeX string, as in `"E=h\\nu"`. The `centro` option centers a text or formula horizontally. Path coordinates use decimal points. Objects declared with `oculto` wait for a show or trace cue.

| Action | Meaning |
| --- | --- |
| `mostrar A` / `ocultar A` | Show a hidden object or hide a visible one. |
| `tracar A [MS] [depois DELAY_MS]` | Trace an initially hidden compatible shape or ink stroke. `traçar` is also accepted. |
| `mover A DX DY [MS] [depois DELAY_MS]` | Move a compatible shape, formula or ink stroke by the given offset. |
| `girar A DEGREES [MS] [depois DELAY_MS]` | Rotate a compatible shape by a nonzero angle between −180° and 180°. |
| `transformar A B [MS] [depois DELAY_MS]` | Animate A toward B. B serves as a hidden pose template throughout the script. Address the resulting pose as A in later steps. |

Actions in a `passo` start together unless you use `depois` for an offset. Use one action per object per step. Timed actions default to 1,500 ms and accept a duration from 100 to 6,000 ms and an optional delay from 0 to 6,000 ms. Use a later step to show or trace an object again after hiding it.

To work from a nonempty board page, select a shape before opening **Animation script…**. If you start from the editor's suggested motion script, it names up to 12 compatible shapes and formulas in the copy, starting with the selection. An explicit `objeto NAME NATIVE_ID` can name an as-yet unnamed object before the first step. In this mode a step caption is the rest of the line, as in `passo Move the shape`. Compiling creates a new page with the motion and preserves the source page.

## Shared parameters, paths and insets

```text
slider amount "T = 0 [0; 1]" at 120 100 size 410
circle marker center 400 530 size 65 filled color blue
text reading "Progress 0.00" at 120 185 size 38
bind marker x from amount "400 + 500*T"
bind marker color from amount "T" blue violet
bind reading value from amount "T" decimals 2
inset closeup at 1350 400 size 800 460 source 300 400 650 300 marksource
step "Sweep the same control you can drag"
vary amount.T to 1 in 2s
```

A standalone `slider` (`controle`) and a parameterized chart can both supply values to `bind` (`vincula`). Write `from chart.T` to read a parameter or `from chart "120 * T"` to evaluate an expression. An unqualified source name also works when the source has just one parameter. A binding takes effect at the cue where you declare it and responds to both manual and scripted slider changes.

| Property | Target and interpretation |
| --- | --- |
| `x`, `y`, `angle`, `scale` | Center position, rotation in degrees or scale. |
| `width`, `height` | Size of a simple closed shape. |
| `x1`, `y1`, `x2`, `y2` | Coordinates of a free line or arrow. |
| `color`, `fillcolor`, `bordercolor` | Blend between the two colors following the source. Independent fill or border bindings require closed shapes. |
| `fillopacity`, `borderopacity` | Fill or outline opacity of a closed shape. |
| `value` | First number in a text object. Add `decimals 2` to set precision. |

Use 0 to 1 for color interpolation or opacity. `inset` (`detalhe`) redraws a live rectangle of the board. Its `source` (`origem`) takes x, y, width and height. `marksource` (`marcar-origem`) outlines that rectangle on the main board.

```text
circle marker center 300 600 size 65 filled color blue
path routeName "300,600 480,410 715,380 950,590" hidden
step "Move the marker along the curve"
travel marker along routeName in 2s trail color blue
```

`path` (`trajeto`) makes a smooth path through 2 to 128 coordinate pairs. Add `polyline` (`angular`) for straight segments, or `hidden` (`oculto`) to hide the guide. `travel` (`percorre`) also accepts a named free line, arrow or ink stroke. `trail` (`rastro`) draws the part of the path already traveled. Going back removes the trail and restores the object's prior position.

## Areas and Riemann sums

```text
chart curve center 1150 670 size 1350 760
x "x" from 0 to 2
y "f(x)" from 0 to 4
function "f: x^2 [0; 2]" color blue
parameter "N = 4 [4; 32]"
area "f" from 0 to 2 color blue opacity 0.2 value "Integral"
riemann "f" from 0 to 2 rectangles "N" midpoint color orange value "Sum"
step "Refine the partition"
vary curve.N to 8 in 1.3s
step "Refine again"
vary curve.N to 32 in 1.6s
```

`area` shades the region between a named curve and the baseline. Use `baseline` for a constant or `against "other"` for a second curve. Add `negative violet` to give negative contributions their own color. `riemann` takes a rectangle count and a sampling position (`left`, `midpoint` or `right`). A literal count is an integer between 1 and 256. Quoted expressions for bounds, count and opacity can use the chart's parameters. `value` shows the numerical integral or rectangle sum. Each chart accepts up to eight such overlays. To edit them on the board, double-click the chart.

## Spatial drawings and matrices

In **Ready-made lectures**, expand **Related activities** under molecular symmetry or solid state to find [water and matrices](../examples/ic677-simetria-agua.chemboard) or [cubic cells](../examples/ic677-celulas-cubicas.chemboard). The full [molecular symmetry](../examples/ic677-simetria-molecular.chemboard) script uses `molecula3d` for labelled molecular models and `caracteres` for character tables. The full [solid-state](../examples/ic677-estado-solido.chemboard) script uses `rede` for adjustable crystal lattices. Open these files from **Animation script… → Open file…** to explore the definitions and cues. Shared objects carry across scenes and **PgUp** restores the previous state. Drag the model with the Hand tool to orbit it. **Shift + drag** pans the board through the model. Changing the camera leaves the operation in the same Cartesian basis.

To use a molecule from the toolbox, select the structure and open **View in 3D**. **Insert live 3D model** puts it on the current page. The model keeps the viewer's geometry and has a script name such as **mol3d**. Open **Page script…** to see the model name and atom IDs, or right-click the model to rename it. You can use it directly in a cue.

~~~text
quadro 2400 1350
move mol3d para 605 735 em 0.1s
matriz M centro 1660 735 tamanho 510 380 letra 65
fila 1 0 0
fila 0 1 0
fila 0 0 1
passo "Mostre o eixo z"
eixos mol3d mostra z em 0.4s
passo "Gire 180° e mostre a matriz da operação"
aplica mol3d eixo z 180 matriz M em 1.3s
passo "Oculte o eixo"
eixos mol3d oculta em 0.4s
~~~

Use **Apply and present** to try the cues with the arrow keys or a clicker. This example uses the z axis of the inserted model's coordinate frame. Whether that rotation is a symmetry depends on the structure and its orientation in that frame.

```text
espacial agua centro 630 690 tamanho 900 700 escala 280
sitio O 0 0 0 "O" cor red raio 64
sitio Ha 0.791 0 0.612 "Hₐ" cor #E8E8DF raio 48
sitio Hb -0.791 0 0.612 "Hᵦ" cor #E8E8DF raio 48
aresta O Ha
aresta O Hb
vista -24 15
matriz M centro 1650 700 tamanho 510 380 letra 65
fila 1 0 0
fila 0 1 0
fila 0 0 1
observa agua Ha em 0.3s
passo "Refletir no plano yz"
aplica agua plano yz matriz M em 1.3s
```

The points use the fixed Cartesian coordinates you author. `aplica` also takes `eixo z 180` or `inversao`. `guia agua eixo z` prepares a rotation guide. `eixos agua mostra z` and `eixos agua oculta` control axis visibility within the cues. The axis button beside the orbit control also works during class. `observa agua Ha` adds a glow to the named site and focuses the correspondence on it. `observa agua ponto 0 1 0` adds a distinct test point and shows its image under a reflection or inversion. Clear either with `observa agua limpa`.

`produto A B em C célula 1 1 escolha leitura 1200 1050 1850 65` selects the first row and first column and matches each pair of factors by position. The destination cell is outlined and the readout keeps the result as a question mark. On the next step, repeat the command without `escolha` to reveal that one entry. `leitura` takes the center x and y, width and font size. Use `produto A B em C` to reveal the full product. Add `vazia` (`blank`) to C so its rows define the dimensions and the entries appear only when computed.

```text
cristal cubo centro 850 680 tamanho 1160 920 escala 420 tipo primitiva
vista -32 22
passo "Centralize o corpo da célula"
centra cubo corpo em 1.3s
passo "Mude para faces centradas"
centra cubo faces em 1.3s
passo "Repita a célula duas vezes em cada direção"
replica cubo 2 2 2 em 1.7s
```

`camada cubo z 0.5` emphasizes the section at z = 0.5 in first-cell coordinates. `observa cubo 0 0 0.5` highlights its face site even when you add adjacent cells. Both accept `limpa` to clear the emphasis. The WebGL renderer is initialized when a spatial object is first displayed. A Canvas projection supports the same cues when WebGL is unavailable.

### Symmetry elements, lattices and character tables

The full IC677 scripts use three additional objects. Write each object's settings on consecutive lines after its declaration. Reference the IDs from those settings in later cues.

| Object | Settings and example cues |
| --- | --- |
| `molecula3d` / `molecule3d` | Use `atomo ID ELEMENT X Y Z` in Å, `ligacao A B [ordem N]`, and named symmetry elements such as `elemento C3 eixo 0 0 1 ordem 3 "C_3"`. An element can also be a plane, an inversion center or an improper axis. `exibe nh3 base, eixos, C3` shows the moving basis, fixed laboratory axes and named element. `aplica nh3 C3 potencia 2 matriz M` applies a power and updates M. `fixos nh3` highlights atoms left in place. `restaura nh3` returns to the reference state. |
| `rede` / `lattice` | Use `celula a b c alpha beta gamma` in 3D or `celula a b gamma` in 2D. Set `centragem F` and define motifs with `atomo ID fx fy fz` in fractional coordinates. `celula L ...` animates new cell parameters, `replica L 2 2 2` repeats cells, and `camada L 1 1 1 periodo 3` colors successive families of planes. Use `translada L fx fy [fz]` to shift the lattice within its view. |
| `caracteres` / `chartable` | Define `grupo`, `classe`, `irrep`, `gama` and optional `funcoes`. Use `revela tc fila A1` to reveal a row. `realca tc celula A1 C3` highlights an entry and `reduz tc E` shows the terms of a reduction. A cue such as `traco M` highlights a matrix trace and `revela tc celula G C3 de M` transfers it to a declared character table entry. |

For a 3D molecule, `projecao` defines a linked 2D view along an axis. Add `orbital`, `esfera`, `vetor`, `giro` or `ponto` for annotations. Define a displacement with `modo ID "label" ATOM dx dy dz, ...`. Use `vibra MODEL ID [amplitude A]` and `vibra MODEL para` to start and stop it. In a lattice, `vizinhos` and `poliedro` define selectable nearest neighbors and tetrahedral or octahedral sites. `fantasma L` retains a reference pose while the timeline changes the lattice.

For matrices, `preenche M coluna J com …`, `preenche M linha I com …`, `preenche M celula I J V` and `preenche M tudo com …` set values at a cue. `traco M`, `blocos M R0 C0 R1 C1, …` and `realca M diagonal` annotate the calculation. Start from the complete linked lessons for concrete declarations, matrix dimensions and compatible cue sequences.
