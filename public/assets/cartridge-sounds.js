// The same hollow shell and spring contacts underlie the different gestures.
// Render the short mono sounds once, then vary the playback rate on each pass.
const rate = 24000;
function render(ctx, kind) {
  const buffer = ctx.createBuffer(1, rate * .45, rate);
  const samples = buffer.getChannelData(0);
  let seed = 3852;
  function noise() {
    seed = Math.imul(seed, 1664525) + 1013904223 | 0;
    return seed / 2147483648;
  }

  function knock(start, hz, level, decay) {
    const offset = Math.round(start * rate);
    for (let i = 0; i < decay * 6 * rate; i++) {
      const t = i / rate;
      const phase = 2 * Math.PI * hz * t;
      const body = .56 * Math.sin(phase) + .46 * Math.sin(1.84 * phase) +
        .3 * Math.sin(3.29 * phase) + .12 * Math.sin(5.3 * phase);
      const edge = noise() * .8 * Math.exp(-330 * t);
      samples[offset + i] += level * (1 - Math.exp(-5000 * t)) * (body * Math.exp(-t / decay) + edge);
    }
  }

  function slide(start, duration, level) {
    let low = 0, high = 0;
    const offset = Math.round(start * rate);
    for (let i = 0; i < duration * rate; i++) {
      const x = i / (duration * rate);
      // Band-limited friction, with the light texture of the moulded ridges.
      high += (.29 - .12 * x) * (noise() - high);
      low += .075 * (high - low);
      const envelope = Math.sin(Math.PI * x) ** 2 * (1 + .19 * Math.sin(39 * x));
      samples[offset + i] += level * envelope * (high - low);
    }
  }

  switch (kind) {
    case 'paper':
      slide(0, .17, .054);
      slide(.085, .19, .022);
      knock(.14, 560, .014, .006);
      break;
    case 'tear':
      slide(0, .27, .055);
      for (let i = 0; i < 11; i++) {
        const at = .055 + .019 * i + noise() * .006;
        slide(at, .022 + .01 * noise(), .075);
        knock(at, 730 + noise() * 230, .013, .003);
      }
      slide(.21, .18, .028);
      break;
    case 'stamp':
      slide(0, .07, .034);
      knock(.038, 334, .063, .014);
      knock(.054, 210, .049, .018);
      break;
    case 'pass':
      slide(0, .105, .014);
      knock(.028, 460, .036, .009);
      knock(.041, 880, .012, .006);
      break;
    case 'lift':
      knock(0, 395, .047, .014);
      slide(.016, .21, .022);
      break;
    case 'insert':
      knock(0, 825, .044, .008);
      knock(.037, 261, .081, .014);
      knock(.05, 550, .019, .012);
      break;
    case 'release':
      knock(0, 330, .061, .017);
      knock(.026, 738, .034, .009);
      slide(.018, .16, .024);
      break;
    case 'tray':
      knock(0, 280, .048, .02);
      slide(.002, .34, .032);
      knock(.31, 340, .028, .017);
      break;
  }
  return buffer;
}

export function cartridgeSounds(ctx, bus) {
  const bank = new Map();
  let lastPass = -1;
  return (kind, direction = 1) => {
    const now = ctx.currentTime;
    if (kind === 'pass') {
      // Don't stack clicks during a quick fling across several cartridges.
      if (now - lastPass < .092) return;
      lastPass = now;
    }
    if (!bank.has(kind)) bank.set(kind, render(ctx, kind));
    const hit = ctx.createBufferSource();
    hit.buffer = bank.get(kind);
    hit.playbackRate.value = (direction < 0 ? .92 : 1) + (Math.random() - .5) * .065;
    hit.connect(bus);
    hit.start();
  };
}
