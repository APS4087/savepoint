import { ticketIntro } from './ticket-intro.js';
import { ticketPlayer } from './ticket-player.js';
import { sound } from './sound.js';
import { createScreening } from './screening.js';

const desk = document.querySelector('.box-office');
const deck = desk.querySelector('.deck');
const tickets = [...deck.querySelectorAll('.ticket')];
const stills = [...deck.querySelectorAll('.film-still')];
const filters = [...desk.querySelectorAll('.filters button')];
const controls = [...desk.querySelectorAll('[data-step]')];
const number = desk.querySelector('.number');
const total = desk.querySelector('.total');
const status = desk.querySelector('[role="status"]');
const title = document.title;
const motion = matchMedia('(prefers-reduced-motion: no-preference)');
const screening = createScreening(exit, adjacent, follow);
const turnEase = 'cubic-bezier(.2,.79,.18,1)';
const wrap = i => (i + pile.length) % pile.length;
const pad = i => String(i).padStart(2,'0');
let filter, pile, index;
const player = ticketPlayer(desk,deck,motion,select);
const active = () => pile[index];

function select(current,direction) {
  const focused = active()===document.activeElement;
  index = current;
  display();
  save();
  if (focused) active().focus({preventScroll:true});
  sound.effect('paper',direction);
  if (motion.matches) number.animate([
    {opacity:.25,translate:`0 ${direction*.45}em`},
    {opacity:1,translate:'0 0'},
  ],{duration:340,easing:turnEase});
}

function display() {
  number.textContent = pad(index+1);
  total.textContent = pad(pile.length);
  status.textContent = active().dataset.title + ', ' + (index+1) + ' of ' + pile.length;
  for (const button of filters) button.setAttribute('aria-pressed',button.dataset.kind===filter);
  controls.forEach(button => { button.disabled = pile.length < 2; });
  for (const ticket of tickets) {
    const ordinal = pile.indexOf(ticket);
    if (ordinal < 0) {
      ticket.hidden = ticket.inert = true;
      continue;
    }
    const depth = wrap(ordinal-index);
    ticket.hidden = false;
    ticket.dataset.depth = depth;
    ticket.inert = false;
    ticket.removeAttribute('aria-hidden');
    ticket.setAttribute('aria-label',(depth ? 'Select ' : 'Open ') + ticket.dataset.title + ', ' + ticket.dataset.kind);
    ticket.setAttribute('aria-haspopup',depth ? 'false' : 'dialog');
    ticket.classList.remove('over');
  }
}

function setFilter(kind, ticket) {
  pile = tickets.filter(t => kind==='All' || t.dataset.kind===kind);
  filter = kind;
  index = Math.max(0,pile.indexOf(ticket));
  for (const frame of stills) {
    frame.toggleAttribute('data-away',!pile.some(t=>t.dataset.slug===frame.dataset.from));
  }
  display();
  player.set(pile,index);
}

function href(watch) {
  const url = new URL(location.href);
  if (filter === 'All') url.searchParams.delete('show');
  else url.searchParams.set('show',filter.toLowerCase());
  url.hash = (watch ? 'watch-' : 'ticket-') + active().dataset.slug;
  return url;
}
function save() { history.replaceState(history.state,'',href(false)); }
function admit(direct = false, lift) {
  document.title = active().dataset.title + ' — Savepoint';
  screening.open(active(),direct,lift);
}
function adjacent(ticket, direction) {
  return pile[wrap(pile.indexOf(ticket)+direction)];
}
function follow(ticket) {
  index = pile.indexOf(ticket);
  display();
  player.set(pile,index);
  document.title = ticket.dataset.title + ' — Savepoint';
  history.replaceState(history.state,'',href(true));
}
function exit() {
  if (!screening.active) return;
  if (history.state?.fromTickets) history.back();
  else {
    save();
    sync();
  }
}

function sync(initial = false) {
  const ticket = tickets.find(t => ['#ticket-','#watch-'].some(prefix => location.hash === prefix + t.dataset.slug));
  const query = new URL(location.href).searchParams.get('show');
  const choice = filters.find(b => b.dataset.kind.toLowerCase() === query);
  let kind = choice?.dataset.kind ?? 'All';
  if (ticket && ticket.dataset.kind !== kind) kind = 'All';
  cancelFilter();
  if (screening.active && !location.hash.startsWith('#watch-')) {
    document.title = title;
    // Next ticket may have changed the selection during the screening.
    save();
    screening.close(active());
    return;
  }
  setFilter(kind,ticket);
  if (ticket && location.hash.startsWith('#watch-')) admit(initial);
}
window.addEventListener('popstate', () => sync());

// Reframe shared prints as the other titles move into the distance.
const filterAnimations = new Set();
function cancelFilter() {
  for (const animation of filterAnimations) animation.cancel();
  filterAnimations.clear();
  if (pile) tickets.forEach(t=>{ t.hidden = !pile.includes(t); });
}
function filterTo(kind) {
  if (kind===filter || screening.active) return;
  const selected = active();
  const before = new Map(pile.map(t=>[t,getComputedStyle(t).transform]));
  cancelFilter();
  setFilter(kind,selected);
  save();
  sound.effect('paper');
  if (!motion.matches) return;
  for (const ticket of tickets) {
    const leaving = ticket.hidden;
    if (leaving && !before.has(ticket)) continue;
    const depth = +ticket.dataset.depth;
    const rest = ticket.style.transform;
    const under = `scale(.7) ${leaving ? before.get(ticket) : rest}`;
    if (leaving) {
      ticket.hidden = false;
      ticket.style.zIndex = 0;
    }
    const anim = ticket.animate([
      {transform:before.get(ticket) ?? under,opacity:before.has(ticket) ? 1 : 0},
      {transform:leaving ? under : rest,opacity:leaving ? 0 : 1},
    ],{duration:leaving ? 385 : 655,delay:leaving ? 0 : depth*37,easing:turnEase,fill:'backwards'});
    filterAnimations.add(anim);
    anim.onfinish = () => {
      if (!filterAnimations.delete(anim)) return;
      if (leaving) ticket.hidden = true;
    };
  }
}
for (const button of filters) button.addEventListener('click',()=>filterTo(button.dataset.kind));
for (const button of controls) button.addEventListener('click',()=>step(Number(button.dataset.step)));
function step(direction) {
  cancelFilter();
  player.step(direction);
}
desk.addEventListener('wheel',()=>{ if (filterAnimations.size) cancelFilter(); },{passive:true});
desk.addEventListener('pointerdown',event=>{
  if (filterAnimations.size && !event.target.closest('.filters')) cancelFilter();
});

document.addEventListener('keydown',event => {
  if (document.querySelector('.screening[open]') || event.altKey || event.ctrlKey || event.metaKey) return;
  if (['ArrowRight','ArrowDown','ArrowLeft','ArrowUp'].includes(event.key)) {
    event.preventDefault();
    step(['ArrowRight','ArrowDown'].includes(event.key)?1:-1);
  } else if ((event.key==='Enter' || event.key===' ') && event.target===document.body) {
    event.preventDefault();
    active().click();
  }
});

for (const ticket of tickets) ticket.addEventListener('click',event => {
  if ((player.swiped && event.detail) || screening.active) return;
  if (active()!==ticket) {
    cancelFilter();
    player.pick(pile.indexOf(ticket));
    return;
  }
  cancelFilter();
  save();
  history.pushState({fromTickets:true},'',href(true));
  admit(false,player.lift(ticket));
});

sync(true);
ticketIntro(deck,pile,motion,player.poses);
