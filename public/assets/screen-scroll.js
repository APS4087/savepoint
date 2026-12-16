import { previewDuration } from './ticket-tear.js';

// Touch and scrollbar gestures own the real scroll position. Wheel input
// follows a moving target with the same damped response as the ticket stack.
export function screenScroll(scroller, active, motion, signal, paint, {bound,landing,points}) {
  let frame = 0, last = 0, position, target, written, speed = 0;
  let directing = false, dissolve, fade;
  let timer, touching = false, settling = false, direction = 0;
  let wheelStart, lastWheel = -Infinity, lastSize = 0, touchStart;
  let revealAt = 0, ticketWheel = -Infinity;
  const limit = () => scroller.scrollHeight - scroller.clientHeight;
  const clip = top => Math.max(0,Math.min(limit(),top));
  const opening = () => frame && position<target && target===points().end;

  function stop() {
    clearTimeout(timer);
    scroller.style.overflowY = '';
    lastWheel = -Infinity;
    touchStart = undefined;
    cancelAnimationFrame(frame);
    frame = 0;
    speed = 0;
    directing = settling = false;
    dissolve?.cancel();
    fade?.cancel();
    dissolve = fade = undefined;
  }

  function write(y) {
    scroller.scrollTop = y;
    written = scroller.scrollTop;
    // Paint on the same frame and keep subpixel movement in the filmstrip.
    paint(y);
  }

  function spring(dt) {
    const rate = settling ? 7.8 : directing ? 8.7 : 10.6;
    const lead = scroller.clientHeight * .86;
    const offset = Math.max(-lead, Math.min(lead,position-target));
    const slope = speed + rate*offset;
    const decay = Math.exp(-rate*dt);
    position += (offset+slope*dt)*decay - offset;
    speed = (speed-slope*rate*dt)*decay;
  }

  function advance(now) {
    if (Math.abs(scroller.scrollTop-written) > 1) return stop();
    if (!directing && now < revealAt) {
      frame = requestAnimationFrame(advance);
      return;
    }
    const dt = Math.max(0,Math.min(64,now-Math.max(last,directing ? 0 : revealAt)));
    last = now;
    const {ready,end} = points();
    const entering = target===end && position<end;
    // At the perforation switch from wheel momentum to a fixed duration
    // so the stub gets the same time to peel away on every swipe.
    if (entering && position>=ready) {
      position = Math.min(end,position+(end-ready)*dt/previewDuration);
      speed = 0;
    } else {
      spring(dt/1000);
      if (entering && position>ready) position = ready;
    }
    if (Math.abs(target-position)<.45 && Math.abs(speed)<5) {
      write(target);
      scroller.style.overflowY = '';
      frame = 0;
      speed = 0;
      directing = settling = false;
    } else {
      write(position);
      frame = requestAnimationFrame(advance);
    }
  }

  function wake() {
    if (frame) return;
    written = position = target = scroller.scrollTop;
    last = performance.now();
    frame = requestAnimationFrame(advance);
  }

  // Settle only between two prints, after input has stopped. Keep the
  // existing spring velocity and hand control back on the next gesture.
  function settle() {
    clearTimeout(timer);
    if (touching || !direction) return;
    // At the end of a swipe the browser can keep supplying momentum
    // long after the star reaches the edge. Give the tear the scroll
    // surface immediately. A new touch can still interrupt it.
    if (touchStart!==undefined && direction>0 && written===points().ready) {
      touchStart = undefined;
      const {end} = points();
      if (!motion.matches) return write(end);
      scroller.style.overflowY = 'hidden';
      wake();
      settling = true;
      target = end;
      return;
    }
    timer = setTimeout(()=>{
      const from = frame ? target : scroller.scrollTop;
      const to = landing(from,direction);
      if (to === from) return;
      if (!motion.matches) return write(to);
      // Let the ink catch up with a fast swipe before opening the mask.
      if (frame && Math.abs(from-position)>scroller.clientHeight*.055) return settle();
      wake();
      settling = true;
      target = to;
    },165);
  }

  function wheel(event) {
    if (!event.deltaY) return;
    if (!event.cancelable || event.defaultPrevented ||
        event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) {
      if (!opening()) stop();
      return;
    }
    event.preventDefault();
    const unit = event.deltaMode === 1 ? 24 : event.deltaMode === 2 ? scroller.clientHeight : 1;
    const delta = event.deltaY*unit;
    const now = performance.now();
    // A click doesn't end OS momentum. Discard the tail from browsing
    // tickets, but let a fresh gesture build up as the picture opens.
    if (now-ticketWheel<135 && now<revealAt && Math.abs(delta)<32) {
      ticketWheel = now;
      return;
    }
    ticketWheel = -Infinity;
    if (delta>0 && opening()) return;
    if (dissolve || fade) stop();
    if (directing) {
      directing = false;
      target = position;
    }
    // A decaying trackpad tail belongs to the arriving gesture. Allow a
    // fresh push or sustained wheel turn once the ticket has caught up.
    const caught = !frame || Math.abs(target-position)<5;
    const fresh = now-lastWheel>165 || direction*delta<0 ||
      (caught && Math.abs(delta)>=Math.max(8,lastSize));
    lastWheel = now;
    lastSize = Math.abs(delta);
    if (!fresh && settling && direction*delta>0 && delta*(target-position)>0) return;
    if (motion.matches) wake();
    else target = position = scroller.scrollTop;
    settling = false;
    if (fresh) wheelStart = target;
    if (delta*(target-position)<0) {
      target = position;
      wheelStart = position;
    }
    // Brake through a reversal without crossing the title or the next
    // ticket's scroll stops. Keep the perforation timing independent.
    if (speed*delta<0) {
      const h = scroller.clientHeight;
      const carry = position<points().preview-h ? Math.min(h*.42,position*10) : 0;
      speed = Math.sign(speed)*Math.min(Math.abs(speed),carry);
    }
    const next = now<revealAt ? Math.min(scroller.clientHeight*.94,target+delta) : target+delta;
    const to = clip(bound(wheelStart,next));
    if (target===to) return;
    target = to;
    direction = Math.sign(delta);
    if (!motion.matches) write(target);
    settle();
  }

  function skip(top) {
    // Fade the old type out before moving to the destination. This skips
    // the intermediate clips and lets the underlying projection crossfade.
    const { clip:background, sheet } = active();
    dissolve = background.animate([
      {opacity:getComputedStyle(background).opacity},{opacity:top > sheet.offsetTop ? 1 : 0}
    ],{duration:520,easing:'ease-in-out'});
    const outgoing = fade = scroller.animate([{opacity:1},{opacity:0}],{duration:165,fill:'forwards'});
    outgoing.onfinish = () => {
      if (fade !== outgoing) return;
      write(top);
      outgoing.cancel();
      fade = scroller.animate([{opacity:0},{opacity:1}],{duration:360,easing:'ease-out'});
    };
  }

  function jump(destination,through = false) {
    clearTimeout(timer);
    scroller.style.overflowY = '';
    settling = false;
    lastWheel = -Infinity;
    touchStart = undefined;
    const top = clip(destination);
    scroller.focus({preventScroll:true});
    if (dissolve || fade) stop();
    if (!motion.matches) return write(top);
    if (!through && Math.abs(top-scroller.scrollTop) > scroller.clientHeight*2) {
      stop();
      return skip(top);
    }
    wake();
    if ((top-position)*speed < 0) speed = 0;
    directing = true;
    target = top;
  }

  scroller.addEventListener('wheel',wheel,{passive:false,signal});
  scroller.addEventListener('scroll',() => {
    if (scroller.scrollTop === written) return;
    if (frame || fade) stop();
    direction = Math.sign(scroller.scrollTop-(written ?? 0));
    written = scroller.scrollTop;
    if (touchStart!==undefined) {
      const bounded = bound(touchStart,written);
      if (bounded!==written) {
        write(bounded);
        settle();
        return;
      }
    }
    paint(written);
    settle();
  },{passive:true,signal});
  // A tap on the paper shouldn't strand a half-torn ticket. A new
  // scroll still takes over as soon as its first movement arrives.
  scroller.addEventListener('pointerdown',()=>{ if (!opening()) stop(); },{signal});
  scroller.addEventListener('touchstart',()=>{
    if (opening()) scroller.style.overflowY = '';
    else stop();
    touching = true;
    direction = 0;
    touchStart = scroller.scrollTop;
  },{passive:true,signal});
  for (const type of ['touchend','touchcancel']) {
    scroller.addEventListener(type,()=>{ touching = false; settle(); },{passive:true,signal});
  }
  window.addEventListener('resize',refresh,{signal});
  signal.addEventListener('abort',stop,{once:true});
  function refresh() {
    // A resize changes the destination before this event fires. Check
    // the new scroll range after the film has been reframed.
    const advancing = frame && position<target;
    stop();
    paint(scroller.scrollTop);
    const {ready,end} = points();
    if (advancing && scroller.scrollTop>=ready && scroller.scrollTop<end) jump(end,true);
  }
  motion.addEventListener('change',refresh,{signal});
  document.addEventListener('visibilitychange',refresh,{signal});
  return {
    holdWheel(delay, last = -Infinity) {
      const now = performance.now();
      revealAt = now+delay;
      ticketWheel = now-last < 450 ? now : -Infinity;
    },
    jump, current: () => directing ? target : scroller.scrollTop,
    reframe(top) { stop(); write(clip(top)); },
  };
}
