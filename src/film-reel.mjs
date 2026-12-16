import { e, pad } from './shared.mjs';

// A poster and a silent loop share the same crop. The build checks both.
export const studyClips = {
  interstellar: {
    miller: 'A small ship on a vast ocean.',
    earth: 'Dust blowing across the porch at the family farm.',
  },
  arrival: { language: 'A circle of ink forms in the mist above two figures.' },
  predestination: {
    stranger: 'A stranger stands at one end of a bar.',
    bartender: 'The bartender looks across the counter.',
  },
  silo: { shaft: 'The stairwell spirals down past crowded landings.' },
  dark: {
    echo: 'A face in profile against the chalkboard.',
    cycle: 'A yellow raincoat in a room covered with names.',
  },
};

function studyShot(slug, name, reflection = false) {
  const base = `../assets/cinema/${slug}-${name}`;
  const video = `<video muted loop playsinline disablepictureinpicture disableremoteplayback
    aria-hidden="true" preload="none" data-src="${base}.mp4"></video>`;
  return `<div class="study-shot" ${reflection ? 'data-reflection' : 'data-take'}="${name}">
    ${reflection ? '' : video}
    <img src="${base}.webp" draggable="false" alt="${reflection ? '' : e(studyClips[slug][name])}">
  </div>`;
}

const studies = {
  interstellar: shot => `<div class="time-frame miller">
      ${shot('miller')}
      <p><b>1 <em>hour</em></b>On Miller’s planet</p>
    </div>
    <div class="time-frame earth">
      ${shot('earth')}
      <p><b>7 <em>years</em></b>On Earth</p>
      <div class="time-line" aria-hidden="true"><i></i></div>
    </div>`,
  arrival: shot => `<div class="language">
      ${shot('language')}
      <p class="question"><span>Where does</span> <span>a sentence</span> <em>begin?</em></p>
    </div>`,
  predestination: shot => `<div class="wager stranger">
      ${shot('stranger')}<p>The <em>stranger</em></p>
    </div>
    <div class="wager bartender">
      ${shot('bartender')}<p>The <em>bartender</em></p>
    </div>`,
  silo: shot => `<div class="descent">
      ${shot('shaft')}
      <p aria-hidden="true"><b>144</b>Levels below ground</p>
      <span class="sr-only">A descent through the silo’s 144 levels.</span>
    </div>`,
  dark: shot => `<div class="cycle">
      <div class="era">${shot('echo', true)}<p>1953</p></div>
      <div class="era">${shot('cycle')}<p>1986</p></div>
      <div class="era">${shot('echo')}<p>2019</p></div>
      <p class="interval">33 <em>years</em></p>
    </div>`,
};

function cell({ slug, title, year, frames }, i, extra = '') {
  const base = `../assets/cinema/${slug}-${i+1}`;
  const { video, alt } = frames[i] ?? {};
  let picture;
  if (extra === 'after') {
    picture = `<div class="study" role="group" aria-label="${e(title)} in motion">
      <div class="study-art">
        ${studies[slug]((...args) => studyShot(slug, ...args))}
      </div>
    </div>`;
  } else if (video && !extra) {
    picture = `<video muted loop playsinline disablepictureinpicture disableremoteplayback
      preload="none" data-src="${base}.mp4" aria-label="${e(alt)}"></video>
      <img src="${base}.webp" draggable="false" alt="">`;
  } else {
    picture = `<img src="${base}.webp" draggable="false" alt="${extra ? '' : e(alt)}">`;
  }
  return `<div class="film-cell${extra ? ' leader ' + extra : ''}"${extra === 'before' ? ' aria-hidden="true"' : ''}>
    <div class="exposure">${picture}</div>
    <span class="stock-edge" aria-hidden="true">SP &nbsp; ${year} <i></i> ${pad(i+1)} &nbsp; ▲</span>
    <span class="stock-edge" aria-hidden="true">${pad(i+1)}A &nbsp; ▷ <i></i> SAVEPOINT &nbsp; 35</span>
  </div>`;
}

export function filmReel(item, arrow) {
  const { slug, kind, year, format, title, frames } = item;
  if (!Object.hasOwn(studies, slug)) throw new Error('Missing visual study for ' + slug);
  return `<div class="reel-pin" data-study="${slug}">
    <div class="house-lights" aria-hidden="true">
      <img src="../assets/cinema/${slug}.webp" draggable="false" alt="">
    </div>
    <section class="screen-title">
      <div>
        <p class="edition">${kind} <i>·</i> ${year} <i>·</i> ${e(format)}</p>
        <h2 id="screen-title">${e(title)}</h2>
      </div>
      <div class="reel-launch">
        <button type="button" class="to-scenes"><span class="strip-anchor"></span>Scenes ${arrow}</button>
        <button type="button" class="to-credits">Credits ${arrow}</button>
      </div>
    </section>
    <div class="film-window" role="group" aria-label="Selected scenes">
      <div class="film-strip">
        ${cell(item, 2, 'before')}
        ${frames.map((_, i) => cell(item, i)).join('')}
        ${cell(item, frames.length, 'after')}
      </div>
      <div class="film-captions">
        ${frames.map(({label}, i) => `<p><span>${pad(i+1)} &nbsp; / &nbsp; ${pad(frames.length)}</span><em>${e(label)}</em></p>`).join('')}
      </div>
    </div>
  </div>
  <div class="reel-travel" aria-hidden="true"></div>`;
}
