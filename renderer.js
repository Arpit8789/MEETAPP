const $ = id => document.getElementById(id);
const note = $('note');
const slider = $('opacity');
const opacityVal = $('opacityVal');
const modeEl = $('mode');
const hint = $('hint');
const grip = $('grip');
const rail = $('rail');
const thumb = $('thumb');

let activeId;
let fontSize = 18;

const HINTS = {
  read: 'Ctrl+Shift+E edit · right edge: scroll · corner: resize',
  edit: 'Ctrl+Shift+E read · drag here to move · corner: resize'
};

const updateThumb = () => {
  const { scrollTop, scrollHeight, clientHeight } = note;
  const track = rail.clientHeight;
  const overflow = scrollHeight > clientHeight + 1;
  thumb.hidden = !overflow;
  if (!overflow) return;
  const h = Math.max(28, (clientHeight / scrollHeight) * track);
  thumb.style.height = `${h}px`;
  thumb.style.top = `${(scrollTop / (scrollHeight - clientHeight)) * (track - h)}px`;
};

const apply = ({ mode, opacity, fontSize: size }) => {
  if (mode) {
    const edit = mode === 'edit';
    document.body.classList.remove('read', 'edit');
    document.body.classList.add(mode);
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
  requestAnimationFrame(updateThumb);
};

const dragWith = (el, onMove) => {
  el.addEventListener('pointerdown', e => {
    e.preventDefault();
    e.stopPropagation();
    const end = onMove(e);
    el.setPointerCapture(e.pointerId);
    ghost.hold(true);
    el.addEventListener('pointermove', end);
    el.addEventListener('lostpointercapture', () => {
      el.removeEventListener('pointermove', end);
      ghost.hold(false);
    }, { once: true });
  });
};

ghost.getState().then(s => {
  activeId = s.activeId;
  note.value = s.notes.find(n => n.id === activeId)?.text ?? '';
  apply(s);
});

ghost.onState(apply);
ghost.onHot(v => document.body.classList.toggle('hot', v));
ghost.onScroll(dir => note.scrollBy({ top: dir * fontSize * 1.5 * 4, behavior: 'smooth' }));

note.addEventListener('input', () => {
  ghost.updateNote(activeId, note.value);
  updateThumb();
});
note.addEventListener('scroll', updateThumb);
addEventListener('resize', updateThumb);
slider.addEventListener('input', () => ghost.setOpacity(slider.value / 100));
$('hideBtn').addEventListener('click', () => ghost.hide());
$('quitBtn').addEventListener('click', () => ghost.quit());

rail.addEventListener('wheel', e => {
  e.preventDefault();
  note.scrollTop += e.deltaY;
}, { passive: false });

rail.addEventListener('pointerdown', e => {
  if (e.target !== rail) return;
  const page = note.clientHeight * 0.9;
  note.scrollBy({ top: e.offsetY < thumb.offsetTop ? -page : page, behavior: 'smooth' });
});

dragWith(thumb, e => {
  const startY = e.screenY;
  const startTop = note.scrollTop;
  const ratio = (note.scrollHeight - note.clientHeight) / (rail.clientHeight - thumb.offsetHeight);
  return ev => { note.scrollTop = startTop + (ev.screenY - startY) * ratio; };
});

dragWith(grip, e => {
  const start = { x: e.screenX, y: e.screenY, w: innerWidth, h: innerHeight };
  return ev => ghost.resize(start.w + ev.screenX - start.x, start.h + ev.screenY - start.y);
});
