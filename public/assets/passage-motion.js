import { sound } from './sound.js';

const mix = (a, b, t) => a + (b - a) * t;
function ease(time, from, to) {
  const t = Math.min(1, Math.max(0, (time - from) / (to - from)));
  return t * t * (3 - 2 * t);
}
function print(node, paper, ink) {
  node.style.setProperty('--passage-paper', paper.toFixed(4));
  node.style.setProperty('--passage-type', ink.toFixed(4));
  node.style.setProperty('--caption-shift', (6 * (1 - ink)).toFixed(2) + 'px');
}
function clearPrint(node) {
  for (const name of ['--passage-paper', '--passage-type', '--caption-shift']) {
    node.style.removeProperty(name);
  }
}

export function cartridgePassage(node, shelf, paintCartridge) {
  const returning = node.classList.contains('passage-return');
  const surface = returning ? node : node.querySelector('.ch-world');
  const frame = surface.getBoundingClientRect();
  const center = document.documentElement.clientWidth / 2;
  const cardHeight = Math.min(innerHeight * 0.385, center * 0.98);
  const slotWidth = cardHeight * 0.82;
  const slotY = Math.min(innerHeight * 0.595, frame.bottom - cardHeight * 0.4);
  const seam = document.createElement('i');
  seam.className = 'passage-seam';
  seam.setAttribute('aria-hidden', 'true');
  seam.style.width = slotWidth + 'px';
  seam.style.marginLeft = -slotWidth / 2 + 'px';
  document.body.append(seam);
  let seated = returning;

  return {
    paint(t) {
      // Trigger on the physical contact, even if the user reverses the move.
      if (seated !== (t >= .39)) {
        seated = !seated;
        sound.effect(seated ? 'insert' : 'pass', seated ? 1 : -1);
      }
      const contact = ease(t, 0.19, 0.42);
      const feed = ease(t, 0.34, 0.78);
      const spread = ease(t, 0.3, 0.94);
      const rise = ease(t, 0.38, 0.96);
      const fall = Math.max(feed, ease(t, 0.29, 0.95));
      const left = mix(center - slotWidth / 2 - frame.left, 0, spread);
      const right = mix(center + slotWidth / 2 - frame.left, frame.width, spread);
      const top = mix(slotY - frame.top - 1, 0, rise);
      const bottom = mix(slotY - frame.top + 1, frame.height, fall);
      // The clipped shoulder echoes the keyed corner of the cartridge. It is
      // flat again by the time the actual, uncropped reading frame is in place.
      const notch = Math.sin(Math.PI * rise) * Math.min(17, frame.height * 0.026);
      const shoulder = left + (right - left) * 0.75;
      const points = [
        [left, top + notch],
        [left + notch, top],
        [shoulder, top],
        [shoulder + notch, top + notch * 0.56],
        [shoulder + notch * 3.2, top + notch * 0.56],
        [shoulder + notch * 4.2, top],
        [right, top],
        [right, bottom],
        [left, bottom],
      ];
      surface.style.clipPath =
        'polygon(' +
        points.map(([x, y]) => x.toFixed(2) + 'px ' + y.toFixed(2) + 'px').join(',') +
        ')';
      surface.style.opacity = String(ease(t, 0.12, 0.29));
      seam.style.opacity = String(ease(t, 0.03, 0.22) * (1 - ease(t, 0.3, 0.46)));
      seam.style.transform =
        'translateY(' + (slotY - 1) + 'px) scaleX(' + mix(0.18, 1, contact) + ')';
      shelf.style.setProperty('--shelf-print', String(1 - ease(t, 0, 0.32)));
      const paper = ease(t, 0.6, 0.96);
      if (returning) shelf.style.setProperty('--shelf-wash', paper);
      print(node, paper, ease(t, 0.67, 0.96));
      paintCartridge({
        align: ease(t, 0, 0.37),
        clear: ease(t, 0, 0.43),
        cardHeight,
        cardY: slotY + cardHeight * (-0.56 + 0.06 * contact + 0.37 * feed),
        tilt: 1 - contact,
        opacity: 1 - ease(t, 0.7, 0.83),
      });
    },
    clear() {
      seam.remove();
      shelf.style.removeProperty('--shelf-print');
      shelf.style.removeProperty('--shelf-wash');
      surface.style.removeProperty('clip-path');
      surface.style.removeProperty('opacity');
      clearPrint(node);
    },
  };
}

function focalPoint(img) {
  const values = getComputedStyle(img).objectPosition.split(' ').map(parseFloat);
  return values.map((value) => (Number.isFinite(value) ? value / 100 : 0.5));
}

export function thumbnailPassage(node, thumbnail) {
  const world = node.querySelector('.ch-world');
  const img = world.querySelector('img');
  const from = thumbnail.getBoundingClientRect();
  const to = world.getBoundingClientRect();
  const startFocus = focalPoint(thumbnail);
  const endFocus = focalPoint(img);
  const w = img.naturalWidth,
    h = img.naturalHeight;
  world.style.transformOrigin = img.style.transformOrigin = '0 0';
  img.style.width = w + 'px';
  img.style.height = h + 'px';
  img.style.maxWidth = 'none';
  return {
    paint(t) {
      const p = ease(t, 0, 1);
      const width = mix(from.width, to.width, p),
        height = mix(from.height, to.height, p);
      const sx = width / to.width,
        sy = height / to.height;
      const x = mix(from.left - to.left, 0, p),
        y = mix(from.top - to.top, 0, p);
      world.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0) scale(' + sx + ',' + sy + ')';
      // Cover the interpolated frame with undistorted artwork, including when
      // a portrait phone crops a landscape thumbnail differently from the page.
      const fit = Math.max(width / w, height / h);
      const dx = ((width - w * fit) * mix(startFocus[0], endFocus[0], p)) / sx;
      const dy = ((height - h * fit) * mix(startFocus[1], endFocus[1], p)) / sy;
      img.style.transform =
        'translate3d(' + dx + 'px,' + dy + 'px,0) scale(' + fit / sx + ',' + fit / sy + ')';
      print(node, ease(t, 0.07, 0.84), ease(t, 0.68, 0.97));
    },
    clear() {
      world.style.removeProperty('transform');
      world.style.removeProperty('transform-origin');
      for (const prop of ['width', 'height', 'max-width', 'transform', 'transform-origin'])
        img.style.removeProperty(prop);
      clearPrint(node);
    },
  };
}
