# From tablet to classroom

[ChemBoard](../README.md) · [Tool guide](guide.md) · [Script reference](scenes.md) · [Português](aula.pt-BR.md)

Try **Menu → Load example**. On the opening scene of *Química em movimento*, tap **▶ Present** beside the page counter. Use the on-screen arrow or your clicker. When the reaction plays, go back once and advance again to replay the motion. Tap **×** to return to editing.

![Presentation controls on the first of two pages, with the forward arrow highlighted.](images/class-bar-en.png)

**From left to right** — Previous, current position, Next, temporary pen, clear ink, laser, refit view, black screen, full screen and exit. The back arrow is disabled at the beginning of the lesson.

## Write with a stylus

Under **Menu → Preferences… → General → Mouse, trackpad and touch**, set **One finger on the screen**.

| Option | When to use it |
| --- | --- |
| **Automatic** | Start with a finger. Once the browser detects a pen, use the pen to write and a finger to move the board. |
| **Uses the tool** | Draw, select or erase with a finger. Choose this if the browser treats a capacitive stylus as a finger. |
| **Moves the board** | Reserve one finger for navigation from the start. Write with a pen. |

Use two fingers to pan and pinch to zoom. Lift one finger and continue panning with the other. Starting a pinch cancels a tentative finger stroke, selection move or eraser pass. While a recognized pen is writing, ChemBoard ignores other contacts. Lift the pen before zooming.

- **Ink** — Try **Pen → Smooth**. Set **Shapes** to **Off** for handwriting. Pressure depends on the events the browser and stylus deliver.
- **Performance** — Start with **General → Performance → Automatic**. If gestures lag, try **Smoother**. The board redraws in detail at the end of the gesture.
- **Space** — Rotate the tablet to rearrange the toolbars. Tap **…** for more options. Scroll the tool rail in a narrow split view. If the periodic table is wider than its panel, swipe across it and then tap an element.

## Prepare a sequence without writing a script

1. Draw the opening view. To reveal an answer later, write it, select it and choose **Menu → Steps… → Show**.
2. Add a page with **+** next to the counter. Plain text, a picture or a live model can occupy a page. Static pages work alongside animated pages.
3. To revisit details on a large page, frame each area and choose **Save this view as a stop** from the background context menu. On pages without stops, **Present** fits the page content.
4. Choose **Rehearse with PgDn / PgUp** in **Steps…** to check timing. **Esc** returns to the panel. For class, choose the starting page and tap **▶** or choose **Menu → Present**.

Rehearsal keeps editing tools in view. **Present** opens a compact control bar on the current page and respects the active step. The counter includes the opening position of each page. A stop frames a region of the board. Each stop can have several successive reveals.

[Animate to 3D, animate a reaction and combine actions](guide.md#build-steps-without-a-script) · [Write a multi-scene lesson](scenes.md#combine-page-scripts-and-scene-transitions)

## Test your clicker before class

Plug the USB receiver into the device **running ChemBoard**, or pair your Bluetooth clicker with that device. The browser must receive keyboard events. Open **Menu → Set up clicker…** and press both buttons. The dialog shows each key and its action without moving the board.

If the result says **Unassigned** or the directions are reversed, tap **Next**, press the corresponding button and repeat with **Previous**. Choose **Save**. **Esc** cancels key capture. **Restore defaults → Save** clears custom bindings. They stay in this browser on this device, separate from the saved lesson.

| In Present | Default controls |
| --- | --- |
| Advance one position, then continue to the next page | Page Down, →, ↓, Space, Enter or N |
| Go back one position or to the last position of the previous page | Page Up, ←, ↑, Backspace or P |
| Jump to the beginning or end of the whole board | Home or End |
| Cover the lesson with a black screen | B or period |
| Resume at the same position | Tap the black screen or press a navigation key |
| Toggle full screen where supported | F |
| Return to editing | Esc or × |

Keep the tab focused. If the browser consumes the first **Esc** to leave full screen, press it again or tap **×**. Start with **▶**. Outside Present, **F5** can reload the page. Volume controls, system shortcuts and physical lasers may never send a readable key. If the test dialog stays silent, look for keyboard or presentation mode on the remote. The on-screen arrows work independently of a clicker.

## Annotate without changing your original drawing

The presentation starts with the **Hand**. Drag to pan or rotate a live 3D model. Use **Refit view** to recover the framing for this step. Tap the temporary pen to write or the laser to point. Tap the active tool again to return to the Hand.

Ink belongs to the current page and position while the board is open. Go back to that position to see it again. The eraser on this bar clears ink at the current position. **Ctrl+Z** undoes and **Ctrl+Y** redoes. For a comment you want saved in the JSON, exit and write in the editor. Exiting restores the editing page, selection, tool and framing.

## Hand out a question and share the solution later

Keep the question visible at the start and reveal the answer on the next click. In **Menu → Export PDF…**, choose **Opening only** and **A4 with note lines**. Check the preview and download the exercise. After class, use **Step by step** and **One screen per page** to share the worked solution. The filenames end in `-Opening-A4.pdf` and `-Steps.pdf` to distinguish the two versions. [PDF options](guide.md#share-a-pdf-with-students)

## Move a lesson between devices

Choose **Menu → Save board (.json)**. Include editable scripts if you plan to revise them. On the second device open ChemBoard and use **Menu → Open board…**. Autosave stays in the original browser. Before teaching offline, open the HTML in a browser that can execute local files, load the JSON and try airplane mode. Replace remote media with local files.

ChemBoard uses board JSON and `.chemboard` scripts. To reuse an existing slide, export it as an image and insert the image on a page. This preserves the appearance of the slide. PowerPoint animations and editable objects in `.pptx` files are not imported.
