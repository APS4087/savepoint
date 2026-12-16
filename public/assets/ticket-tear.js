export const admissionDuration = 1040;
export const previewDuration = 1180;

// Both pieces use the existing print, with complementary edges along the
// perforation. Pivot on the last attached corner before letting it go.
export function splitTicket(ticket,returning=false) {
  const main = ticket.querySelector('.ticket-face');
  const portrait = ticket.offsetHeight>ticket.offsetWidth;
  const piece = main.cloneNode(true);
  const stub = document.createElement('span');
  stub.append(piece);
  stub.classList.add('loose-stub');
  stub.setAttribute('aria-hidden','true');
  ticket.append(stub);
  ticket.classList.add('cut');

  const divide = parseFloat(getComputedStyle(main).getPropertyValue('--divide'));
  const seam = Array.from({length:121},(_,i)=>{
    const tooth = Math.sin(i*73)*.19 + Math.cos(i*17)*.08;
    const a = (divide+tooth).toFixed(2)+'%';
    const b = (i/1.2).toFixed(2)+'%';
    return portrait ? b+' '+a : a+' '+b;
  }).join(',');
  main.style.clipPath = `polygon(0 0,${seam},${portrait ? '100% 0' : '0 100%'})`;
  piece.style.clipPath = `polygon(${seam},100% 100%,${portrait ? '0 100%' : '100% 0'})`;
  stub.style.transformOrigin = portrait ? `4% ${divide}%` : `${divide}% 96%`;
  const direction = returning ? 'reverse' : 'normal';
  const path = (x,y,angle,bend) => portrait
    ? `translate3d(${-y}%,${x}%,0) perspective(900px) rotate(${angle}deg) rotateX(${bend}deg)`
    : `translate3d(${x}%,${y}%,0) perspective(900px) rotate(${angle}deg) rotateY(${-bend}deg)`;
  const animation = stub.animate([
    {transform:path(0,0,0,0),opacity:1,easing:'cubic-bezier(.45,0,.6,1)'},
    {transform:path(.35,-.3,6,21),opacity:1,offset:.32,easing:'cubic-bezier(.33,0,.52,1)'},
    {transform:path(9,1,15,29),opacity:1,offset:.62,easing:'ease-out'},
    {transform:path(30,15,31,52),opacity:0},
  ],{duration:returning ? 550 : 620,delay:returning ? 275 : 0,direction,fill:'both'});

  function clear() {
    animation.cancel();
    stub.remove();
    main.style.clipPath = '';
    ticket.classList.remove('cut');
  }
  return {animation,portrait,clear};
}

export function tear(ticket,returning=false,lift) {
  const split = splitTicket(ticket,returning);
  const direction = returning ? 'reverse' : 'normal';
  const animations = [];
  if (lift && lift.from!==ticket.style.transform) {
    animations.push(ticket.animate([
      {transform:lift.from}, {transform:ticket.style.transform},
    ],{duration:lift.duration,easing:'cubic-bezier(.22,.44,.24,1)',fill:'both'}));
  }

  // Pull the whole field away from the opening, preserving each print's depth.
  const stills = ticket.parentElement.querySelector('.film-stills');
  animations.push(stills.animate([{opacity:1,scale:1},{opacity:0,scale:1.19}],
    {duration:returning ? 410 : 480,delay:returning ? 410 : 0,direction,fill:'both',easing:'ease-in-out'}));
  for (const print of ticket.parentElement.querySelectorAll('.ticket:not(.cut):not([hidden])')) {
    const depth = Number(print.dataset.depth);
    const start = print.style.transform;
    animations.push(print.animate([
      {transform:`scale(1) ${start}`,opacity:print.style.opacity || 1},
      {transform:`scale(1.26) ${start}`,opacity:0},
    ],{duration:returning ? 345 : 430,delay:(returning ? 425 : 0)+depth*12,direction,fill:'both',
       easing:'cubic-bezier(.33,.28,.18,1)'}));
  }
  for (const line of document.querySelectorAll('.cinema-head,.cinema-foot')) {
    animations.push(line.animate([
      {opacity:1,translate:'0 0'},
      {opacity:0,translate:line.matches('.cinema-head') ? '0 -19px' : '0 19px'},
    ],{duration:340,delay:returning ? 450 : 100,fill:'both',direction,easing:'ease-in-out'}));
  }
  function clear(rewound) {
    for (const animation of animations) animation.cancel();
    split.clear();
    lift?.release(rewound);
  }
  return {animations:[split.animation,...animations],clear};
}
