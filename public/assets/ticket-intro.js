import { sound } from './sound.js';
import { blend, smooth, transform } from './ticket-poses.js';

const timeout = ms => new Promise(resolve => setTimeout(resolve,ms));

// All the prints share one clock. Hand off back to front at precisely 90°
// so the detailed, full-size front is never the enlarged small home SVG.
function deal(backs,deck,tickets,poses) {
  const home = backs.getBoundingClientRect();
  const box = deck.getBoundingClientRect();
  const upright = box.height > box.width;
  const dx = home.left + home.width/2 - box.left - box.width/2;
  const dy = home.top + home.height/2 - box.top - box.height/2;
  const width = upright ? innerWidth*.255 : Math.min(innerWidth*.23,innerHeight*.39);
  const stride = upright ? innerWidth*.15 : Math.min(innerWidth*.17,innerHeight*.3);
  const duration = 1940;
  const animations = [];
  const extras = [];
  const prints = [...backs.children].reverse();
  // Fan the first five printed backs out from the shared home-page stack.
  const fan = tickets.slice(0,5);
  for (let i=prints.length; i<fan.length; i++) {
    const back = prints[2].cloneNode(true);
    back.style.setProperty('--stock',fan[i].style.getPropertyValue('--stock'));
    extras.push(back);
    prints.push(back);
    backs.prepend(back);
  }

  for (const back of prints.slice(fan.length)) {
    animations.push(back.animate([{opacity:1},{opacity:0}],{duration:360,fill:'both'}));
  }
  for (const extra of tickets.slice(fan.length)) {
    animations.push(extra.animate([{opacity:0},{opacity:1}],{duration:240,delay:1630,fill:'both'}));
  }
  const starts = prints.map(back => {
    const mat = new DOMMatrix(getComputedStyle(back).transform);
    return [mat.e/home.width,mat.f/home.height,Math.atan2(mat.b,mat.a)*180/Math.PI,0,0,1];
  });
  for (const [i,ticket] of fan.entries()) {
    const end = poses.get(ticket);
    const slot = i ? Math.sign(end[0])*(Math.abs(end[0]) > .31*innerWidth/box.width ? 2 : 1) : 0;
    const x = slot*stride, y = (slot*slot-1.8)*stride*(upright ? .28 : .15);
    const angle = slot*(upright ? 13 : 10);
    const spread = [x/home.width,y/home.height,angle,0,0,width/home.width];
    const reveal = [(x+dx)/box.width,(y+dy)/box.height,angle,0,0,width/box.width];
    const edge = Math.round(46 + slot*5)/100;
    const gather = i ? edge+.05 : .54;
    const frontFrames = [], backFrames = [];
    for (let frame=0; frame<=100; frame++) {
      const t = frame/100;
      const open = smooth(t,.025+i*.013,edge-.014);
      const back = blend(starts[i],spread,open);
      back[1] -= .15*Math.sin(open*Math.PI);
      back[2] += slot*4*Math.sin(open*Math.PI);
      const flip = 180*smooth(t,edge-.15,edge+.15);
      back[3] = Math.min(90,flip);
      backFrames.push({transform:transform(back),opacity:t>edge ? 0 : i<3 ? 1 : smooth(t,.08,.19)});

      const settle = smooth(t,gather,i ? .90+.015*i : 1);
      const face = blend(reveal,end,settle);
      face[3] += Math.max(-90,flip-180);
      const curve = Math.sin(Math.PI*settle);
      face[1] -= curve*(upright ? .07 : .14);
      face[2] += curve*(i%2 ? -5 : 5);
      face[4] -= slot*curve*6;
      face[5] += .038*curve;
      frontFrames.push({transform:transform(face),opacity:t<edge ? 0 : 1});
    }
    const options = {duration,fill:'both'};
    animations.push(prints[i].animate(backFrames,options),ticket.animate(frontFrames,options));
  }
  const stills = deck.querySelector('.film-stills');
  animations.push(stills.animate([
    {transform:'scale(.24)',opacity:0}, {transform:'scale(1)',opacity:1},
  ],{duration:965,delay:935,fill:'both',easing:'cubic-bezier(.2,.65,.18,1)'}));
  for (const el of document.querySelectorAll('.cinema-head,.cinema-foot,.sound-toggle')) {
    const head = el.matches('.cinema-head');
    animations.push(el.animate([
      {opacity:0,translate:head ? '0 -18px' : '0 18px'}, {opacity:1,translate:'0 0'},
    ],{duration:500,delay:head ? 1280 : 1430,fill:'both',easing:'cubic-bezier(.18,.74,.13,1)'}));
  }
  return {animations,extras};
}

export async function ticketIntro(deck,pile,motion,poses) {
  const root = document.documentElement;
  if (!root.dataset.admission) return;
  // Deal in visible depth order so the final frame matches a restored stack.
  const tickets = [...pile].sort((a,b)=>Number(a.dataset.depth)-Number(b.dataset.depth));
  const listeners = new AbortController();
  let show;
  function finish() {
    listeners.abort();
    delete root.dataset.admission;
    show?.animations.forEach(animation => animation.cancel());
    show?.extras.forEach(back => back.remove());
  }
  const options = {signal:listeners.signal,capture:true,passive:true};
  for (const name of ['pointerdown','wheel','keydown','pagehide','popstate','resize']) {
    window.addEventListener(name,finish,options);
  }
  motion.addEventListener('change',finish,options);
  const ready = Promise.allSettled([document.fonts.ready,...tickets.slice(0,5).map(t=>t.querySelector('img').decode())]);
  try {
    await new Promise(requestAnimationFrame);
    if (!listeners.signal.aborted) sound.prepare();
    await Promise.race([Promise.allSettled([window.ticketArrival,ready]),timeout(530)]);
    await new Promise(requestAnimationFrame);
    if (!root.dataset.admission || listeners.signal.aborted || !motion.matches) return;
    const backs = document.querySelector('.pile .passes');
    root.dataset.admission = 'deal';
    show = deal(backs,deck,tickets,poses);
    await Promise.allSettled(show.animations.map(a=>a.finished));
  } finally {
    finish();
  }
}
