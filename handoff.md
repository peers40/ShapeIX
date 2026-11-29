# ShapeIX: handoff

A small diagram editor that runs in the browser. You draw shapes, give each a
**header** and a list of **items** (plain text lines), and connect them with
**lines that have arrows**. It is a standalone project: no build step, no
server, no libraries.

## Run it

Double-click `index.html`. Edge or Chrome works best, because Save writes
straight to a file through the File System Access API. In other browsers Save
downloads the file instead.

Serving the folder also works, e.g. `python -m http.server 8777 --bind 127.0.0.1`,
then open http://localhost:8777/. Note that the built-in browser pane of the
Claude desktop app can't be driven on a `file://` page, so use a server like this
when testing it there.

## Files

| File         | What it is |
|--------------|------------|
| `index.html` | The page: header bar, board, side panel, and all the CSS. The app is light unless View → App → Dark is chosen; that also picks the drawing's paper. |
| `app.js`     | All the behaviour (about 2600 lines, plain JavaScript, no modules). |
| `pptx.js`    | The PowerPoint export; loaded after `app.js` and uses its globals. |
| `handoff.md` | This file. |
| `README.md`  | Short public description for GitHub. |
| `.claude/launch.json` | Starts `python -m http.server 8777` for the browser pane. |

## What it does

- **Shapes:** rectangle, rounded rectangle, ellipse, circle, diamond, hexagon,
  parallelogram, database (cylinder), note (folded corner), and text only
  (no outline) in the top bar; under its **More ▾** button: e-mail (envelope),
  cloud, file store (folder), document (wavy bottom), documents (a stack),
  start / end (pill), person (head above shoulders) and timer (clock face). All
  of them are in the right-click shape menu and the quick-add picker too.
  - You set a shape's width. Its height grows with the text, and "Min height"
    can make it taller.
  - Text wraps to fit inside each kind of shape.
- **Text in a shape:** a header, then items, one per line.
  - Type right on the shape: double-click it (or select it and press Enter).
    The first line is the header, the next lines are items. The shape grows as
    you type. Esc, Ctrl+Enter or a click outside finishes; the whole visit is
    one undo step. The panel fields still work too.
  - Double-clicking a line edits its label the same way.
  - The header can have a line under it.
  - Text can be centred or left-aligned.
  - All text has one fixed size, except text-only shapes: they can be **Normal**,
    **Heading** (20/15 px) or **Title** (28/17 px), for a title above a diagram or
    section names. Panel and right-click menu (only for text-only shapes); a shape
    too narrow for its header widens so it fits on one line.
  - Items can be marked with dots or numbers.
- **Diamonds** show a **Y** and an **N** at two of their four corners. Drag a
  letter to another corner. Dropped on the other letter, they swap: the other
  letter goes to the corner the dragged one came from. A panel checkbox hides
  them. They are part of the SVG and PNG export.
- **Colours:** 8 preset colour pairs, plus pickers for fill, border and text.
- **Colour swatches on a text-only shape** set its text colour.
- **Diagram themes:** Default (the original colours), Pastel (soft fills, soft
  borders), Ocean (all blues and teals), Earth (strong warm fills), Mono and Midnight
  (dark fills, light text). One theme per file, picked from the pictures in View →
  Diagram theme. It sets the 8 colour pairs, the line colours and the text colour.
  Switching recolours everything in the file, hand-picked colours too.
- **App theme:** View → App → Light (the default) or Dark, for the bars, panel,
  menus and the paper under the drawing. Kept in `shapeix.ui`. Exports use the same
  paper (white in light, dark grey in dark).
- **Connections:** drag a blue port (●) on a shape onto another shape.
  Dropping it on empty space shows a shape picker there (quick-add, below).
  - Routes: straight, right angles, or curved.
  - Right-angle and curved lines go around other shapes by themselves.
    Straight lines go straight across.
  - "Leaves from" and "Arrives at" in the panel pick the side (top, right,
    bottom or left) the line uses at each end; "Best side" lets the router
    choose. They apply to every route style, with or without bend points.
    Reverse direction swaps them along with the ends.
  - Dragging sets them too. A new line leaves by the side of the dot it was
    dragged from. When a new line or a line's end square is dropped on a shape,
    it uses the side nearest the pointer (its dot, or the part of the body
    toward that side); dropped in the middle of the shape, it uses Best side.
    While dragging, the target shape gets a green outline with its four dots,
    the chosen dot gets a green ring and the dashed line ends there; in the
    middle, "best side" shows above the shape. Dropping an end square on the
    shape it is already attached to changes only the side.
  - Bend points: select a line and drag one of its small rings to bend it
    there. A filled dot is a bend point: drag it, or double-click it to remove
    it. "Automatic route" in the panel removes them all. On a right-angle line
    the first drag keeps the automatic route's corners as bend points.
  - When you move both shapes of a line together, its bend points move along.
  - Reconnect: a selected line has a small square at each end. Drag one onto
    another shape (it gets a green outline) and that end attaches there,
    keeping the label, style and bend points. Dropped on empty space, nothing
    changes. A line onto its own other end's shape, or one that duplicates an
    existing connection, is refused with a message.
  - Each end can have nothing, an arrow, or an open arrow.
  - A connection can have a label, a colour, a thickness, and a dashed line.
  - "Reverse direction" swaps the two ends.
  - Lines end on the real outline of each shape (ray against outline polygon).
- **Editing:**
  - select, Shift-click or Shift-drag to select several (Ctrl-click also
    adds or removes one)
  - move (snaps to a 10 px grid when Snap to grid is on, and to other shapes'
    edges and centres with smart guides; Alt moves freely)
  - Ctrl+drag a shape to copy it (all selected shapes, with the lines between
    them); the originals stay where they were
  - resize with the handle at the bottom right
  - duplicate, copy/paste, delete, arrow keys to nudge
  - to front, to back
  - line up several shapes left, centre, right, top, middle or bottom, or
    space them evenly
  - undo and redo, 200 steps
  - **Tidy up**: arrange the diagram (or the selected shapes) along its lines,
    top to bottom or left to right (Edit menu, right-click, Ctrl+Shift+L for top
    to bottom)
- **View:** drag empty space to pan (or Space+drag, or the middle mouse
  button), the wheel to zoom, and Fit.
- **Side panel:** "Hide ✕" and "Move left / Move right" sit at its top;
  View → Panel (or Ctrl+\) shows it again. The choice is kept in
  `localStorage` (`shapeix.ui`).
- **Files:**
  - Your work is kept in `localStorage` (`shapeix.doc`) between visits.
  - Save and Save as write a `.json` diagram; Open reads one, or drop a file on
    the page.
  - SVG and PNG (2×) download a picture of the diagram on screen, on white.
  - PPTX downloads a PowerPoint file: one slide per diagram (see below).
- **Example:** the first visit shows an example diagram, and File → New clears it.

### Shortcuts

| Keys | What they do |
|------|--------------|
| Del | Delete |
| Ctrl+D | Duplicate |
| Ctrl+C / X / V | Copy, cut, paste |
| Ctrl+A | Select all |
| Ctrl+Z | Undo |
| Ctrl+Y or Ctrl+Shift+Z | Redo |
| Ctrl+S | Save |
| Ctrl+Shift+S | Save as |
| Ctrl+O | Open |
| Enter | Type on the selected shape or line |
| Esc | Finish typing; leave full screen; otherwise deselect |
| Ctrl+\ | Hide or show the side panel |
| Ctrl+Shift+L | Tidy up, top to bottom |
| Ctrl+arrow | Add a connected shape on that side of the selected shape |
| Alt+Left / Alt+Up | Up one sub-diagram level (also Backspace with nothing selected) |
| F11 | Full screen (only the drawing) |
| Ctrl+drag a shape | Copy it |
| Alt+drag a shape | Move it freely (no guides, no grid) |
| Double-click a shape or line | Type on it |
| Double-click a bend point | Remove it |
| Double-click empty space | Add a shape and type on it |

## File format

```json
{
	"version": 2, "app": "ShapeIX", "title": "Example diagram", "theme": "ocean",
	"shapes": [
		{"id": "sa", "type": "round", "x": 0, "y": 0, "w": 180, "minH": 0,
		 "header": "Customer", "items": ["Name", "Email"],
		 "fill": "#dbeafe", "stroke": "#2563eb", "color": "#0f172a",
		 "align": "left", "bullets": "dot", "divider": true,
		 "yn": {"Y": "bottom", "N": "right"}, "showYN": true, "sub": "d1"}
	],
	"links": [
		{"id": "l1", "from": "sa", "to": "sb", "style": "elbow", "start": "none", "end": "arrow",
		 "dashed": false, "label": "places", "color": "#475569", "width": 1.6,
		 "pts": [[250, -60]], "fromSide": "auto", "toSide": "top", "labelT": 0.3}
	],
	"subs": {
		"d1": {"shapes": [...], "links": [...]}
	}
}
```

- `shapes` and `links` at the top are the top-level diagram. `subs` holds the
  sub-diagrams side by side (each `{shapes, links}`, which may have `sub`s of
  their own); a shape with `"sub": "d1"` opens `subs.d1`. Version 1 files (no
  `subs`) load unchanged.
- `theme` is `default`, `pastel`, `ocean`, `earth`, `mono` or `midnight`; it is
  left out for `default`.
- A sub-diagram's entry and exit points are shapes with `"type": "gate"`, `"ref"`
  (the id of the line one level up) and `"dir"` (`in` or `out`); see Sub-diagrams.
- `labelT` is where the label sits along its line (0 start .. 1 end); missing
  means the middle.

- `yn` gives the corner (`top`, `right`, `bottom` or `left`) of the Y and
  the N. Every shape has it, but only diamonds draw it.
- `pts` are the bend points in drawing coordinates; empty means an automatic
  route.
- `fromSide` and `toSide` are `auto`, `top`, `right`, `bottom` or `left`.
- Older files without these fields load fine.

- `type` is one of `rect`, `round`, `ellipse`, `circle`, `diamond`,
  `hexagon`, `parallelogram`, `cylinder`, `note`, `text`, `email`, `cloud`,
  `folder`, `doc`, `docs`, `terminal`, `person`, `timer` (or `gate`, made by the app).
- `style` is `straight`, `elbow` or `curve`.
- `start` and `end` are `none`, `arrow` or `open`.
- `bullets` is `none`, `dot` or `num`.
- `size` (text-only shapes) is `heading` or `title`; left out means normal.
- `clean()` in `app.js` fills in missing fields and drops connections to
  shapes that don't exist, so hand-written files load safely.

## How the code is laid out (`app.js`)

- **State:** `book` (the whole file), `trail` (which sub-diagram is on screen)
  and `doc` (the diagram on screen: title, shapes, links; see Sub-diagrams),
  `view` (pan x/y, zoom), `sel` (a Set of selected ids, shared by shapes and
  links), the undo and redo stacks, and `drag` (the current pointer gesture).
- **`render()`** rebuilds the whole SVG from `doc` as a string on every change;
  `prepare()` (called by it, and by the PPTX export per diagram) computes the
  layouts (`LAY`) and line geometry (`GEOM`, `ROUTES`, `SPREAD`).
  That is fast enough for hundreds of shapes, and the same string code is used
  for the SVG export (`forExport`).
- **`layout(s)`** measures and wraps text with a canvas (`textW`, `wrap`) and
  returns the shape's real size and its lines. `contentWidth()` holds the
  rules for how much room each kind of shape gives its text.
- **Geometry:**
  - `outline()` gives each shape as a polygon (ellipses as 64 points).
  - `rayHit()` finds where a line leaves the outline.
  - `linkGeom()` returns a line's geometry, cached per render in `GEOM`;
    `buildGeom()` makes it. The result has a `kind` (`line`, `curve` = one
    Bezier, `round` = right angles with rounded corners, `spline` = through
    bend points), the `pts` it is drawn from, and `handles` (where the
    "drag to bend" rings go, and which gap between bend points each fills).
  - `autoRoute()` is the router: A* over a sparse grid made of every shape's
    edges kept `MARGIN` (18 px) away, the two shapes' centres, and the channels
    halfway between them. A state is a grid point plus a direction, so each
    corner costs `BEND`, and lines leave and enter shapes straight on. Lines
    may pass shapes no closer than `PAD` (6 px). If it finds nothing it falls
    back to `simpleElbow()`. A render of 60 shapes and 60 lines takes about
    9 ms.
  - Chosen sides: `SIDES` maps side names to the indices of `DIRS`, and
    `sidePt()` gives the middle of a side. `autoRoute()` and `simpleElbow()`
    take the side index of each end (or -1 for any); `elbowThrough()` steps
    out of a side first when the next point is behind or beside it.
  - `elbowThrough()` draws right angles through bend points;
    `splinePieces()` draws curves through them (Catmull-Rom).
  - `pathD()` turns a geometry into SVG path text.
  - `curvePieces(g)` gives a curve's cubic pieces with each end's control
    point pulled out (at least 40% of the piece, up to 90 px) so the curve runs
    straight into the shape instead of hooking round in its last pixels. On a
    spline, an end with a chosen side (`g.ends`) leaves square to that side.
    Auto-routed 'curve' geometry stores the adjusted points directly.
  - `tipDir()` and `arrowHead()` draw the arrowheads. On curves ('curve' and
    'spline') `trimEnd()` aims the head halfway between the tangent at the tip
    (square to the shape) and the line from the point one head-length back
    along the curve (the visible line), and cuts the curve there with de Casteljau; `bezAt()` evaluates a
    cubic.
  - `labelPoint()` places the label (`midPoint()` when it was never moved).
- **Diamond letters:** `ynPos()` gives each corner's letter spot, `ynSVG()`
  draws them (and, while one is dragged, the four drop targets).
- **Typing on a shape:** `startEdit()` lays a `contenteditable` div
  (`#editor`) over the shape in the same font, `placeEditor()` (called by
  `render()`) keeps it in place while you zoom or the shape grows,
  `readEdit()` copies its text into the shape as you type, and `finishEdit()`
  tidies up and makes the undo step. While editing, the SVG text of that shape
  is not drawn.
- **Double-clicks:** the board is redrawn on every press, so the browser never
  sees a whole click on one element and sends no `click` or `dblclick`.
  `pointerdown` spots two presses within 450 ms and 6 px and calls
  `onDouble()`.
- **Side panel place:** `ui` (`panel`, `side`) and `applyUI()`, which sets
  the classes `left` and `nopanel` on `.layout`.
- **Undo:** take a snapshot, change things, then `pushUndo(before)`; the
  `change(fn)` helper does all three. Panel fields edit live and make one undo
  step per field visit (`panelBefore` and `commitPanel()`).
- **The side panel** (`renderPanel()`) is rebuilt when the selection changes.
  Its fields carry `data-f` (the field name) and `data-kind="link"` for
  connections, and `applyField()` writes them back to the shapes or links.
  Buttons carry `data-act`.
- **Pointer gestures** (in `pointerdown`, `pointermove` and `pointerup`): `pan`,
  `move` (with `copy` when Ctrl was held: `copyForDrag()` makes the copies on
  the first move), `resize`, `link` (dragging from a port), `box`
  (rubber-band selection), `bend` (moving or adding a bend point), `reend`
  (dragging a line's end to another shape) and `yn` (moving a diamond's
  letter). `link` and `reend` find what they are over with `dropTarget()`: a
  blue dot (`data-port` plus `data-side`) first, else the shape whose box holds
  the point (`shapeAt()`) with the side nearest the point (none in the middle
  40%). `portPt()` gives a side's dot position; `targetMark()` draws the green
  outline, the dots and the ring.

- **New** and **Open** ask in an in-app dialog (`ask()`, styled `.dlg`) when the
  diagram has changes not saved to a file: Save first, Don't save, or Cancel
  (Esc or a click outside). `okToReplace()` does the check; `saveFile()` returns
  whether it saved. The app uses no browser alert/confirm boxes.

- **Right-click menu on shapes** (`openShapeMenu()`, styled `.ctxMenu`): the
  panel's shape settings except width and min height (edit text, shape type,
  colour swatches, fill/border/text colours, text align, item marks, line under
  the header, Y and N for diamonds), plus duplicate, to front/back and delete.
  It acts on the selection; right-clicking a shape outside it selects that shape
  only. Each choice is one undo step; the colour pickers change live and make
  one undo step when the menu closes. Esc, a click outside, the wheel or leaving
  the window closes it.
- **Right-click menu on lines** (`openLinkMenu()`): edit label, route, leaves
  from / arrives at (Best, Top, Right, Bottom, Left), start and end marks,
  colour, thickness (Thin 1, Normal 1.6, Thick 2.5, Heavy 4), dashed, automatic
  route (when it has bend points), reverse direction and delete. A line under
  the pointer wins over a shape. Both menus use `showMenu()` and `menuClick()`.

- **PPTX export** (`pptx.js`, File → Export → PowerPoint): one 16:9 slide per
  diagram (sub-diagrams included), each drawing fitted and centred, never larger
  than 100%. The file is written by hand: a small stored-ZIP writer
  (`zipFiles()`) and the minimal PowerPoint parts (`pptxParts()`: presentation,
  one master, one blank layout, theme, the slides). `slideXML()` builds one
  slide; `buildPPTX()` walks the diagrams and links the slides.
  - Shapes: rectangle, rounded rectangle, ellipse/circle and diamond are
    PowerPoint's own shapes; hexagon, parallelogram, cylinder and note are custom
    outlines (`customGeom()`) with their own four connection points where
    ShapeIX's blue dots are. Text keeps the header bold, line heights and widths;
    centred items carry their mark in the text, left-aligned items get real
    bullets or numbers. The header line and a diamond's Y and N are grouped with
    their shape.
  - Lines are connectors attached to connection points (`<a:stCxn>`/`<a:endCxn>`;
    `SITE` lists which number is which side: built-in boxes top 0, left 1,
    bottom 2, right 3; ellipses top 0, left 2, bottom 4, right 6 - found by asking
    PowerPoint). The route is traced with PowerPoint's straight, elbow
    (bentConnector2-5) or curved connectors; `fit()` tries both turns (0/90
    degrees) and the flips and picks the one that matches, with the adj values
    taken from the route's corners. Routes with more than 4 corners become a Z.
    Right-angle lines that happen to be straight are still elbow connectors.
  - Limits: labels are separate text boxes and do not follow a moved line;
    PowerPoint redraws a connector its own way once a shape moves; text that
    PowerPoint wraps differently can sit slightly off the header line.
  - Tested by opening the file in PowerPoint through COM, listing which shape
    and point each connector is attached to, exporting the slide as PNG, then
    moving every shape and exporting again.

- **Menu bar** (`#menubar`, `MENUS`, `openBarMenu()`): File (New, Open, Save,
  Save as, export SVG/PNG/PPTX), Edit (Undo, Redo, Cut, Copy, Paste, Duplicate,
  Delete, Select all) and View (Snap to grid, Show grid, Panel, panel side, zoom
  in/out, Fit, Full screen). Same look and code as the right-click menus
  (`showMenu()`, `menuClick()`); while one is open, pointing at another title
  opens that one. The top bar keeps only the name, the diagram title, the save
  state and the shape buttons. How to folds open and shut (a `<details>`); its
  state, the grid and snap are kept in `shapeix.ui`. The save state next to the
  title only shows once the diagram is in a file: "Saved" or "Not saved" (the file
  name shows on hover).
- **Smart guides** (`smartGuides()`): while shapes are dragged, their left,
  centre or right (top, middle, bottom) snaps to another shape's within 6 screen
  px and a red guide line is drawn across the shapes involved; on that axis the
  grid gives way. Alt moves freely (no guides, no grid).
- **Quick-add** (`quickAdd()`, `placeConnected()`): dropping a line from a blue
  dot on empty space shows a shape picker there; the chosen shape is placed with
  its facing side at the drop point, connected (sides fixed), and typing starts.
  Ctrl+arrow adds a shape of the same type on that side of the selected shape, in
  the nearest free spot (straight out, then shifted sideways, then further out).
  One undo step each.
- **Lines keep apart** (`rawRoute()`, `spreadEnds()`, `spreadRoute()`): before
  drawing, every right-angle route (elbow lines, and curves without bend points)
  is worked out once per render; line ends that share a side of a shape are
  spread along it (up to 24 px apart, within 35-80% of the side depending on the
  shape), ordered by where the lines go so they do not cross. The first and last
  legs move with the ends; a straight two-point route gets a jog. Straight lines
  and curves through bend points are not spread. The PPTX export still attaches
  to the side's middle (PowerPoint has one connection point per side).
- **Movable labels** (`labelT` on a link: 0 start .. 1 end; unset = middle):
  drag a label along its line (`nearestT()`, `labelPoint()`, `pathSamples()`);
  it keeps its relative place when shapes move. The line menu has "Label back
  to the middle". The PPTX export puts the label box at the same spot.
- **Right-click on empty space** (`openCanvasMenu()`): New, Open, Save, Save as,
  export SVG/PNG/PPTX, Snap to grid, Show grid, Full screen, Undo, Redo (greyed
  out when there is nothing to undo or redo).
- **Full screen** (F11, View → Full screen, or the canvas menu): `body.fs` hides the top
  bar and the side panel so only the drawing shows; the app also asks the browser
  for real full screen where that is allowed. F11 or Esc comes back, as does
  leaving the browser's full screen. The app's own browser pane keeps the real
  F11 key and blocks real full screen, so there only the button and the menu
  work, inside the pane.

- **Sub-diagrams.** A shape can open a diagram of its own, any number of levels
  deep, all in one file.
  - Model: `book = {title, shapes, links, subs: {id: {shapes, links}}}`; the top
    level's shapes and links stay where version 1 had them, so old files load
    unchanged. A shape opens a sub-diagram with `sub: id`; each sub-diagram
    belongs to one shape (copies get their own copy, `cloneSubs()`). `trail` is
    the list of sub-diagram ids from the top down to the one on screen; `doc` is
    an object whose `shapes`/`links` read and write that diagram, so the rest of
    the code did not change. `pruneSubs()` drops sub-diagrams no shape opens.
    File `version` is now 2 (`subs` is written only when there are any).
  - Undo steps are `{s: snapshot of the whole book, trail}`; undo and redo go
    back to the level where the change was made. Each level keeps its own view.
  - Opening: the ⊞ badge on the shape (`subBadge()`, `badgeAt()`), or the shape's
    right-click menu (Open / Create / Remove sub-diagram; with several shapes
    selected, Move into a sub-diagram, which puts them and the lines between them
    in a new sub-diagram behind one new shape that takes over the outside lines).
    Back: the path in the top bar, right of the shape buttons (`renderCrumbs()`), Alt+Left/Up, Backspace
    with nothing selected, or the button in the panel.
  - Deleting a shape whose sub-diagram has shapes asks first.
  - PPTX: one slide per diagram (top level first, then each sub-diagram, parents
    before children). A shape with a sub-diagram, and its ⊞, jump to that slide in
    a slide show; each sub-slide shows its path at the top and a "Back to ..."
    link. SVG and PNG export the diagram on screen.
  - **Entry and exit points** (`syncGates()`, `placeGate()`, `gateSide()`): every
    line into or out of a shape that opens a sub-diagram has a dashed arrow-shaped
    "gate" shape inside it (`type: 'gate'`, `ref` = the line's id, `dir` = `in` or
    `out`), named "From X" / "To X" with the line's label as its item. Shapes inside
    connect to it like to any shape. `syncGates()` runs on load (`clean()`) and at the
    start of every `pushUndo()`, so it follows every change: a new line adds a gate on
    the side facing the other shape (or the line's chosen side), a deleted or
    reconnected line removes it with its inner lines, a renamed shape or label renames
    it, a reversed line turns it from entry into exit. Gates can be moved but not
    typed on, recoloured, copied or deleted (a message says so); double-click, Enter,
    the panel button or the right-click menu show the line one level up
    (`showGateLink()`). Copies of a shape keep their gates (`remapGates()` points them
    at the copied lines). Move into a sub-diagram turns each line that crossed the
    group into an outside line to the new shape plus a gate and an inner line to the
    shape it was on. PPTX: gates are dashed custom shapes that jump back to the
    parent slide. The `gate` type is in `TYPES` with `hidden: true`; `PICK()` lists
    the types you can add.
- **Text sizes** (`SIZES`, `fonts(s)`, `setSize()`): `layout()` puts the shape's sizes
  in `L.f` (`hf`/`hl` header font size and line height, `if`/`il` the items'), and
  `shapeText()`, the typing editor (CSS variables `--hf`, `--hl`, `--if`, `--il` on
  `#editor`) and the PPTX text all read them. Only `type: 'text'` shapes use anything
  but normal. `setSize()` widens a shape to fit its header on one line, with 30 px to
  spare because PowerPoint sets text a little wider than the browser (checked: a
  heading and a title stay on one line in PowerPoint).
- **The shapes under More** (`TYPES` entries with `more: true`; `openMoreShapes()`
  shows them with their names in a drop-down under the button, which toggles it):
  each has an `outline()` polygon (rays, ports, routing), its room for text in
  `contentWidth()` and `layout()`, and its drawing in `shapeBody()`. `ROOM` holds
  the space kept free above and below the text (e-mail flap, folder tab, document
  wave, stacked pages, the person's head), stored in the layout as `rt`/`rb`; a stack's
  text sits on its front page (`L.dx`). The cloud is an ellipse with eight lobes,
  `wave()` makes a document's bottom edge, the timer is laid out like a circle. In
  PPTX they are custom shapes (`customGeom()`): e-mail with its flap, folder with its
  tab line, person as head and body, timer with its inner ring and ticks; documents
  as one outline plus the visible page edges, since PowerPoint fills all paths of a
  shape before stroking any. Checked in PowerPoint: all eight render and their
  connectors attach.
- **Tidy up** (`tidyUp(dir)`, `layered()`, `tidyItems()`): a layered (Sugiyama)
  layout, `dir` 'TB' or 'LR'. It works on the diagram on screen, or on the selection
  when two or more shapes are selected (the rest stays put). Each group of connected
  shapes is laid out on its own and the groups go side by side in their current order;
  shapes without lines keep their arrangement as one block beside them. Per group,
  `layered()`: (1) a depth-first walk from entry points and shapes nothing leads to
  turns round the lines that close a loop; (2) layers by longest path, starts moved
  down next to what they lead to; (3) small stand-ins on long lines in every layer
  they cross, so they keep a lane; (4) order within layers from the current
  positions, then 24 barycentre sweeps keeping the order with fewest crossings;
  (5) across the flow each shape is pulled toward its neighbours, keeping order and
  gaps (the average of a left-packed and right-packed placement); along the flow
  each layer is as deep as its deepest shape (`TIDY` holds the gaps). The result
  starts at the old top-left and snaps to the grid; lines lose their bend points and
  get flow sides (bottom to top, or right to left), lines that close a loop get best
  side. Decisions (`branchSides()`): a diamond with two or three branches sends them
  out of different corners (two: straight on for the one most in line, sideways
  toward the other, or left and right when they sit on both sides; three: side,
  straight on, side), and its Y and N move to the corners of their branches. The Y
  branch is the one labelled yes (`YES`: y, yes, ja, true, ok...), the N branch the
  one labelled no (`NO`: n, no, nee, nein, false...); unlabelled, the branch that
  left from the Y (or N) corner before. One undo step; the whole diagram is then
  fitted to the window. 80 shapes and
  100 lines take about 0.4 s.
- **Themes** (`THEMES`, `PAPERS`, `useTheme()`, `setTheme()`, `themeCards()`, `ink()`):
  `book.theme` picks the diagram theme; `ui.theme` (light or dark) picks the app look
  and the paper (`PAPERS`: board, export background, grid, label box, ink).
  `prepare()` calls `useTheme()`, which sets `THEME`, `COLORS`, `LINE_COLORS` and
  `PAPER`, so drawing and export always match the screen. `setTheme()` is one undo
  step and recolours every shape and line in every diagram: each takes the new
  theme's counterpart of the old theme's nearest colour (`nearest()`, RGB distance),
  shape text the new text colour; text-only shapes are matched by their text colour.
  `paint()` applies a swatch (text-only shapes: the text colour). `ink()` swaps a
  colour drawn straight on the paper (lines, labels, loose text, a diamond's Y and N)
  for the paper's ink when its contrast is under 3, so nothing vanishes on dark or
  light paper; the stored colours stay. New diagrams keep the current theme. The
  class `dark` on `<html>` is set before the page draws by a small script in `<head>`.
  The panel has no theme picker and no "New connections are drawn" choice any more:
  new lines take the route style last used.
- Selected lines are drawn above all other lines, so their rings, bend dots and
  end squares can always be grabbed where lines overlap.

## State at handoff

- Everything above works and was checked in a browser:
  - adding each kind of shape
  - editing the header and items, in the panel and on the shape
  - connecting shapes by dragging a port; dropping on empty space adds nothing
  - lines going around a shape placed between two others
  - adding, moving and removing bend points
  - dragging a line's end to another shape, the refusals, and undo
  - every pair of chosen sides with each route style, with and without bend
    points (ends land on the chosen sides, right angles stay square)
  - drawing a line from one dot to another dot with the real mouse, and to a
    shape body; moving a line's end to another dot on the same shape
  - dropping a line's end on the bottom, top or right part of a shape's body
    (real mouse and scripted) sets that side; the middle resets to Best side
  - arrowheads on curved lines and splines lining up with the line (zoomed in),
    including bent curves arriving at a chosen side from a steep or flat angle
  - Ctrl+drag copying, and undoing it
  - dragging Y and N, and the swap
  - hiding, showing and moving the panel, kept after reload
  - undo and redo
  - lining shapes up
  - SVG export (with the Y and N), and the PNG image loading
  - PPTX export opened in PowerPoint (through COM): shapes, text, connectors
    attached to the right points and following moved shapes; three levels of
    sub-diagrams giving three slides with the right click-through and Back links
  - the right-click menus, the File/Edit/View menus, folding How to, grid and
    snap toggles, full screen (button and Esc; the real F11 only scripted)
  - smart guides, quick-add (drop on empty space, Ctrl+arrow), spread line ends,
    dragging labels
  - sub-diagrams: create, open by ⊞ and menu, back by path and Alt+Left, undo
    across levels, copy/paste giving own copies, delete asking first, Move into a
    sub-diagram, save and load round trip, version 1 files
  - a selected line's handles are on top where lines overlap
  - Tidy up: a messy flow with two loops, decisions, a second group and a loose
    note, top to bottom (shortcut) and left to right (Edit menu); Y and N moving
    with their branches (yes/no, Ja/Nee, unlabelled), both directions, undo; selection only
    (the rest unchanged); undo; a sub-diagram with entry and exit points; 80 random
    shapes without overlaps
  - entry and exit points: made on the right sides when a sub-diagram is created,
    renamed with the parent shape, removed with their inner lines when the line one
    level up is deleted and back on undo, turned round with Reverse direction, kept
    when deleting is tried, Move into a sub-diagram joining lines through them,
    copies pointing at the copied lines, double-click going to the line, save and
    load round trip, PPTX (dashed, jump back) checked in the file's XML only
  - every diagram theme switched from the View menu's pictures, hand-picked
    colours recoloured too, undo; text-only shape swatches; the dark app theme with
    its paper on screen and in SVG and PPTX, kept after reload
- No console errors.
- Not tested: the themed and gate PPTX opened in PowerPoint itself (only its XML
  was checked); the Save and Open file dialogs, and real browser full
  screen with F11 (the app's own browser pane blocks both).
- In the Claude app's browser pane the page sometimes opens at 20% zoom: the
  start-up Fit runs while the pane is in the background and reports no size.
  It does not happen in a normal browser.
- The folder is a git repository (branch `main`), pushed to github.com/peers40/ShapeIX.

## Known limits

- Lines don't avoid each other in the middle of their route (only their ends
  are spread), so two automatic lines can still share a stretch.
- Smart guides line up edges and centres, not equal gaps between shapes.
- Routes keep 18 px from shapes; between two shapes closer than that, a line
  goes around the outside.
- While typing on a shape, the editor shows plain lines: no bullets, and no
  gap or divider under the header. Only the first line on screen is bold, so
  a header that wraps is bold on its first line only.

## Ideas for next steps

- **Mermaid import and export**: paste flowchart text (`A --> B{Paid?}`) and get
  a laid-out diagram, or copy a diagram out as text.
- **Tidy up, better**: keeping groups of the selection in place; line labels
  kept clear of shapes and a diamond's Y and N (a label of a line passing close by
  can cover a letter).
- **Swimlanes and containers**: labelled lanes or boxes that shapes sit in and
  move with.
- **Several pages in one file**, with tabs (sub-diagrams cover part of this).
- **Smart guides for equal gaps** between shapes, and guides while resizing.
- **Lines keep apart along the whole route**, not only at their ends.
- **Format painter** (copy one shape's style to others), and themes of your own.
- **More shapes**: API / interface, queue, server, manual step, off-page link,
  sub-process, icons.
- **Find (Ctrl+F)** in shape text, and a **minimap** for large diagrams.
- **Copy as image** to the clipboard; **PDF export and printing**.
- **Visio export** (.vsdx, written by hand like the PPTX; needs Visio to test).
- **Recent files and crash recovery**.
- Bold or coloured single items, and a header icon or emoji.
- Touch support for tablets (the gestures already use pointer events).
