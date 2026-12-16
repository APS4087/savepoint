import { sound } from './sound.js';

const choices = [...document.querySelectorAll('a.collection')];
const motion = matchMedia('(prefers-reduced-motion: no-preference)');

window.addEventListener('keydown', event => {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  const next = ['ArrowRight', 'ArrowDown'].includes(event.key);
  if (!next && !['ArrowLeft', 'ArrowUp'].includes(event.key)) return;
  event.preventDefault();
  const current = choices.indexOf(document.activeElement);
  const index = current < 0 ? (next ? 0 : choices.length - 1) : (current + (next ? 1 : -1) + choices.length) % choices.length;
  choices[index].focus();
});

for (const link of choices) {
  const effect = () => sound.effect(link.classList.contains('movies') ? 'paper' : 'pass');
  link.addEventListener('pointermove', event => {
    if (!motion.matches || event.pointerType !== 'mouse') return;
    const box = link.getBoundingClientRect();
    link.style.setProperty('--ry', ((event.clientX - box.left) / box.width - .5) * 20 + 'deg');
    link.style.setProperty('--rx', (.5 - (event.clientY - box.top) / box.height) * 16 + 'deg');
  });
  link.addEventListener('pointerleave', () => {
    link.style.removeProperty('--ry');
    link.style.removeProperty('--rx');
  });
  link.addEventListener('pointerenter', event => { if (event.pointerType === 'mouse') effect(); });
  link.addEventListener('focus', () => { if (link.matches(':focus-visible')) effect(); });
  link.addEventListener('pointerdown', effect);
}
