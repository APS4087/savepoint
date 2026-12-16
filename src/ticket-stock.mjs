export function ticketPrint(base = './') {
  const ends = Array.from({length: 14}, () => 'v5a6 6 0 0 0 0 12v5').join('');
  const cut = 'M0 0H104a17 17 0 0 0 34 0h384a17 17 0 0 0 34 0H660'+ends+
    'H556a17 17 0 0 0-34 0H138a17 17 0 0 0-34 0H0'+ends.replaceAll('v','v-').replaceAll(' 0 12',' 0 -12')+'Z';
  const stars = [-2,-1,0,1,2].map((i) =>
    `<path transform="translate(${330+i*38} 208) scale(${i===0?1.16:.87})" d="M0-15 4.4-4.8 15-4 6.7 3.5 9 14 0 8.2-9 14-6.7 3.5-15-4-4.4-4.8Z"/>`).join('');
  const side = (x,angle) => `<g transform="translate(${x} 154) rotate(${angle})" text-anchor="middle">
    <text y="-8" font-size="25" letter-spacing="3" font-weight="800">Nº 0 2 6 4 1 8</text>
    <path d="M-117 1H117" fill="none" stroke="currentColor" stroke-width="2"/>
    <rect width="234" height="33" x="-117" y="7" fill="url(#code)"/>
  </g>`;
  return `<svg class="print-defs" aria-hidden="true" width="0" height="0">
    <defs>
      <pattern id="code" width="38" height="40" patternUnits="userSpaceOnUse">
        <path fill="#221b12" d="M0 0h5v40H0zM8 0h2v40H8zM12 0h3v40h-3zM18 0h1v40h-1zM21 0h6v40h-6zM31 0h2v40h-2zM35 0h1v40h-1z"/>
      </pattern>
      <pattern id="fibres" width="260" height="260" patternUnits="userSpaceOnUse">
        <image href="${base}assets/grain.png" width="260" height="260"/>
      </pattern>
      <linearGradient id="crease" x2="1" y2=".22">
        <stop stop-color="#452713" stop-opacity=".09"/>
        <stop offset=".4" stop-color="#fff" stop-opacity=".18"/>
        <stop offset=".83" stop-color="#241317" stop-opacity=".05"/>
        <stop offset="1" stop-color="#fff" stop-opacity=".12"/>
      </linearGradient>
      <path id="stock" d="${cut}"/>
      <g id="ticket-ink">
        <path d="M121 23V285M539 23V285" stroke="currentColor" stroke-width="2.6" stroke-dasharray="8 6"/>
        <path d="M141 41q19 0 19-19h340q0 19 19 19v226q-19 0-19 19H160q0-19-19-19Z" stroke-width="4.5" fill="none" stroke="currentColor"/>
        <rect x="152" y="32" width="356" height="244" rx="16" stroke="currentColor" stroke-width="1.6" fill="none"/>
        <g text-anchor="middle">
          <text x="332" y="79" font-size="24" font-weight="800" letter-spacing="3" textLength="304" lengthAdjust="spacingAndGlyphs">SAVEPOINT CINEMA</text>
          <path d="M174 93H486M174 208h46m220 0h46M174 233H486" stroke="currentColor" stroke-width="3"/>
          <text x="330" y="179" font-size="100" font-family="'Barlow Condensed',sans-serif" font-weight="700" textLength="319" lengthAdjust="spacingAndGlyphs">ADMIT ONE</text>
          ${stars}
          <text x="331" y="261" font-size="19" font-weight="800" letter-spacing="4">GENERAL ADMISSION</text>
        </g>
        ${side(65,-90)}${side(595,90)}
      </g>
    </defs>
  </svg>`;
}

export function ticketStack() {
  return `<span class="passes" aria-hidden="true">
    ${['mint','coral','gold'].map(color => `<span class="pass ${color}"><svg viewBox="0 0 660 308">
      <use href="#stock" fill="var(--stock)"/>
      <use href="#ticket-ink" fill="currentColor"/>
      <use href="#stock" fill="url(#crease)"/>
      <use href="#stock" fill="url(#fibres)" opacity=".85" style="mix-blend-mode:multiply"/>
    </svg></span>`).join('')}
  </span>`;
}
