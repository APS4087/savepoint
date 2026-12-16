import { cover } from './print-frame.js';
import { previewDuration, splitTicket } from './ticket-tear.js';
import { sound } from './sound.js';

const clamp = t => Math.max(0,Math.min(1,t));
const ease = t => t*t*(3-2*t);
const step = (a,b,t) => ease(clamp((t-a)/(b-a)));
const mix = (a,b,t) => a+(b-a)*t;

// The marquee, the printed ticket and the projection are three points
// along one reversible scroll. Only the last part opens automatically.
export function nextPrint(sheet, ticket, scroll, motion, signal) {
  const roll = sheet.querySelector('.next-roll');
  const stage = roll.querySelector('.preview-stage');
  const feed = roll.querySelector('.preview-feed');
  const type = roll.querySelector('.preview-type');
  const heading = type.querySelector('.preview-heading');
  const name = type.querySelector('h3');
  const pass = roll.querySelector('.preview-pass');
  const print = pass.querySelector('.ticket');
  const track = pass.querySelector('.preview-track');
  const shot = roll.querySelector('.preview-shot');
  const { slug, title } = ticket.dataset;
  name.textContent = title;
  print.dataset.slug = shot.dataset.film = slug;
  print.style.setProperty('--stock',ticket.style.getPropertyValue('--stock'));
  print.append(ticket.querySelector('.ticket-face').cloneNode(true));
  const photo = print.querySelector('img');
  const art = photo.cloneNode();
  art.className = 'feature-art';
  shot.append(art);

  const next = sheet.querySelector('.next-print');
  next.querySelector('span').textContent = title;
  for (const button of [next,pass]) {
    button.setAttribute('aria-label','Continue to '+title);
    button.addEventListener('click',()=>scroll.jump(sheet.offsetTop+sheet.offsetHeight,true),{signal});
  }

  // Read the actual printed aperture once the ticket is square to the
  // screen. Keep the image at projector resolution even in the small mask.
  let framing, split, armed = false;
  stage.hidden = true;
  const observer = new ResizeObserver(()=>{ framing = null; });
  observer.observe(stage);
  signal.addEventListener('abort',()=>{
    observer.disconnect();
    split?.clear();
  },{once:true});

  // Seek the actual stack tear with the same playhead as the picture.
  // Scrolling back rejoins the stub without replaying the sound.
  function tearAt(open) {
    if (!open) {
      split?.clear();
      split = null;
      return;
    }
    if (split && !framing && split.portrait!==(print.offsetHeight>print.offsetWidth)) {
      split.clear();
      split = null;
    }
    if (!split) {
      split = splitTicket(print);
      split.animation.pause();
      split.animation.effect.updateTiming({duration:750});
      if (armed) sound.effect('tear');
    }
    split.animation.currentTime = open*previewDuration;
  }

  function measure() {
    const screen = stage.getBoundingClientRect();
    const rect = photo.getBoundingClientRect();
    const ratio = photo.naturalWidth / photo.naturalHeight || 16/9;
    const from = cover(photo,rect.width,rect.height,ratio);
    const to = cover(art,screen.width,screen.height,ratio);
    art.style.width = to.w+'px';
    art.style.height = to.h+'px';
    return {
      x: rect.x-screen.x+from.x, y: rect.y-screen.y+from.y,
      scale: from.w/to.w, to,
      edges: [rect.top-screen.top,screen.right-rect.right,screen.bottom-rect.bottom,rect.left-screen.left],
    };
  }

  function project(t) {
    shot.style.visibility = t ? 'visible' : '';
    if (!t) return;
    framing ??= measure();
    const { x,y,scale,to,edges } = framing;
    // Let the gap at the perforation read before the picture starts
    // moving. The last third of the tear overlaps the expansion.
    const p = step(.35,.84,t);
    shot.style.clipPath = `inset(${edges.map(v=>v*(1-p)+'px').join(' ')})`;
    shot.style.opacity = step(.28,.38,t);
    shot.style.setProperty('--shade',p);
    art.style.transform = `translate3d(${mix(x,to.x,p)}px,${mix(y,to.y,p)}px,0) scale(${mix(scale,1,p)})`;
  }

  function points() {
    const preview = sheet.offsetTop+roll.offsetTop;
    return { preview, ready: preview+feed.offsetHeight, end: sheet.offsetTop+sheet.offsetHeight };
  }

  function render(top,h,{preview,ready,end}) {
    // At full bleed the same art is already waiting in the projection.
    const active = top>preview-h && top<end-.05*(end-ready);
    if (stage.hidden===active) stage.hidden = !active;
    const move = motion.matches;
    const open = clamp((top-ready)/(end-ready));
    tearAt(active && move ? open : 0);
    armed = active && move && !open;
    if (!active) return false;
    const reveal = clamp(1+(top-preview)/h);
    const pressure = clamp((top-preview)/(ready-preview));
    const waiting = move ? 1-step(.1,1,reveal) : 0;
    const lift = move ? ease(pressure) : 0;
    const leave = move ? step(.04,.55,open) : 0;
    name.style.transform = `translateY(${waiting*95}%)`;
    heading.style.opacity = move ? 1-step(0,.17,open) : 1;
    type.style.translate = `0 ${(-lift*.065-leave*.08)*h}px`;
    type.style.opacity = 1-leave;
    pass.style.opacity = move ? 1-step(.55,.72,open) : 1;
    pass.style.transform = `translateY(${(waiting*.16-lift*.14)*h}px) rotate(${move ? -7*(1-lift)+waiting*12 : 0}deg)`;
    track.style.setProperty('--inked',pressure);
    track.style.opacity = 1-step(0,.21,open);
    project(move ? open : Number(open>.5));
    return top>preview-Math.max(35,h*.06) && open<(move ? .77 : .5);
  }

  return {points,render,get previewStart(){ return roll.offsetTop; }};
}
