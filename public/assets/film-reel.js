import { studyArtist } from './reel-art.js';

const clamp = value => Math.min(1, Math.max(0, value));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = t => t * t * (3 - 2 * t);
const step = (a, b, value) => smooth(clamp((value - a) / (b - a)));

// All positions are in screen heights. Keep moving a little between frames
// so a slow scroll doesn't hit a dead spot as a frame reaches the gate.
const first = .94;
const stride = .82;
const last = first + 2 * stride;
const through = .7;
const turn = 2*Math.PI;
const stops = [0, first, first + stride, last, 4.38];

// Keep the picture on the same plane as the paper. A hardware video layer
// can clip or disappear as its parent scales and rotates. Copy only newly
// decoded frames, and keep the still or the last good frame during a stall.
function movingPrint(video, reflection) {
  if (!video) return;
  // Dark prints the same decoded frame twice, in perfect sync.
  const surfaces = [video.parentElement, reflection].filter(Boolean).map(slot => {
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden','true');
    const context = canvas.getContext('2d',{alpha:false});
    slot.querySelector('img').before(canvas);
    return context;
  });
  if (surfaces.some(context => !context)) return;

  let active = false, pending, last = -1, aspect;
  const frames = !!video.requestVideoFrameCallback;
  // The strip has a fixed crop. The closing compositions need the
  // whole negative so their masks can change without resampling twice.
  function paint() {
    const {videoWidth:w,videoHeight:h} = video;
    if (!w || !h || video.readyState < 2) return;
    const width = aspect ? Math.min(w,Math.round(h*aspect)) : w;
    const height = aspect ? Math.min(h,Math.round(w/aspect)) : h;
    for (const context of surfaces) {
      const {canvas} = context;
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      context.drawImage(video,Math.floor((w-width)/2),Math.floor((h-height)/2),
        width,height,0,0,width,height);
      if (!canvas.hasAttribute('data-live') && active) {
        canvas.dataset.live = '';
        canvas.removeAttribute('data-held');
      }
    }
    last = video.currentTime;
  }
  function fit(ratio) {
    if (aspect === ratio) return;
    aspect = ratio;
    if (last >= 0) paint();
  }
  function schedule() {
    pending = frames ? video.requestVideoFrameCallback(draw) : requestAnimationFrame(draw);
  }
  function draw() {
    if (!active) return;
    if (last !== video.currentTime) paint();
    schedule();
  }
  function play(on, near = false) {
    // Buffer on approach without taking over playback from the current frame.
    if ((on || near) && !video.hasAttribute('src')) {
      video.muted = true;
      video.preload = 'auto';
      video.src = video.dataset.src;
    }
    if (active === on) return;
    active = on;
    if (!on) {
      if (frames) video.cancelVideoFrameCallback(pending);
      else cancelAnimationFrame(pending);
      video.pause();
      // The outgoing cell can still be on screen. Hold its exact frame
      // until the decoder resumes, including on a change of direction.
      for (const {canvas} of surfaces) {
        if (canvas.hasAttribute('data-live')) canvas.dataset.held = '';
        canvas.removeAttribute('data-live');
      }
      return;
    }
    schedule();
    video.play().catch(() => { if (video.paused) play(false); });
  }
  return {play,fit};
}

function fade(element, opacity) {
  element.style.opacity = opacity;
  element.style.visibility = opacity > 0 ? 'visible' : 'hidden';
}

export function createReel(sheet, scroll, motion, signal) {
  const scroller = sheet.parentElement;
  const pin = sheet.querySelector('.reel-pin');
  const anchor = pin.querySelector('.strip-anchor');
  const title = pin.querySelector('.screen-title');
  const launch = title.querySelector('.reel-launch');
  const lights = pin.querySelector('.house-lights');
  const film = pin.querySelector('.film-window');
  const strip = pin.querySelector('.film-strip');
  const cells = [...strip.querySelectorAll('.film-cell:not(.leader)')];
  const captions = pin.querySelectorAll('.film-captions p');
  const videos = cells.map(cell => cell.querySelector('video'));
  const prints = videos.map(video => movingPrint(video));
  const heading = title.firstElementChild;
  const lead = strip.querySelector('.before');
  const lastCell = strip.querySelector('.after');
  const art = pin.querySelector('.study-art');
  const split = pin.dataset.study === 'interstellar';
  const takes = [...art.querySelectorAll('video')];
  const loops = takes.map(video => movingPrint(video,
    art.querySelector(`[data-reflection="${video.parentElement.dataset.take}"]`)));
  const draw = studyArtist(art, pin.dataset.study);
  const credits = sheet.querySelector('.screen-credits');
  let width, height, startX, startY, thumbnail, gate, fill, stacked, creditEnd;
  let enabled = false;

  function measure() {
    const start = anchor.getBoundingClientRect();
    const stage = pin.getBoundingClientRect();
    width = stage.width;
    height = stage.height;
    creditEnd = (credits.offsetTop+credits.offsetHeight)/Math.max(1,height);
    gate = strip.offsetWidth;
    thumbnail = start.width / (cells.length * Math.max(1,gate));
    // Follow the first exposure, not the middle of the three-shot print.
    // Otherwise the opening moves past centre and has to double back.
    const angle = motion.matches ? -5*Math.PI/180 : 0;
    startX = start.left - stage.left + start.width/2 - gate*thumbnail*Math.cos(angle);
    startY = start.top - stage.top + start.height/2 - gate*thumbnail*Math.sin(angle);
    stacked = startX < width/2;
    const opening = lastCell.querySelector('.exposure');
    const w = opening.offsetWidth, h = opening.offsetHeight;
    fill = 1.025 * Math.max(width / w, height / h);
    if (w && h) prints.forEach(print=>print?.fit(w/h));
    // Render the lettering at its final size, even in the filmstrip.
    art.style.setProperty('--plate-scale',1/fill);
    update((scroller.scrollTop-sheet.offsetTop) / Math.max(1, height), enabled);
  }

  function update(distance, playing) {
    enabled = playing;
    const move = motion.matches;
    const d = Math.max(0,distance);
    const t = clamp(d/first);
    const intro = move ? smooth(t) : Number(d > .45);
    const lift = move ? t*(2-t) : intro;
    const front = move ? 1 - step(0,.54,d) : 1 - intro;
    const travel = 2 * clamp((d-first) / (2*stride));
    // A slight slowdown at each exposure, with continuous speed and
    // acceleration through the gate. Only the final exposure comes to rest.
    const intoArt = clamp((d-last)/stride);
    const fourth = smooth(intoArt) + through*intoArt*(1-intoArt)**2;
    const position = travel - (1-through)*Math.sin(turn*travel)/turn + fourth;
    const index = move ? position : Math.round(position);
    const open = move ? step(3.14,3.95,d) : Number(index === 3);
    const release = step(stops.at(-1),5.14,d);

    // Keep the dialog's accessible title even once its lettering has gone.
    title.style.opacity = front;
    const retreat = stacked ? .46*lift : .052*(1-front);
    heading.style.translate = move ? `0 ${-height*retreat}px` : '';
    title.style.pointerEvents = front > .3 ? '' : 'none';
    if (front < .3 && launch.contains(document.activeElement)) scroller.focus({preventScroll:true});
    launch.inert = front < .3;

    lights.style.opacity = move ? step(.02,.68,d) * (1-step(2.95,3.9,d)) : Number(intro && index<3);
    fade(film, move ? 1 - step(.48,.8,release) : 1-release);
    if (release < 1) {
      // Feed along the strip's own axis so the lift, tilt and horizontal
      // pull share the same tangent as the first frame reaches the gate.
      const feed = move ? through * first/stride * t*t*(1-t) : 0;
      const glide = move ? intro + 1.6*t*(1-t)**2 : intro;
      const x = mix(startX,width/2,glide);
      const y = mix(startY,height*mix(.448,.5,open),lift);
      const tilt = -2.85 + 1.65*Math.sin((index-feed)*Math.PI*.65);
      const angle = move ? mix(-5, tilt*(1-fourth), lift) : 0;
      const grow = move ? intro - 1.35*(t*(1-t))**2 : intro;
      const scale = mix(thumbnail,1,grow) * mix(1,fill,open);
      strip.style.transform = `translate(${x}px,${y}px) rotate(${angle}deg) scale(${scale})
        translate(${(feed-index-.5)*100}%, -50%)`;
      lead.style.opacity = step(.49,.96,intro)*.52;
      lastCell.style.opacity = step(.2,.87,intro)*mix(.53,1,step(2,2.92,index));
      if (index > 1.18) {
        // The visible part of the negative narrows as the strip fills
        // the screen. Keep every closing shot inside those bounds.
        art.style.setProperty('--half-view', `${width * .5 * fill / scale}px`);
        if (!split) art.style.setProperty('--view-height', `${height * fill / scale}px`);
        draw(move ? step(2.77,4.36,d) : 1, move ? release : 0);
      }

      const arrive = step(.54,.98,intro);
      cells.forEach((cell, i) => {
        const delta = index - i;
        const amount = Math.abs(delta);
        cell.style.opacity = mix(1, 1 - .46*step(.04,.98,amount), intro);
        const caption = captions[i];
        // Exchange one complete caption at a time, without ghosting
        // when the reader pauses halfway between two frames.
        const leave = step(.25,.51,amount);
        caption.style.opacity = arrive*(1-leave);
        caption.style.transform = move
          ? `translateY(${(1-arrive)*19-Math.sign(delta)*leave*26}%)` : '';
      });
    }

    // Give the closing images time to clear the credit text.
    const remaining = clamp((5.2-d)/.88);
    const leaving = d+1-creditEnd;
    credits.style.opacity = move ? step(4.74,5.14,d)*(1-step(width<height ? .12 : .35,width<height ? .58 : .87,leaving)) : 1;
    if (leaving>0 || credits.style.maskImage) {
      credits.style.maskImage = leaving>0
        ? `linear-gradient(transparent ${leaving*height+48}px, black ${leaving*height+94}px)` : '';
    }
    credits.style.translate = move ? `0 ${-height*.36*remaining}px` : '';
    const focused = Math.round(index);
    prints.forEach((print,i) => print?.play(
      playing && intro > .22 && focused === i,
      playing && d > .06 && Math.abs(index-i)<.82
    ));
    loops.forEach(loop => loop?.play(
      playing && focused === 3 && release < .8,
      playing && index > 1.65 && release < .9
    ));
    // The closing composition is opaque across the entire viewport.
    return open === 1 && release === 0;
  }

  const observer = new ResizeObserver(measure);
  observer.observe(scroller);
  observer.observe(anchor);
  observer.observe(credits);
  measure();

  const jump = top => scroll.jump(sheet.offsetTop+top);
  pin.querySelector('.to-scenes').addEventListener('click', () => jump(first*height), {signal});
  pin.querySelector('.to-credits').addEventListener('click', () => jump(credits.offsetTop), {signal});
  signal.addEventListener('abort', () => {
    observer.disconnect();
    [...prints,...loops].forEach(print => print?.play(false));
  }, {once:true});

  return {
    update,
    navigate(key) {
      const bottom = credits.offsetTop+credits.offsetHeight-height;
      const points = stops.map(stop => stop*height).concat(credits.offsetTop,bottom);
      const from = scroll.current()-sheet.offsetTop;
      if (key === 'Home') return jump(0);
      if (key === 'End') return jump(bottom);
      if (key.endsWith('Up')) return jump(points.findLast(p => p < from-4) ?? -height);
      jump(points.find(p => p > from+4) ?? sheet.offsetHeight);
    },
    dispose() {
      for (const video of [...videos, ...takes]) {
        if (video?.hasAttribute('src')) {
          video.removeAttribute('src');
          video.load();
        }
      }
    },
  };
}
