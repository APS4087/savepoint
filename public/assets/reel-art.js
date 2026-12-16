// Each last frame enters while the filmstrip is moving, rests, then
// hands off to the running projection. Every pose is reversible.
function ramp(value) {
  const t = Math.max(0, Math.min(1, value));
  return t*t*(3 - 2*t);
}

// Both frames are one plate high. Their shared edge rises, then
// the two halves part to uncover the projection for the credits.
function timeDifference(study) {
  const sea = study.querySelector('.miller');
  const farm = study.querySelector('.earth');
  const hour = sea.querySelector('p');
  const years = farm.querySelector('p');
  const seam = farm.querySelector('.time-line');
  return (p, release) => {
    const rise = ramp((p - .18) / .71);
    const reveal = ramp((p - .32) / .43);
    const answer = ramp((p - .52) / .41);
    const fade = 1 - ramp(release / .29);
    const edge = 11 * (1-rise);
    const opening = 65 * release;
    study.style.setProperty('--reframe', ramp((p - .49) / .36));
    sea.style.translate = `0 ${edge - opening}%`;
    farm.style.translate = `0 ${edge + opening}%`;
    hour.style.opacity = reveal * fade;
    years.style.opacity = answer * fade;
    hour.style.translate = `0 ${(1-reveal)*18}px`;
    years.style.translate = `0 ${(1-answer)*22}px`;
    seam.style.opacity = reveal * fade;
    seam.style.scale = `${.35 + .65*rise} 1`;
  };
}

function language(study) {
  const glass = study.querySelector('.language');
  const lines = study.querySelectorAll('.question > *');
  return (p, release) => {
    lines.forEach((line,i) => {
      const visible = ramp((p - .26 - .11*i) / .39);
      line.style.opacity = visible * (1-ramp(release/.31));
      line.style.translate = `0 ${(1-visible)*.37 - release*.6}em`;
    });
    // Close the iris on the ink left on the glass.
    glass.style.clipPath = release > 0
      ? `circle(${92*(1-ramp(release/.79))}% at var(--ink-x) var(--ink-y))` : '';
  };
}

function wager(study) {
  const halves = study.querySelectorAll('.wager');
  return (p, release) => {
    halves.forEach((half, i) => {
      const sign = i ? 1 : -1;
      const reveal = ramp((p - .3 - .2*i) / .38);
      const name = half.querySelector('p');
      name.style.opacity = reveal * (1-ramp(release/.27));
      name.style.translate = `${sign*(1-reveal)*.62}em 0`;
      half.style.translate = `${sign*115*release}% 0`;
      half.querySelector('.study-shot').style.translate = `${sign*5*(1-p)}% 0`;
    });
  };
}

function descent(study) {
  const shaft = study.querySelector('.descent');
  const depth = shaft.querySelector('b');
  const label = shaft.querySelector('p');
  let level;
  return (p, release) => {
    const fraction = ramp((p - .15) / .74);
    const floor = Math.round(1 + fraction * 143);
    if (level !== floor) {
      depth.textContent = String(floor).padStart(3,'0');
      level = floor;
    }
    label.style.opacity = ramp((p-.08)/.26) * (1-ramp(release/.34));
    shaft.style.setProperty('--depth', fraction);
    label.style.translate = `0 ${-142*release}%`;
    shaft.style.opacity = 1 - ramp(release/.79);
  };
}

function cycle(study) {
  const eras = study.querySelectorAll('.era');
  const interval = study.querySelector('.interval');
  return (p, release) => {
    eras.forEach((era,i) => {
      const arrive = ramp((p-.16-i*.09)/.49);
      const leave = ramp((release-.09*(2-i))/.63);
      era.style.translate = `0 ${-leave*101}%`;
      era.style.setProperty('--echo',1-arrive);
      era.querySelector('p').style.opacity = arrive*(1-ramp(release/.23));
    });
    interval.style.opacity = ramp((p-.59)/.32)*(1-ramp(release/.16));
  };
}

const artists = { interstellar: timeDifference, arrival: language, predestination: wager, silo: descent, dark: cycle };

export function studyArtist(study, name) {
  const draw = artists[name](study);
  let last, lastRelease;
  return (p, release) => {
    if (p === last && release === lastRelease) return;
    last = p;
    lastRelease = release;
    draw(p, release);
  };
}
