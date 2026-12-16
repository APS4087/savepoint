import { createReel } from './film-reel.js';
import { nextPrint } from './next-print.js';
import { screenScroll } from './screen-scroll.js';
import { sound } from './sound.js';

const clamp = t => Math.max(0,Math.min(1,t));
const ease = t => t*t*(3-2*t);

// One native scroll surface throughout a screening. Only the two prints
// either side of a cut need to exist, even after many laps of the stack.
export function filmSequence(container, ticket, adjacent, follow, motion) {
  const controller = new AbortController();
  const { signal } = controller;
  const dialog = container.closest('dialog');
  const scroller = document.createElement('div');
  scroller.className = 'screen-scroll';
  scroller.tabIndex = -1;
  const trail = document.createElement('div');
  scroller.append(trail);
  container.append(scroller);

  let current, left, right, depth = 0, enabled = false;
  let height = scroller.clientHeight, progress = 0;
  const scroll = screenScroll(scroller, () => current, motion, signal, paint, {
    bound, landing, points: () => left.next.points(),
  });

  function mount(item, before) {
    const lifetime = new AbortController();
    const fragment = document.getElementById('view-'+item.dataset.slug).content.cloneNode(true);
    const layer = fragment.querySelector('.projection');
    const clip = layer.querySelector('.feature-clip');
    const sheet = fragment.querySelector('.screen-sheet');
    const pin = sheet.querySelector('.reel-pin');
    const title = sheet.querySelector('h2');
    title.removeAttribute('id');
    layer.ariaHidden = 'true';
    sheet.inert = true;
    container.insertBefore(layer, before?.layer ?? scroller);
    scroller.insertBefore(sheet, before?.sheet ?? null);
    const next = nextPrint(sheet,adjacent(item,1),scroll,motion,lifetime.signal);
    const reel = createReel(sheet,scroll,motion,lifetime.signal);

    function render(y, h, incoming = 0, offset = 0) {
      if (incoming===1 && layer.style.visibility==='hidden') return;
      const d = y/h;
      const playing = enabled && motion.matches && !document.hidden && d>=0 && y<next.previewStart;
      // The ticket masks the change of projection behind the scroll surface.
      // Register the incoming typography to the viewport as the mask opens.
      layer.style.visibility = incoming>=1 ? 'hidden' : '';
      const rise = motion.matches ? ease(clamp((incoming-.03)/.225)) : Number(incoming>.5);
      pin.style.opacity = 1-rise;
      pin.style.translate = offset ? `0 ${rise*.055*h-offset}px` : '';
      const covered = reel.update(Math.max(0,d),playing);
      // Change the backdrop behind the opaque, defocused key art. During
      // the lift there should only be one image coming into focus.
      layer.style.setProperty('--progress',ease(clamp((d-2.25)/.68)));
      // Hold the underlying projection while the final frame fills the screen.
      if (!playing || d < 2.15 || covered) {
        if (!clip.paused) clip.pause();
      } else {
        if (!clip.hasAttribute('src')) {
          clip.muted = true;
          clip.src = clip.dataset.src;
        }
        if (clip.paused && !clip.error) clip.play().catch(()=>{});
      }
    }
    function stop() {
      lifetime.abort();
      clip.pause();
    }
    function dispose() {
      stop();
      reel.dispose();
      if (clip.hasAttribute('src')) { clip.removeAttribute('src'); clip.load(); }
      sheet.remove();
      layer.remove();
    }
    return {item,sheet,layer,title,clip,reel,next,render,stop,dispose};
  }

  function select(view) {
    if (current===view) return;
    if (current) {
      if (current.sheet.contains(document.activeElement)) scroller.focus({preventScroll:true});
      current.sheet.inert = true;
      current.layer.ariaHidden = 'true';
      current.title.removeAttribute('id');
      follow(view.item);
      sound.score(view.item);
    }
    current = view;
    current.sheet.inert = false;
    current.layer.removeAttribute('aria-hidden');
    current.title.id = 'screen-title';
  }
  left = mount(ticket);
  select(left);

  // Reserve the height of retired prints. No scrollTop reset, so a wheel
  // or touch gesture carries its original momentum across the join.
  function prepare(top,h) {
    if (right && top > right.sheet.offsetTop+1.5*h) {
      const start = right.sheet.offsetTop;
      left.dispose();
      left = right;
      right = null;
      depth++;
      trail.style.height = start+'px';
    }
    if (depth && top < left.sheet.offsetTop+1.15*h) {
      right?.dispose();
      right = left;
      const start = right.sheet.offsetTop;
      left = mount(adjacent(right.item,-1),right);
      depth--;
      trail.style.height = (depth ? Math.max(0,start-left.sheet.offsetHeight) : 0)+'px';
    }
    if (!right && top > left.next.points().preview-2*h) {
      right = mount(adjacent(left.item,1));
    }
  }

  function paint(top = scroller.scrollTop) {
    const h = Math.max(1,scroller.clientHeight);
    if (height && h !== height) {
      // On rotation keep the same point in the current film. The trailing
      // space represents old sheets in viewport units as well.
      if (depth) trail.style.height = Math.round(trail.offsetHeight*h/height)+'px';
      height = h;
      return scroll.reframe(current.sheet.offsetTop+progress*h);
    }
    height = h;
    prepare(top,h);
    const start = left.sheet.offsetTop;
    const cut = right?.sheet.offsetTop ?? Infinity;
    const marks = left.next.points();
    const {ready,end} = marks;
    const incoming = clamp((end-top)/(end-ready));
    // Native scrolling rounds to device pixels. Read the actual offset
    // before touching either projection so the controls stay registered.
    const offset = right && incoming ? Math.max(0,cut-scroller.scrollTop) : 0;
    // Stay on this title and score for the entire preview, even when
    // the viewer has nearly filled the line and then scrolls away.
    if (right && incoming<=.25) select(right);
    else if (incoming>.65) select(left);
    progress = (top-current.sheet.offsetTop)/h;
    left.render(top-start,h);
    right?.render(top-cut,h,incoming,offset);
    const paper = left.next.render(top,h,marks);
    dialog.toggleAttribute('data-paper',paper);
  }

  // One fling may reveal a ticket, never spend its momentum opening it.
  // The next input inks the line. Leave partial progress where it is.
  function bound(origin,top) {
    const {preview,ready,end} = left.next.points();
    if (top<=origin) return top;
    if (origin<preview-1) return Math.min(top,preview);
    if (origin<ready) return Math.min(top,ready);
    if (origin<end-1) return Math.min(top,end);
    return top;
  }

  function landing(top,direction) {
    const {preview,ready,end} = left.next.points();
    const h = scroller.clientHeight;
    if (top>=ready && top<end) {
      if (direction>0 || end-top<h*.12) return end;
      return preview;
    }
    if (top>preview-h && top<preview) {
      const nudge = Math.min(28,h*.06);
      if (top<preview-h+(direction<0 ? h*.2 : nudge)) return preview-h;
      if (top>preview-(direction>0 ? h*.2 : nudge)) return preview;
    }
    return top;
  }

  dialog.addEventListener('keydown',event=>{
    if (event.altKey || event.metaKey || event.ctrlKey) return;
    if (['PageDown','PageUp','ArrowDown','ArrowUp','Home','End'].includes(event.key)) {
      event.preventDefault();
      const {preview,end} = left.next.points();
      const from = scroll.current();
      if (event.key.endsWith('Down') && from>=preview-scroller.clientHeight-4 && from<end-4) {
        scroll.jump(from<preview-4 ? preview : end);
      } else if (event.key.endsWith('Up') && from>preview-scroller.clientHeight+4 && from<=end+4) {
        scroll.jump(from>preview+4 ? preview : preview-scroller.clientHeight);
      } else {
        current.reel.navigate(event.key);
      }
    }
  },{signal});

  function stop() {
    controller.abort();
    left.stop();
    right?.stop();
    dialog.removeAttribute('data-paper');
    if (right) (current===left ? right : left).layer.style.visibility = 'hidden';
  }
  return {
    scroller, get layer() { return current.layer; },
    holdWheel: scroll.holdWheel,
    start() { enabled = true; paint(); },
    stop,
    dispose() {
      stop();
      left.dispose();
      right?.dispose();
      scroller.remove();
    },
  };
}
