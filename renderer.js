const $ = id => document.getElementById(id);
const note = $('note');
const slider = $('opacity');
const opacityVal = $('opacityVal');
const modeEl = $('mode');
const hint = $('hint');
const grip = $('grip');

let activeId;
let fontSize = 18;

const HINTS = {
  read: 'Ctrl+Shift+E edit · J/K scroll · H hide',
  edit: 'Ctrl+Shift+E read · drag here to move · corner to resize'
};

const apply = ({ mode, opacity, fontSize: size }) => {
  if (mode) {
    const edit = mode === 'edit';
    document.body.className = mode;
    note.readOnly = !edit;
    modeEl.textContent = mode.toUpperCase();
    hint.textContent = HINTS[mode];
    if (edit) note.focus();
    else {
      note.blur();
      getSelection().removeAllRanges();
    }
  }
  if (opacity != null) {
    slider.value = Math.round(opacity * 100);
    opacityVal.textContent = `${slider.value}%`;
  }
  if (size) {
    fontSize = size;
    document.documentElement.style.setProperty('--font-size', `${size}px`);
  }
};

ghost.getState().then(s => {
  activeId = s.activeId;
  note.value = s.notes.find(n => n.id === activeId)?.text ?? '';
  apply(s);
});

ghost.onState(apply);
ghost.onScroll(dir => note.scrollBy({ top: dir * fontSize * 1.5 * 4, behavior: 'smooth' }));

note.addEventListener('input', () => ghost.updateNote(activeId, note.value));
slider.addEventListener('input', () => ghost.setOpacity(slider.value / 100));

grip.addEventListener('pointerdown', e => {
  const start = { x: e.screenX, y: e.screenY, w: innerWidth, h: innerHeight };
  const move = ev => ghost.resize(start.w + ev.screenX - start.x, start.h + ev.screenY - start.y);
  grip.setPointerCapture(e.pointerId);
  grip.addEventListener('pointermove', move);
  grip.addEventListener('lostpointercapture', () => grip.removeEventListener('pointermove', move), { once: true });
});
