export const CAMERA_Z = 8;
const mix = (a, b, t) => a + (b - a) * t;

function ease(time, from, to) {
  const t = Math.min(1, Math.max(0, (time - from) / (to - from)));
  return t * t * t * (t * (t * 6 - 15) + 10);
}

export function openingLayout(progress, width, height, heroHeight, count) {
  if (progress >= 1) return null;
  const spread = ease(progress, 0, .25);
  const land = ease(progress, .29, 1);
  const stackHeight = Math.min(210, height * .22, width * .33);
  const small = Math.min(8, Math.max(4, height * .008));
  return {
    pitchY: stackHeight / Math.max(1, count - 1) / height * spread * (1 - land),
    centerOffset: count % 2 === 0 ? .5 * (1 - land) : 0,
    reach: land * (1 + .32 * (1 - land)),
    size: mix(2.8, small, spread) / heroHeight,
    grow: ease(progress, .335, 1),
    turn: ease(progress, .40, .985),
    land,
  };
}

// Project once into viewport fractions for both the printed and WebGL shelves.
// A label that finishes loading during the entrance lands in the same place.
export function shelfCardPose(delta, phone, pointerX, pointerY, speed, line) {
  const distance = Math.abs(delta), sign = Math.sign(delta);
  const spacing = phone ? .508 * distance : .340 * Math.tanh(distance / 1.20) + .105 * distance;
  let x = (phone ? .50 : .535) + sign * spacing;
  let y = (phone ? .49 : .505) - (delta > 0 ? .078 : .033) * Math.min(distance, 3);
  let depth = -1.52 * distance;
  let size = (1 - .049 * Math.min(distance, 4)) * CAMERA_Z / (CAMERA_Z - depth);
  const t = Math.min(1, distance);
  const turn = t * t * (3 - 2 * t);
  const away = Math.min(2, Math.max(0, distance - 1));
  const center = Math.exp(-2.2 * distance * distance);
  let yaw = mix(-20, delta < 0 ? -141 + 10 * away : 45 + 8 * away, turn) + center * (pointerX * 2 - speed * 1.6);
  let pitch = mix(10, sign > 0 ? 12 : -7, turn) + center * pointerY * 1.5;
  let roll = mix(-6, sign > 0 ? -10 : 5.5, turn) + center * speed * .72;

  if (line) {
    // Each rank unfolds toward its own side. The destination also determines
    // its size and angle, so the last frame is simply the live shelf pose.
    x = mix(.5, x, line.reach);
    y = mix(.5, y, line.land) - (delta + line.centerOffset) * line.pitchY;
    size = mix(line.size, size, line.grow);
    depth = mix(-.025 * distance, depth, line.land);
    yaw *= line.turn;
    pitch *= line.turn;
    roll *= line.turn;
  }
  return { x, y, size, depth, yaw, pitch, roll, turn };
}
