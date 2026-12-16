// Units are fractions of a ticket, then roll, pitch, yaw (degrees) and scale.
export const mix = (a,b,t) => a+(b-a)*t;
export const clamp = (x,min=0,max=1) => Math.max(min,Math.min(max,x));
export const blend = (a,b,t) => a.map((v,i) => mix(v,b[i],t));
export function smooth(t,start=0,end=1) {
  const u = clamp((t-start)/(end-start));
  return u*u*u*(10+u*(6*u-15));
}

export function transform([x,y,roll,pitch,yaw,s]) {
  return `translate3d(${100*x}%,${100*y}%,0) perspective(1500px) rotateZ(${roll}deg) rotateX(${pitch}deg) rotateY(${yaw}deg) scale(${s})`;
}

// Coordinates on a repeating contact sheet. Each screening is a camera
// stop. A trip to the next one can run in either direction across an edge.
const stops = [[0,0],[2,-1],[1,2],[-1,-2],[-2,1]];
const restAngle = -1.5;
const wrap = v => v-5*Math.round(v/5);
function spread(v) {
  // Carry the whole print out of view before wrapping to the other side.
  return v + Math.sign(v)*Math.max(0,Math.abs(v)-2)**2*5;
}

// Two cutaways per stop, laid out around the aperture. The columns are
// ordered from the left edge of the contact sheet to the right.
const cutaways = [
  [[-2.13,-1.55],[-1.06,1.90]],
  [[-.8,-.4],[.32,-1.88]],
  [[-.11,1.74],[1.68,.19]],
  [[1.42,-1.92],[-1.89,2.01]],
  [[2.17,1.37],[-1.81,-.46]],
];

// Match the velocity on either side of a stop, even if the camera changes
// direction there. A sustained scroll can pass through several at once.
function travel(previous,start,end,after,t) {
  const delta = wrap(end-start);
  const enter = (wrap(start-previous)+delta)/2;
  const exit = (delta+wrap(after-end))/2;
  return start + delta*t*t*(3-2*t) + t*(1-t)*((1-t)*enter-t*exit);
}

export function ticketField(deck) {
  const tickets = [...deck.querySelectorAll('.ticket')];
  const prints = [...deck.querySelectorAll('.film-still')];
  const seats = tickets.map((_,i) => {
    if (i < stops.length) return stops[i];
    const angle = (i-5)*2.4;
    return [2.1*Math.sin(angle),2.1*Math.cos(angle)];
  });
  const poses = new Map();
  const scales = [.292,.328,.263,.347,.285];
  let w,h,upright;
  function measure() {
    upright = deck.offsetHeight>deck.offsetWidth;
    w = deck.closest('.box-office').clientWidth/deck.offsetWidth;
    h = deck.parentElement.clientHeight/deck.offsetHeight;
  }
  measure();

  function paint(previous,from,to,after,t,leanX,leanY) {
    const [bx,by] = seats[tickets.indexOf(previous)];
    const [x,y] = seats[tickets.indexOf(from)];
    const [nx,ny] = seats[tickets.indexOf(to)];
    const [ax,ay] = seats[tickets.indexOf(after)];
    const dx = wrap(nx-x), dy = wrap(ny-y);
    const arc = Math.sin(Math.PI*t);
    const swing = arc*arc;
    // With two titles the usual incoming and outgoing tangents cancel.
    // Take opposite sides of a shallow oval so a held scroll never stalls.
    const bend = previous===to && after===from ? .14*arc : 0;
    const camX = travel(bx,x,nx,ax,t) + dy*bend;
    const camY = travel(by,y,ny,ay,t) - dx*bend;

    for (let i=0;i<tickets.length;i++) {
      const ticket = tickets[i];
      if (ticket.hidden) continue;
      const [px,py] = seats[i];
      const a = wrap(px-camX), b = wrap(py-camY);
      const front = from===to && ticket===from ? 1 : ticket===from ? 1-t : ticket===to ? t : 0;
      const focus = smooth(front,.06,1);
      const far = 1-focus;
      const z = scales[i%scales.length] * (upright ? .88 : 1);
      const scale = mix(z,1,focus);
      const roll = [-4,5,-6,3,-3][i%5];
      // Roll the paper slightly as we approach, then let it rest flat
      // for the tear. The distant parts move less under the pointer.
      const pose = [
        w*((upright ? .204 : .187)*spread(a) + far*(.014*Math.sin(4*i)+leanX*.009)),
        h*(.189*spread(b) + far*(.012*Math.cos(3*i)+leanY*.009)),
        mix(roll,restAngle,focus) + leanX*.8*focus - dy*front*swing*2.5,
        -b*(6*far+10*front*swing) - leanY*3*focus,
        -a*(9*far+14*front*swing) + leanX*4*focus,
        scale,
      ];
      poses.set(ticket,pose);
      ticket.style.transform = transform(pose);
      ticket.style.zIndex = Math.round(100*scale);
      ticket.style.opacity = 1-smooth(Math.abs(b),2,2.32);
    }

    // Separate depths and a small discrepancy in the travelling speeds
    // give the loose frames parallax without a second animation clock.
    for (let i=0;i<prints.length;i++) {
      const still = prints[i];
      const k = Math.floor(i/2);
      const ticket = tickets[k];
      if (ticket.hidden) continue;
      const [px] = seats[k];
      const close = i%2;
      const drift = close ? .068 : .2;
      const start = cutaways[2+Math.round(wrap(px-x))][close];
      const end = cutaways[2+Math.round(wrap(px-nx))][close];
      const s = smooth(t);
      const a = wrap(start[0] + x-camX + wrap(end[0]-start[0]+dx)*s + drift*dx*swing);
      const b = wrap(start[1] + y-camY + wrap(end[1]-start[1]+dy)*s + drift*dy*swing);
      const size = (close ? .97 : .72) + .19*Math.cos(i*8);
      const X = (upright ? .216 : .207)*spread(a) + leanX*drift*.13;
      const Y = .205*spread(b) + leanY*drift*.13 + .022*Math.sin(i*7);
      still.style.setProperty('--edge-fade',1-smooth(Math.abs(b),2,2.3));
      still.style.transform = `translate3d(${X*w*100}cqw,${Y*h*100}cqh,0) perspective(600px)
        rotateZ(${7*Math.cos(i*3.8)-2*a}deg) rotateY(${-a*12}deg) rotateX(${b*8}deg) scale(${size})`;
    }
  }
  return {paint,measure,poses,center:transform([0,0,restAngle,0,0,1])};
}
