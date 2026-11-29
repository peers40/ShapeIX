# ShapeIX

A small diagram editor that runs in the browser: shapes with a header and text
items, joined by lines that route around other shapes.

- Lines with right angles, curves or straight segments, with draggable bend points
- Pick or drag which side of a shape a line leaves from and arrives at
- Smart guides while moving, lines that keep apart, labels you can slide along a line
- Drop a line on empty space (or press Ctrl+arrow) to add a connected shape
- File, Edit and View menus, right-click menus, full screen (F11)
- Sub-diagrams: open a shape to see the diagram behind it, any number of levels; exported to PowerPoint as linked slides
- Type directly on shapes and lines
- Decision diamonds with movable Y and N labels
- Ctrl+drag to copy, undo and redo, snap to grid
- Save and open `.json` files; export SVG and PNG
- Export to PowerPoint (`.pptx`): editable shapes, with lines as connectors attached to the shapes

## Run it

No build step. Open `index.html` in a browser, or serve the folder:

```
python -m http.server 8777
```

and go to http://localhost:8777.

See `handoff.md` for the full feature list, file format and code layout.
