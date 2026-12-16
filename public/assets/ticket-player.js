import { clamp, mix, ticketField } from './ticket-poses.js';

// One position drives the entire pile. Only wrap the indices, never the
// spring, so changing direction or passing the last print costs no frames.
export function ticketPlayer(desk,deck,motion,select) {
  const field = ticketField(deck);
  let pile, position, goal, speed, selected;
  let upright = deck.offsetHeight>deck.offsetWidth;
  let wheelTimer, frame, last, drag, swiped = false, lifted = false;
  let wheelStart, shortcut, reverseTravel = 0, lastWheel = -Infinity;
  const coast = .15; // Seconds per spring response, in ticket coordinates.
  let mouseX=0, mouseY=0, leanX=0, leanY=0;
  const wrap = i => ((i % pile.length)+pile.length)%pile.length;
  // A direct pick splices a single leg into the same scroll path. Both
  // directions remain continuous if the viewer takes over mid-flight.
  function slot(i) {
    if (shortcut && (i-shortcut.start)*shortcut.direction>0) i += shortcut.skip;
    return wrap(i);
  }
  function finishShortcut() {
    if (!shortcut) return;
    const offset = slot(selected)-selected;
    selected += offset;
    position += offset;
    goal += offset;
    shortcut = null;
  }

  function paint() {
    const base = Math.floor(position);
    const fraction = position-base;
    const current = Math.round(position);
    if (selected!==current) {
      const direction = Math.sign(current-selected);
      selected = current;
      select(slot(current),direction);
    }
    field.paint(pile[slot(base-1)],pile[slot(base)],pile[slot(base+1)],pile[slot(base+2)],
      fraction,leanX,leanY);
    if (position===goal && position===selected && !wheelTimer && !drag) finishShortcut();
  }

  function settle() {
    lifted = false;
    cancelAnimationFrame(frame);
    clearTimeout(wheelTimer);
    frame = wheelTimer = speed = reverseTravel = 0;
    position = goal = selected;
    mouseX = mouseY = leanX = leanY = 0;
    drag = null;
    desk.classList.remove('turning','dragging');
    pile.forEach(print=>print.classList.remove('over'));
    paint();
  }
  function set(items,index) {
    shortcut = null;
    pile = items;
    selected = index;
    settle();
  }

  // Leave the surrounding prints exactly where they are when the viewer
  // clicks. Only the chosen ticket needs to be square to measure the crop.
  function lift(ticket) {
    lifted = true;
    cancelAnimationFrame(frame);
    clearTimeout(wheelTimer);
    frame = wheelTimer = 0;
    drag = null;
    const from = ticket.style.transform;
    ticket.style.transform = field.center;
    const distance = Math.abs(selected-position);
    return {
      from, lastWheel,
      duration: 155 + 180*distance,
      release(rewound) {
        if (!rewound) return settle();
        lifted = false;
        // Escape can put the ticket back between stops. Ease the whole
        // field the rest of the way, starting with the pose just returned.
        speed = 0;
        mouseX = mouseY = 0;
        paint();
        aim(selected);
      },
    };
  }

  function wake() {
    if (frame) return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }
  function tick(now) {
    frame = 0;
    const dt = clamp((now-last)/1000,.001,.05);
    last = now;
    const ease = 1-Math.exp(-dt/.083);
    leanX = mix(leanX,mouseX,ease);
    leanY = mix(leanY,mouseY,ease);
    if (Math.abs(leanX-mouseX)<.002) leanX = mouseX;
    if (Math.abs(leanY-mouseY)<.002) leanY = mouseY;
    // Critically damped follow-through. Frequencies are time-based so that
    // a trackpad nudge and a flick have the same weight at 60 and 120 Hz.
    const held = swiped && drag;
    const response = held ? .032 : coast;
    const rate = 1/response;
    // Keep a strong flick legible without clipping the actual velocity.
    const offset = held ? position-goal : clamp(position-goal,-.78,.78);
    const destination = position-offset;
    const slope = speed+rate*offset;
    const decay = Math.exp(-rate*dt);
    position = destination+(offset+slope*dt)*decay;
    speed = (speed-slope*rate*dt)*decay;
    if (Math.abs(position-goal)<.00035 && Math.abs(speed)<.003) {
      position = goal;
      speed = 0;
    }
    if (!wheelTimer && !held && Math.abs(position-goal)<.006 && Math.abs(speed)<.04)
      desk.classList.remove('turning');
    paint();
    if (position!==goal || speed || mouseX!==leanX || mouseY!==leanY) frame = requestAnimationFrame(tick);
  }

  function startTurn() {
    mouseX = mouseY = 0;
    pile.forEach(t=>t.classList.remove('over'));
    desk.classList.add('turning');
  }
  function aim(next) {
    goal = next;
    if (motion.matches) wake();
    else {
      position = goal;
      paint();
      desk.classList.remove('turning');
    }
  }
  function step(direction) {
    if (pile.length<2 || swiped && drag) return;
    clearTimeout(wheelTimer);
    wheelTimer = 0;
    startTurn();
    aim(Math.round(goal)+direction);
  }
  function pick(index) {
    clearTimeout(wheelTimer);
    wheelTimer = 0;
    finishShortcut();
    const distance = wrap(index-selected);
    const delta = distance>pile.length/2 ? distance-pile.length : distance;
    if (!delta) return;
    startTurn();
    if (Math.abs(delta)>1 && Math.abs(position-selected)<.08) {
      const direction = Math.sign(delta);
      shortcut = {start:selected,direction,skip:delta-direction};
      aim(selected+direction);
    } else {
      aim(selected+delta);
    }
  }

  function landing(value,start,threshold) {
    const stop = Math.round(value);
    if (start!==null && stop===start && Math.abs(value-start)>threshold) return start+Math.sign(value-start);
    return stop;
  }

  // Use the shelf's scroll distance and unbounded target. Fractional trackpad
  // deltas (including OS momentum) are never rounded between tickets.
  function wheel(event) {
    if (event.ctrlKey || event.metaKey || drag || pile.length<2 || event.defaultPrevented) return;
    const horizontal = Math.abs(event.deltaX)>Math.abs(event.deltaY);
    const delta = horizontal ? event.deltaX : event.deltaY;
    if (!delta) return;
    if (event.cancelable) event.preventDefault();
    const stride = upright ? clamp(innerHeight*.51,296,496) : clamp(innerHeight*.59,320,624);
    const pixels = delta*(event.deltaMode===1 ? 16 : event.deltaMode===2 ? stride : 1);
    lastWheel = performance.now();
    if (!wheelTimer) {
      wheelStart = Math.round(goal);
      reverseTravel = 0;
      startTurn();
    }

    // Take up outstanding travel on a deliberate reversal. Keep the current
    // speed so the pile decelerates through zero rather than jumping tracks.
    if (motion.matches && pixels*(goal-position)<0) {
      reverseTravel += Math.abs(pixels);
      if (reverseTravel>=3) {
        goal = position;
        wheelStart = null;
      }
    } else reverseTravel = 0;
    const limit = motion.matches ? 1.65 : Infinity;
    goal = clamp(goal+pixels/stride,position-limit,position+limit);
    // A short wheel notch can advance one print. Once the gesture has
    // crossed a slot or turned back, land on the nearest print instead.
    if (wheelStart!==null && Math.abs(goal-wheelStart)>=.5) wheelStart = null;
    if (motion.matches) wake();

    // Resolve a short wheel notch while the field is still accelerating.
    // Keep listening longer for the small trailing deltas of a trackpad.
    const notch = wheelStart!==null && Math.abs(pixels)>=40;
    clearTimeout(wheelTimer);
    wheelTimer = setTimeout(()=>{
      wheelTimer = 0;
      aim(landing(goal,wheelStart,Math.min(.14,48/stride)));
    },notch ? 68 : 135);
  }

  function hover(event) {
    if (lifted) return;
    const print = pile[slot(selected)];
    const over = !desk.classList.contains('turning') && event?.pointerType==='mouse' &&
      event.target.closest('.ticket')===print && !document.documentElement.dataset.admission;
    print.classList.toggle('over',!!over);
    if (over) {
      print.style.setProperty('--x',event.offsetX+'px');
      print.style.setProperty('--y',event.offsetY+'px');
    }
    if (!motion.matches) return;
    const track = event?.pointerType==='mouse' && !desk.classList.contains('turning') &&
      !document.documentElement.dataset.admission;
    mouseX = track ? clamp(event.clientX/innerWidth)*2-1 : 0;
    mouseY = track ? clamp(event.clientY/innerHeight)*2-1 : 0;
    if (mouseX!==leanX || mouseY!==leanY) wake();
  }

  function down(event) {
    if (event.button!==0 || !event.isPrimary || event.target.closest('.cinema-head,.cinema-foot')) return;
    swiped = false;
    drag = {x:event.clientX,y:event.clientY,id:event.pointerId,at:event.timeStamp};
  }
  function move(event) {
    if (!drag) return hover(event);
    if (event.pointerId!==drag.id || pile.length<2) return;
    const dx = event.clientX-drag.x, dy = event.clientY-drag.y;
    if (!swiped) {
      if (Math.hypot(dx,dy)<7) return;
      swiped = true;
      desk.setPointerCapture(drag.id);
      desk.classList.add('dragging');
      clearTimeout(wheelTimer);
      wheelTimer = 0;
      drag.horizontal = Math.abs(dx)>Math.abs(dy);
      startTurn();
      drag.start = position;
      drag.base = selected;
      const size = drag.horizontal ? deck.offsetWidth : deck.offsetHeight;
      drag.span = Math.max(240,Math.min(540,size*(upright ? .86 : .71)));
      drag.velocity = drag.delta = 0;
    }
    const delta = -(drag.horizontal ? dx : dy)/drag.span;
    const dt = Math.max(.004,(event.timeStamp-drag.at)/1000);
    drag.velocity = mix(drag.velocity,(delta-drag.delta)/dt,-Math.expm1(-dt/.045));
    drag.delta = delta;
    drag.at = event.timeStamp;
    goal = drag.start+delta;
    if (motion.matches) wake();
  }

  function release(event) {
    if (!drag || event.pointerId!==drag.id) return;
    const swipe = drag;
    drag = null;
    if (!swiped) return;
    desk.classList.remove('dragging');
    if (event.type!=='pointerup') return aim(Math.round(position));
    if (motion.matches) {
      const age = Math.max(0,event.timeStamp-swipe.at)/1000;
      const releaseSpeed = swipe.velocity*Math.exp(-age/.065);
      goal += clamp(releaseSpeed*.155,-1.25,1.25);
      const brake = position+speed*coast;
      if (speed*releaseSpeed>0 && speed*(brake-goal)>0) goal = brake;
    }
    aim(landing(goal,swipe.base,Math.min(.15,40/swipe.span)));
  }

  desk.addEventListener('wheel',wheel,{passive:false});
  desk.addEventListener('pointerdown',down);
  desk.addEventListener('pointermove',move);
  desk.addEventListener('pointerup',release);
  desk.addEventListener('pointercancel',release);
  desk.addEventListener('pointerleave',()=>hover(null));
  motion.addEventListener('change',settle);
  new ResizeObserver(()=>{
    upright = deck.offsetHeight>deck.offsetWidth;
    field.measure();
    if (!lifted) paint();
  }).observe(deck.parentElement);
  return {set,lift,step,pick,poses:field.poses,get swiped(){ return swiped; }};
}
