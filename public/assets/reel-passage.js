const corners = [[0, 0], [100, 0], [100, 100], [0, 100]];

// Zero-size marks also capture the tray's perspective and the individual card's hover angle.
function readCorners(element) {
  const marks = corners.map(([x, y]) => {
    const mark = document.createElement('span');
    mark.style.cssText = 'position:absolute;pointer-events:none;visibility:hidden;width:0;height:0;left:' + x + '%;top:' + y + '%';
    return mark;
  });
  element.append(...marks);
  const points = marks.map(mark => {
    const { x, y } = mark.getBoundingClientRect();
    return { x, y };
  });
  marks.forEach(mark => mark.remove());
  return points;
}

const mix = (from, to, t) => from + (to - from) * t;
function ease(t, start, end) {
  const x = Math.min(1, Math.max(0, (t - start) / (end - start)));
  return x * x * (3 - 2 * x);
}

// Map the four corners of the flat film frame to the projected corners of the cartridge.
function project(frame, points, rect) {
  const [a, b, c, d] = points.map(p => ({ x:p.x - rect.left, y:p.y - rect.top }));
  const x1 = b.x - c.x, x2 = d.x - c.x, y1 = b.y - c.y, y2 = d.y - c.y;
  const dx = a.x - b.x + c.x - d.x, dy = a.y - b.y + c.y - d.y;
  const det = x1 * y2 - x2 * y1;
  if (!det) return;
  const g = (dx * y2 - x2 * dy) / det, h = (x1 * dy - dx * y1) / det;
  const w = rect.width, v = rect.height;
  frame.style.transform = 'matrix3d(' + [
    (b.x-a.x+g*b.x)/w, (b.y-a.y+g*b.y)/w, 0, g/w,
    (d.x-a.x+h*d.x)/v, (d.y-a.y+h*d.y)/v, 0, h/v,
    0, 0, 1, 0, a.x, a.y, 0, 1
  ].join(',') + ')';
}

export function createReelPassage(link, dialog) {
  const frame = dialog.querySelector('.reel-frame');
  const film = frame.querySelector('.reel-film');
  const face = link.querySelector('.tray-cartridge');
  const label = face.querySelector('.card-label');
  const billing = face.querySelector('.cover-billing');
  const ink = label.querySelector('img');
  const labelRim = getComputedStyle(label).boxShadow;
  const initial = readCorners(face);
  const changedElements = [face, label, ink, billing];
  const previousStyles = changedElements.map(el => el.getAttribute('style'));
  let origin, raised, destination, bounds, sourceW, sourceH;
  let progress = 0, goal = 0, raf = 0, complete = null;

  dialog.classList.add('reel-travelling');
  dialog.showModal();
  frame.append(face);
  label.style.boxShadow = labelRim;
  measure(initial);
  paint(0);

  function measure(quad = readCorners(link)) {
    frame.style.transform = 'none';
    bounds = frame.getBoundingClientRect();
    sourceW = link.offsetWidth;
    sourceH = link.offsetHeight;
    face.style.width = sourceW + 'px';
    face.style.height = sourceH + 'px';
    face.style.transform = 'scale(' + bounds.width/sourceW + ',' + bounds.height/sourceH + ')';
    origin = quad;
    destination = corners.map(([x, y]) => ({ x:bounds.left + bounds.width*x/100, y:bounds.top + bounds.height*y/100 }));

    const cx = quad.reduce((sum, p) => sum + p.x, 0)/4;
    const cy = quad.reduce((sum, p) => sum + p.y, 0)/4;
    const side = cx < innerWidth/2 ? -1 : 1;
    const angle = side * .042, cos = Math.cos(angle), sin = Math.sin(angle);
    const lift = Math.min(sourceH * .43, Math.max(28, cy - 35 - sourceH * .52), 124);
    raised = quad.map(p => {
      const x = (p.x - cx)*1.07, y = (p.y - cy)*1.07;
      return { x:cx + x*cos - y*sin + side*sourceW*.08, y:cy + x*sin + y*cos - lift };
    });
  }

  function paint(t) {
    progress = t;
    const pull = ease(t, 0, .31);
    const unfold = ease(t, .27, .90);
    const reveal = ease(t, .34, .66);
    const rim = 1 - ease(t, .55, .91);
    const quad = origin.map((p, i) => ({
      x:mix(mix(p.x, raised[i].x, pull), destination[i].x, unfold),
      y:mix(mix(p.y, raised[i].y, pull), destination[i].y, unfold)
    }));
    project(frame, quad, bounds);
    const width = Math.hypot(quad[1].x - quad[0].x, quad[1].y - quad[0].y);
    const height = Math.hypot(quad[3].x - quad[0].x, quad[3].y - quad[0].y);
    // As the aperture widens, progressively expose more of the original landscape image.
    film.style.setProperty('--film-width', Math.max(1, bounds.width*height/(bounds.height*width)));
    ink.style.transform = 'scaleY(' + Math.max(1, sourceH*width/(sourceW*height)) + ')';
    const cut = [7.3, 8.85, 8.75, 6.7].map(n => n*rim + '%').join(' ');
    film.style.clipPath = 'inset(' + cut + ' round ' + 2.7*rim + '%)';
    film.style.opacity = reveal;
    face.style.opacity = 1 - ease(t, .75, .94);
    billing.style.opacity = 1 - ease(t, .29, .54);
    const shadow = pull*(1 - unfold);
    face.style.filter = 'drop-shadow(1px ' + (2 + 8*shadow) + 'px ' + (1 + 6*shadow) + 'px #14160e66)';
    dialog.style.setProperty('--paper', ease(t, .31, .85));
    dialog.style.setProperty('--caption', ease(t, .77, .98));
    dialog.style.setProperty('--detail-one', ease(t, .57, .86));
    dialog.style.setProperty('--detail-two', ease(t, .64, .95));
  }

  function finish() {
    cancelAnimationFrame(raf);
    raf = 0;
    paint(goal);
    if (goal === 1) {
      frame.style.removeProperty('transform');
      film.style.removeProperty('--film-width');
      film.style.removeProperty('clip-path');
      film.style.removeProperty('opacity');
      dialog.classList.remove('reel-travelling');
    }
    const callback = complete;
    complete = null;
    callback?.();
  }

  function moveTo(target, animate, onFinish) {
    if (raf && target === goal && animate) return;
    if (target === 0 && progress === 1) measure();
    cancelAnimationFrame(raf);
    goal = target;
    complete = onFinish;
    dialog.classList.add('reel-travelling');
    if (!animate || progress === target) { finish(); return; }
    const start = performance.now(), from = progress;
    const duration = Math.abs(target - from) * (target === 1 ? 880 : 660);
    function step(now) {
      const fraction = Math.min(1, (now - start)/duration);
      if (fraction === 1) { finish(); return; }
      paint(mix(from, target, fraction));
      raf = requestAnimationFrame(step);
    }
    raf = requestAnimationFrame(step);
  }

  function restore() {
    cancelAnimationFrame(raf);
    raf = 0;
    complete = null;
    frame.style.removeProperty('transform');
    film.style.removeProperty('--film-width');
    film.style.removeProperty('clip-path');
    film.style.removeProperty('opacity');
    dialog.style.removeProperty('--paper');
    dialog.style.removeProperty('--caption');
    dialog.style.removeProperty('--detail-one');
    dialog.style.removeProperty('--detail-two');
    dialog.classList.remove('reel-travelling');
    link.classList.add('reel-landing');
    link.append(face);
    changedElements.forEach((el, i) => {
      if (previousStyles[i] === null) el.removeAttribute('style');
      else el.setAttribute('style', previousStyles[i]);
    });
  }
  return { moveTo, restore, finishOnResize() { if (raf) finish(); } };
}
