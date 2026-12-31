# Ghost Notes

A see-through notes overlay for Windows 11. It stays on top of every window and is left out of screen capture (Meet, Zoom, Teams, OBS, Snipping Tool) through `setContentProtection(true)`, which uses `WDA_EXCLUDEFROMCAPTURE`.

## Run

```
npm install
npm start
```

## Build the .exe

```
npm run dist
```

The output goes to `dist/`:
- `Ghost Notes Setup 1.0.0.exe` is the NSIS installer
- `Ghost Notes 1.0.0.exe` is the portable build

## Hotkeys

| Keys | Action |
|---|---|
| Ctrl+Shift+E | Switch between READ and EDIT mode |
| Ctrl+Shift+H | Hide / show |
| Ctrl+Shift+Up / Down | Opacity +10% / -10% |
| Ctrl+Shift+J / K | Scroll down / up |
| Ctrl+Shift+= / - | Font bigger / smaller |
| Ctrl+Shift+Q | Quit |

Your data is saved in `%APPDATA%\ghost-notes\ghost-notes.json`.
