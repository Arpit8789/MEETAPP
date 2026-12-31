const { contextBridge, ipcRenderer } = require('electron');

const on = ch => cb => ipcRenderer.on(ch, (_, v) => cb(v));

contextBridge.exposeInMainWorld('ghost', {
  getState: () => ipcRenderer.invoke('state:get'),
  updateNote: (id, text) => ipcRenderer.send('note:update', { id, text }),
  setOpacity: v => ipcRenderer.send('opacity:set', v),
  resize: (width, height) => ipcRenderer.send('window:resize', { width, height }),
  hold: v => ipcRenderer.send('pointer:hold', v),
  hide: () => ipcRenderer.send('window:hide'),
  quit: () => ipcRenderer.send('app:quit'),
  onState: on('state'),
  onHot: on('hot'),
  onScroll: on('scroll')
});
