const { app, BrowserWindow, globalShortcut, ipcMain, Tray, Menu, nativeImage, screen } = require('electron');
const path = require('path');
const fs = require('fs');

const STORE = path.join(app.getPath('userData'), 'ghost-notes.json');
const DEFAULTS = {
  opacity: 0.55,
  fontSize: 18,
  bounds: { width: 520, height: 420 },
  activeId: 'main',
  notes: [{ id: 'main', title: 'Notes', text: '' }]
};

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

const load = () => {
  try {
    const s = { ...structuredClone(DEFAULTS), ...JSON.parse(fs.readFileSync(STORE, 'utf8')) };
    if (!Array.isArray(s.notes) || !s.notes.length) s.notes = structuredClone(DEFAULTS.notes);
    if (!s.notes.some(n => n.id === s.activeId)) s.activeId = s.notes[0].id;
    return s;
  } catch {
    return structuredClone(DEFAULTS);
  }
};

let state = load();
let mode = 'read';
let win, tray, saveTimer, quitting = false;

const flush = () => {
  clearTimeout(saveTimer);
  fs.mkdirSync(path.dirname(STORE), { recursive: true });
  fs.writeFileSync(STORE + '.tmp', JSON.stringify(state, null, 2));
  fs.renameSync(STORE + '.tmp', STORE);
};
const persist = () => {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(flush, 300);
};

const send = (ch, v) => win && !win.isDestroyed() && win.webContents.send(ch, v);
const sync = () => {
  send('state', { mode, opacity: state.opacity, fontSize: state.fontSize });
  buildTrayMenu();
};

const pinOnTop = () => win && !win.isDestroyed() && win.setAlwaysOnTop(true, 'screen-saver');

const ZONE = { bar: 30, edge: 18 };
let hot = false;
let held = false;

const setHot = v => {
  if (v === hot) return;
  hot = v;
  win.setIgnoreMouseEvents(!v, { forward: true });
  send('hot', v);
};

const inHotZone = () => {
  const { x, y } = screen.getCursorScreenPoint();
  const b = win.getBounds();
  const lx = x - b.x;
  const ly = y - b.y;
  if (lx < 0 || ly < 0 || lx >= b.width || ly >= b.height) return false;
  return ly < ZONE.bar || lx >= b.width - ZONE.edge;
};

const pollHover = () => {
  if (win && !win.isDestroyed() && mode === 'read' && win.isVisible()) setHot(held || inHotZone());
};

const applyMode = () => {
  const edit = mode === 'edit';
  hot = edit;
  held = false;
  win.setIgnoreMouseEvents(!edit, { forward: true });
  send('hot', edit);
  if (edit) {
    if (!win.isVisible()) win.showInactive();
    win.focus();
  } else {
    win.blur();
  }
  sync();
};

const toggleMode = () => {
  mode = mode === 'edit' ? 'read' : 'edit';
  applyMode();
};

const toggleVisible = () => (win.isVisible() ? win.hide() : win.showInactive());

const setOpacity = v => {
  state.opacity = Math.round(clamp(v, 0.1, 1) * 100) / 100;
  win.setOpacity(state.opacity);
  persist();
  sync();
};

const setFontSize = v => {
  state.fontSize = clamp(v, 10, 48);
  persist();
  sync();
};

const onScreen = b =>
  Number.isFinite(b.x) && Number.isFinite(b.y) &&
  screen.getAllDisplays().some(({ workArea: a }) =>
    b.x < a.x + a.width && b.x + b.width > a.x && b.y < a.y + a.height && b.y + b.height > a.y);

const saveBounds = () => {
  state.bounds = win.getBounds();
  persist();
};

const createWindow = () => {
  const b = state.bounds;
  win = new BrowserWindow({
    ...(onScreen(b) ? b : { width: b.width, height: b.height }),
    minWidth: 220,
    minHeight: 120,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    hasShadow: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: true,
    maximizable: false,
    minimizable: false,
    fullscreenable: false,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  win.setContentProtection(true);
  win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  win.setOpacity(state.opacity);
  pinOnTop();

  win.loadFile(path.join(__dirname, 'index.html'));
  win.once('ready-to-show', () => {
    win.showInactive();
    applyMode();
  });
  win.on('show', () => {
    win.setContentProtection(true);
    pinOnTop();
  });
  win.on('blur', pinOnTop);
  win.on('move', saveBounds);
  win.on('resize', saveBounds);
  win.on('close', e => {
    if (quitting) return;
    e.preventDefault();
    win.hide();
  });

  setInterval(() => win.isVisible() && pinOnTop(), 2000);
  setInterval(pollHover, 50);
};

const trayIcon = () => {
  const size = 32;
  const buf = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const head = Math.hypot(x - 15.5, y - 13) <= 11 && y <= 13;
      const body = x >= 5 && x <= 26 && y > 13 && y <= 27 - (Math.floor((x - 5) / 4) % 2) * 3;
      const eye = Math.hypot(x - 11.5, y - 13) <= 2.5 || Math.hypot(x - 19.5, y - 13) <= 2.5;
      if ((head || body) && !eye) buf.fill(255, (y * size + x) * 4, (y * size + x) * 4 + 4);
    }
  }
  return nativeImage.createFromBitmap(buf, { width: size, height: size, scaleFactor: 2 });
};

const buildTrayMenu = () => {
  if (!tray) return;
  const pct = Math.round(state.opacity * 100);
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Show / Hide', accelerator: 'Ctrl+Shift+H', click: toggleVisible },
    { label: mode === 'edit' ? 'Switch to Read Mode' : 'Switch to Edit Mode', accelerator: 'Ctrl+Shift+E', click: toggleMode },
    {
      label: `Opacity (${pct}%)`,
      submenu: [30, 50, 70, 100].map(p => ({
        label: `${p}%`, type: 'radio', checked: pct === p, click: () => setOpacity(p / 100)
      }))
    },
    { type: 'separator' },
    { label: 'Quit', accelerator: 'Ctrl+Shift+Q', click: () => app.quit() }
  ]));
};

const createTray = () => {
  tray = new Tray(trayIcon());
  tray.setToolTip('Ghost Notes');
  tray.on('click', toggleVisible);
  buildTrayMenu();
};

const registerShortcuts = () => {
  const map = {
    'CommandOrControl+Shift+E': toggleMode,
    'CommandOrControl+Shift+H': toggleVisible,
    'CommandOrControl+Shift+Up': () => setOpacity(state.opacity + 0.1),
    'CommandOrControl+Shift+Down': () => setOpacity(state.opacity - 0.1),
    'CommandOrControl+Shift+J': () => send('scroll', 1),
    'CommandOrControl+Shift+K': () => send('scroll', -1),
    'CommandOrControl+Shift+=': () => setFontSize(state.fontSize + 2),
    'CommandOrControl+Shift+-': () => setFontSize(state.fontSize - 2),
    'CommandOrControl+Shift+Q': () => app.quit()
  };
  for (const [acc, fn] of Object.entries(map)) {
    try {
      if (!globalShortcut.register(acc, fn)) console.warn(`[ghost-notes] shortcut not registered: ${acc}`);
    } catch (e) {
      console.warn(`[ghost-notes] shortcut error: ${acc} – ${e.message}`);
    }
  }
};

ipcMain.handle('state:get', () => ({ ...state, mode }));

ipcMain.on('note:update', (_, { id, text } = {}) => {
  const note = state.notes.find(n => n.id === id);
  if (!note || typeof text !== 'string') return;
  note.text = text;
  persist();
});

ipcMain.on('pointer:hold', (_, v) => {
  held = !!v;
  pollHover();
});
ipcMain.on('window:hide', () => win.hide());
ipcMain.on('app:quit', () => app.quit());

ipcMain.on('opacity:set', (_, v) => Number.isFinite(v) && setOpacity(v));

ipcMain.on('window:resize', (_, { width, height } = {}) => {
  if (!Number.isFinite(width) || !Number.isFinite(height)) return;
  win.setSize(Math.max(220, Math.round(width)), Math.max(120, Math.round(height)));
});

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => win?.showInactive());

  app.whenReady().then(() => {
    createWindow();
    createTray();
    registerShortcuts();
  });

  app.on('before-quit', () => {
    quitting = true;
    flush();
  });

  app.on('will-quit', () => globalShortcut.unregisterAll());
  app.on('window-all-closed', () => {});
}
