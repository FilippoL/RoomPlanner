# RoomPlanner

A browser tool to plan a room on an HTML canvas: choose the room size, drag furniture onto the floor, and download the result as a PNG.

Made during a games development bachelor. The aim was to build something useful rather than playful: a tool to organise a space.

## Status

An old project from 2017, not maintained.

## Running it

Plain HTML and JavaScript. Serve the folder and open `index.html`:

```sh
python3 -m http.server
```

## Using it

Drag on the canvas to set the room size (drawn at 1:50 or 1:25), pick a furniture category, then drag pieces into the room. After clicking a piece, the up and down arrow keys resize it.

## Layout

- `index.html`, `Room_Style.css`, `My_Room_Planner.js` the app
- `forniture/` furniture images
- `pic/` interface images and floor textures
- `Documentation/` project write-up (HTML, PDF, DOCX)

## License and credit

GPL-3.0, see `LICENSE`. If you redistribute or use this tool on your website, please credit Filippo Libardi (see `README.txt`).
