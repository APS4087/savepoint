import { cover } from './print-frame.js';
import { admissionDuration, tear } from './ticket-tear.js';
import { sound } from './sound.js';
import { filmSequence } from './film-sequence.js';

const dialog = document.querySelector('.screening');
const closeButton = dialog.querySelector('.ticket-back');
const container = dialog.querySelector('.show');
const motion = matchMedia('(prefers-reduced-motion: no-preference)');

function aperture(ticket, layer, options, reverse = false) {
  const print = ticket.querySelector('.ticket-image img');
  const image = layer.querySelector('.feature-art');
  const bounds = print.getBoundingClientRect();
  const { width, height } = dialog.getBoundingClientRect();
  const angle = new DOMMatrix(getComputedStyle(ticket).transform);
  const degrees = Math.atan2(angle.b,angle.a) * 180 / Math.PI;
  const ratio = print.naturalWidth / print.naturalHeight || 16 / 9;
  const w = print.offsetWidth, h = print.offsetHeight;
  const start = cover(print,w,h,ratio);
  const end = cover(image,width,height,ratio);
  const offsetX = (width-w)/2, offsetY = (height-h)/2;
  const x = bounds.left + (bounds.width - width)/2;
  const y = bounds.top + (bounds.height - height)/2;
  // Leave the printed image uncovered while the stub comes away. Hold the
  // same framing on the way back, until the last corner is reunited.
  const order = ([small,full]) => reverse ? [
    {...full,easing:'cubic-bezier(.48,.02,.23,1)'}, {...small,offset:.78}, small,
  ] : [
    small, {...small,offset:.25,easing:'cubic-bezier(.38,.02,.23,1)'}, full,
  ];
  layer.animate(reverse ? [{opacity:1},{opacity:0}] : [{opacity:0},{opacity:1}],
    {duration:100,delay:reverse ? 565 : 210,fill:'both'});
  image.style.width = end.w+'px';
  image.style.height = end.h+'px';
  // The outer frame crops the top and left, the inner gate the bottom
  // and right. Their overlap opens with translations alone. Compensate
  // on the print so it stays registered and always scales uniformly.
  const slide = (x,y) => `translate3d(${x}px,${y}px,0)`;
  const home = slide(0,0);
  const gate = layer.querySelector('.projection-gate');
  gate.animate(order([
    {transform:slide(-2*offsetX,-2*offsetY)}, {transform:home},
  ]),options);
  if (reverse) gate.querySelector('video').animate(order([
    {transform:slide(offsetX,offsetY)}, {transform:home},
  ]),options);
  image.animate(order([
    {transform:`${slide(2*offsetX+start.x,2*offsetY+start.y)} scale(${start.w/end.w})`},
    {transform:`${slide(end.x,end.y)} scale(1)`},
  ]),options);
  return order([
    {transform:`${slide(x,y)} rotate(${degrees}deg) ${slide(offsetX,offsetY)}`},
    {transform:`${home} rotate(0deg) ${home}`},
  ]);
}

export function createScreening(exit, adjacent, follow) {
  let current, transition;
  closeButton.addEventListener('click', exit);
  dialog.addEventListener('cancel', event => { event.preventDefault(); exit(); });

  function finish() {
    transition?.finish();
    transition = null;
  }
  function play(element, frames, options, done, companions) {
    if (!motion.matches) return done();
    const animation = element.animate(frames, options);
    transition = {
      finish() {
        animation.onfinish = null;
        animation.cancel();
        done();
      },
    };
    animation.onfinish = finish;
    if (!companions) return;
    // Hold the short paper movements on the picture's clock, so Back or
    // Escape in the middle of admitting a ticket retraces the same gesture.
    for (const part of companions) {
      const end = part.effect.getComputedTiming().endTime;
      if (end<options.duration) part.effect.updateTiming({endDelay:options.duration-end});
    }
    transition.rewind = complete => {
      transition.rewind = null;
      done = complete;
      const time = animation.currentTime ?? 0;
      if (time<10) return finish();
      for (const part of [animation,...companions]) {
        part.currentTime = time;
        part.playbackRate = -1.25;
        part.play();
      }
    };
  }
  function open(ticket, direct = false, lift) {
    finish();
    const last = current;
    last?.stop();
    if (!dialog.open) {
      sound.dock(dialog);
      dialog.showModal();
    }
    dialog.dataset.moving = '';
    const view = current = filmSequence(container,ticket,adjacent,follow,motion);
    sound.score(ticket, direct ? 0 : .32);
    const arrive = () => {
      const image = view.layer.querySelector('.feature-art');
      image.style.width = image.style.height = '';
      last?.dispose();
      delete dialog.dataset.moving;
      view.start();
      dialog.focus({preventScroll:true});
    };
    if (direct || !motion.matches) {
      lift?.release();
      return arrive();
    }
    const duration = last ? 725 : admissionDuration;
    sound.effect(last ? 'paper' : 'tear');
    const reveal = {duration:445,delay:last ? 410 : 675,fill:'backwards',easing:'cubic-bezier(.24,.7,.2,1)'};
    view.holdWheel(reveal.delay,lift?.lastWheel);
    view.scroller.animate([{opacity:0},{opacity:1}],reveal);
    view.scroller.querySelector('h2').animate([
      {clipPath:'inset(0 0 100% 0)',translate:'0 .38em'},
      {clipPath:'inset(-16% -5% -16% -5%)',translate:'0 0'},
    ],reveal);
    view.scroller.querySelector('.edition').animate([{translate:'0 15px'},{translate:'0 0'}],reveal);
    const options = {duration};
    if (last) {
      last.scroller.animate([{opacity:1},{opacity:0}],{duration:215,fill:'forwards'});
      play(view.layer,[
        {clipPath:'inset(49.98% 0)',easing:'cubic-bezier(.57,.03,.13,1)'},
        {clipPath:'inset(0% 0)'},
      ],options,arrive);
    } else {
      const frames = aperture(ticket,view.layer,options);
      const paper = tear(ticket,false,lift);
      const parts = [
        ...paper.animations,
        ...view.scroller.getAnimations({subtree:true}),
        ...view.layer.getAnimations({subtree:true}),
      ];
      play(view.layer,frames,options,()=>{
        paper.clear();
        view.clearPaper = null;
        arrive();
      },parts);
      view.clearPaper = () => paper.clear(true);
    }
  }
  function close(ticket, then) {
    if (!current) return;
    const view = current;
    const rewind = motion.matches && view.scroller.scrollTop===0 && transition?.rewind;
    if (!rewind) finish();
    current = null;
    sound.score(null);
    view.stop();
    dialog.dataset.moving = '';
    function depart() {
      view.clearPaper?.();
      view.dispose();
      dialog.close();
      delete dialog.dataset.moving;
      sound.dock();
      ticket.focus({preventScroll:true});
      then?.();
    }
    if (motion.matches) {
      sound.effect('paper',-1);
      if (rewind) return rewind(depart);
      view.scroller.animate([{opacity:1},{opacity:0}],{duration:180,fill:'forwards'});
      const video = view.layer.querySelector('video');
      video.animate([{opacity:getComputedStyle(video).opacity},{opacity:0}],
        {duration:280,fill:'forwards'});
    }
    if (motion.matches) view.clearPaper = tear(ticket,true).clear;
    const options = {duration:840,fill:'forwards'};
    const frames = motion.matches ? aperture(ticket,view.layer,options,true) : [];
    play(view.layer,frames,options,depart);
  }
  return {open,close, get active(){ return !!current; }};
}
