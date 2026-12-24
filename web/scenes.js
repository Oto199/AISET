// The drawn places in the guided building: library, administration, lobby and stud room. Decoration only, nothing here can be booked.
// Each scene is one SVG standing on the floor (its bottom edge). Things that move use the classes at the end of the guided styles.
const R = (x, y, w, h, fill, r = 0, extra = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" ${extra}/>`;
const at = (x, y, inner, flip) => `<g transform="translate(${x} ${y})${flip ? ' scale(-1 1)' : ''}">${inner}</g>`;
// small: the phone version, cropped or drawn closer together so that everything in it is bigger.
const svg = (w, h, inner, x = 0) => `<svg viewBox="${x} 0 ${w} ${h}" preserveAspectRatio="xMidYMax meet" aria-hidden="true">${inner}</svg>`;
const word = (x, y, size, fill, txt, extra = '') => `<text x="${x}" y="${y}" font-size="${size}" font-weight="800" fill="${fill}" text-anchor="middle" ${extra}>${txt}</text>`;

const head = (y, skin, hair, long, joy) => `<g class="nod">${long ? `<path d="M-6.8 ${y} q-1.6 9 -.6 13 h6 v-13z" fill="${hair}"/>` : ''}<circle cy="${y}" r="6" fill="${skin}"/><path d="M-6.6 ${y + 1} a6.6 6.8 0 0 1 12.6 -3.4 q-4 1.4 -8 .2 q-2 1 -2.2 4z" fill="${hair}"/>${joy ? `<circle cx="3" cy="${y - .3}" r=".8" fill="#2b2a27"/><path d="M1 ${y + 1.8} h4 q-.6 2.6 -2.4 2.4 q-1.4 -.4 -1.6 -2.4z" fill="#fff" stroke="#8a3a32" stroke-width=".5"/>` : ''}</g>`;
// Three playing cards held in a hand.
const cards = [-28, 0, 28].map((r, i) => `<g transform="rotate(${r})">${R(-2.5, -9, 5, 8, '#fff', .8, 'stroke="#b9b4a8" stroke-width=".4"')}<circle cy="-5.5" r="1.1" fill="${i === 1 ? '#2b2a27' : '#da291c'}"/></g>`).join('');
// Sitting, facing right; (0,0) is the seat, feet 18 below. joy: smiling; hand: 'cards' holds cards, 'up' cheers.
const sitter = ({ skin = '#e8b48f', hair = '#3b2a20', top = '#4d6f8f', leg = '#39404d', long, joy, hand } = {}) =>
  `${R(0, -6, 15, 6.5, leg, 3)}${R(10, -5, 5.6, 21, leg, 2.6)}${R(10, 14.5, 9, 3.5, '#2b2a27', 1.7)}<path d="M-6 0 q-1.6 -20 5.4 -20 q7 0 6.8 20z" fill="${top}"/>${head(-26.5, skin, hair, long, joy)}
  ${hand === 'up' ? `<g class="cheer"><path d="M.5 -15 L9 -20 L11 -30" fill="none" stroke="${top}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="11.3" cy="-32" r="2.3" fill="${skin}"/></g>` : `<g class="type">${hand === 'cards' ? at(14.5, -10, cards) : ''}<path d="M.5 -15 L6 -8.6 L12.5 -9.6" fill="none" stroke="${top}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="14" cy="-9.8" r="2.2" fill="${skin}"/></g>`}`;
// Standing, feet at (0,0).
const stander = ({ skin = '#e8b48f', hair = '#3b2a20', top = '#4d6f8f', leg = '#39404d', long, bag, joy } = {}) =>
  `${bag ? R(-10.5, -41, 7, 16, bag, 3) : ''}${R(-5, -23, 4.6, 22, leg, 2)}${R(.6, -23, 4.6, 22, leg, 2)}${R(-5.4, -3, 7, 3, '#2b2a27', 1.5)}${R(.4, -3, 7, 3, '#2b2a27', 1.5)}<path d="M-6.4 -21 q-1.4 -22 6.4 -22 q7.8 0 6.4 22z" fill="${top}"/>${head(-49.5, skin, hair, long, joy)}
  <path d="M1 -37 L2 -24" stroke="#0002" stroke-width="4.4" stroke-linecap="round"/>`;
const laptop = `<path d="M0 0 h13 l4 -10" fill="none" stroke="#8f959b" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`;
const cup = `${R(0, -5, 5, 5, '#fff', 1)}<path d="M5 -4 q3 .8 0 3" fill="none" stroke="#fff"/><path class="steam" d="M2.5 -7 q-2 -2 0 -4 t0 -4" fill="none" stroke="#fffc" stroke-width="1.1" stroke-linecap="round"/>`;
const chair = `${R(-7, -20, 2.8, 21, '#262626', 1.4)}${R(-7, 0, 15, 2.8, '#262626', 1.4)}${R(-6, 1, 1.8, 17, '#262626', .9)}${R(5.6, 1, 1.8, 17, '#262626', .9)}`;
const plant = `<g class="sway"><path d="M0 -14 Q-3 -26 -13 -30 Q-13 -18 0 -14z" fill="#5f8a4b"/><path d="M0 -14 Q3 -30 13 -33 Q14 -19 0 -14z" fill="#6f9d58"/><path d="M0 -13 Q-5 -32 1 -42 Q7 -30 0 -13z" fill="#7fae66"/></g><path d="M-7.5 -15 h15 l-2 15 h-11z" fill="#b5674a"/>${R(-8.5, -17, 17, 4, '#c67a5b', 1.5)}`;

// Books come from a fixed little number generator, so the shelves look random but never change between visits.
function bookcase(x, seed, w = 66, h = 84) {
  let n = seed; const rnd = () => (n = (n * 9301 + 49297) % 233280) / 233280;
  const ink = ['#b4483c', '#d3a94a', '#3f6d8c', '#6d8f56', '#e6dcc6', '#7b4f72', '#2f4858', '#c97b4a'];
  let o = R(0, 0, w, h, '#6f4f35', 3) + R(3, 3, w - 6, h - 6, '#4f3725', 1);
  for (let row = 0; row < 4; row++) {
    const floor = 3 + (row + 1) * ((h - 6) / 4), tall = (h - 6) / 4 - 4;
    let bx = 4.5;
    while (bx < w - 9) {
      if (rnd() < .06) { bx += 4; continue; }
      const bw = 2.6 + rnd() * 2.8, bh = tall * (.72 + rnd() * .28), c = ink[Math.floor(rnd() * ink.length)];
      o += R(bx.toFixed(1), (floor - 2 - bh).toFixed(1), bw.toFixed(1), bh.toFixed(1), c, .5);
      if (bw > 3.8) o += R((bx + .8).toFixed(1), (floor - bh * .75).toFixed(1), (bw - 1.6).toFixed(1), 1.2, '#fff9');
      bx += bw + .35;
    }
    o += R(2, floor - 2, w - 4, 2.4, '#8d684a');
  }
  return at(x, 110 - h, o);
}

export function libraryScene(small) {
  const reader = (x, look, flip) => at(x, 92, chair + sitter(look), flip);
  const book = (x) => at(x, 76, '<path d="M-7 -1 Q0 -5 0 -1 Q0 -5 7 -1 L7 0 H-7z" fill="#fffdf6" stroke="#cbbf9f" stroke-width=".6"/>');
  return svg(small ? 328 : 400, 110, bookcase(4, 11) + bookcase(74, 57) + bookcase(144, 203)
    + `<g stroke="#a77b50" stroke-width="2.6" stroke-linecap="round"><path d="M126 109 L146 30 M138 109 L156 33"/><path d="M129 97 h12 M133 82 h12 M137 67 h11 M140.5 52 h11" stroke-width="2"/></g>`
    + R(259, 8, 76, 27, '#da291c', 4) + word(297, 28.5, 20, '#fff', 'ISET', 'letter-spacing="2"')
    // two facing two
    + reader(226, { top: '#3f6d8c', hair: '#211a16', skin: '#d9a07b' }) + reader(248, { top: '#a8483d', hair: '#5b3a22', long: true })
    + reader(368, { top: '#c98a3c', hair: '#8a5a2c', long: true }, true) + reader(346, { top: '#51705a', hair: '#211a16' }, true)
    + R(253, 76, 88, 4, '#9a6a43', 1.5) + R(262, 80, 3.5, 30, '#7d5333') + R(329, 80, 3.5, 30, '#7d5333') + book(268) + book(326)
    + at(290, 76, R(0, -3, 14, 3, '#3f6d8c', .5) + R(1, -6, 12, 3, '#b4483c', .5) + R(0, -8.5, 13, 2.5, '#d3a94a', .5)) + at(388, 110, plant), small ? 72 : 0);
}

// One glass office with one glass door, and two armchairs to wait in.
export function adminScene(label, small) {
  const place = (x, look, busy) => at(x, 0,
    at(76, 0, R(0, 50, 26, 60, '#a9835d', 1) + [53, 67, 81, 95].map((y, i) => R(2, y, 22, 12, '#7d5d40') + R(3, y + 2, 3.5, 10, '#b4483c') + R(7.5, y + 3, 3.5, 9, '#3f6d8c') + R(12 + i, y + 1, 4.5, 11, '#e6dcc6')).join(''))
    + at(20, 92, chair + sitter(look)) + (busy ? at(56, 76, cup) : '') + R(34, 62, 19, 12, '#33383d', 1.5, 'class="screen"') + R(42, 74, 2.5, 3, '#33383d')
    + R(28, 76, 42, 4, '#9a6a43', 1.5) + R(31, 80, 3, 30, '#7d5333') + R(64, 80, 3, 30, '#7d5333'));
  const armchair = (x) => at(x, 0, R(6, 62, 36, 32, '#b4483c', 8) + R(0, 74, 11, 32, '#9c3a30', 5.5) + R(37, 74, 11, 32, '#9c3a30', 5.5) + R(10, 84, 28, 13, '#cc5a4d', 4) + R(8, 95, 32, 11, '#a8413a', 3) + R(9, 105, 4, 5, '#2b2a27') + R(35, 105, 4, 5, '#2b2a27'));
  const pane = (x) => `<path d="M${x + 40} 32 L${x + 14} 110 M${x + 48} 32 L${x + 22} 110" stroke="#fff6" stroke-width="3"/>`;
  return svg(small ? 461 : 546, 110, R(8, 29, 344, 81, '#fff', 3) + R(11, 32, 338, 78, '#cfe0e6', 1)
    + place(18, { top: '#6b5a86', long: true, hair: '#2a1c16' }, true) + place(152, { top: '#3f6d8c', hair: '#77736c' })
    + [20, 90, 160, 230].map(pane).join('') + [76, 145, 214].map((x) => R(x, 32, 2.4, 78, '#fff')).join('')
    + R(284, 32, 4, 78, '#fff') + R(288, 36, 61, 74, '#b9d3dc', 1) + '<path d="M334 36 L310 110" stroke="#fff8" stroke-width="5"/>' + R(294, 66, 2.6, 20, '#6d7b81', 1.3) + R(304, 50, 32, 9, '#fffd', 1)  + R(309, 54, 22, 1.6, '#8d8a80')
    + R(80, 5, 200, 21, '#2b2a27', 4) + word(180, 20, 13, '#fff', label, 'letter-spacing="2"')
    // the waiting corner: two small armchairs with a magazine table between them
    + armchair(366) + (small ? '' : armchair(470))
    + R(421, 91, 42, 3.5, '#9a6a43', 1.5) + R(425, 94, 3, 16, '#7d5333') + R(456, 94, 3, 16, '#7d5333')
    + R(425, 88.5, 18, 2.5, '#3f6d8c', .5) + R(427, 86, 17, 2.5, '#fff', .5) + R(425, 83.5, 18, 2.5, '#d3a94a', .5) + '<path d="M446 91 l3 -8 h10 l-3 8z" fill="#da291c"/><path d="M450.5 85.5 h6 M449.8 87.5 h4" stroke="#fff" stroke-width="1"/>' + at(532, 110, plant), small ? 5 : 0);
}

export function lobbyScene({ security }, small) {
  const desk = at(58, 110, `${stander({ top: '#27364a', leg: '#1d2836', hair: '#2a1c16' })}<path d="M-7.5 -52 q7.5 -7 15 -1 l3.5 1.500 h-18.5z" fill="#1d2836"/>${R(1.5, -36, 3.5, 4, '#e4c069', 1)}`)
    + R(74, 60, 21, 14, '#2f3438', 1.5) + R(76, 62, 17, 10, '#7fb0c0', .5, 'class="screen"') + R(83, 74, 3, 3, '#2f3438')
    + R(6, 76, 98, 5, '#7b5638', 2) + R(10, 81, 90, 29, '#a9835d', 1) + [18, 82].map((x) => R(x, 81, 1.2, 29, '#8b6a4c')).join('') + R(20, 87, 62, 14, '#27364a', 3) + word(51.3, 97.2, 8.5, '#fff', security, 'letter-spacing=".8"') + at(14, 76, cup);
  // Roy Southworth Hall behind its glass wall: a long meeting table with chairs all round
  const back = (x) => R(x, 67, 21, 24, '#33383d', 5) + R(x + 3, 70, 15, 9, '#4a5057', 3);
  const end = (x, flip) => at(x, 92, R(-9, -26, 5, 27, '#33383d', 2.5) + R(-8, -3, 21, 5, '#33383d', 2.5) + R(1, 2, 3, 13, '#5b6168') + R(-6, 15, 17, 3, '#33383d', 1.5), flip);
  const roy = R(128, 10, 262, 100, '#f4f6f5', 3) + R(131, 13, 256, 97, '#bdd5dd') + R(131, 96, 256, 14, '#a9c3cb')
    + R(224, 42, 70, 22, '#2f3438', 1.5) + R(226, 44, 66, 18, '#f7fbfc', .5, 'class="screen"') + '<path d="M233 58 l12 -7 l11 4 l24 -8" fill="none" stroke="#da291c" stroke-width="1.8"/>'
    + [177, 207, 237, 267, 297, 327].map(back).join('') + end(154) + end(364, true)
    + R(164, 82, 190, 5.5, '#9a6a43', 2.5) + R(168, 87, 182, 2, '#7d5333') + R(192, 88, 8, 20, '#7d5333', 1) + R(318, 88, 8, 20, '#7d5333', 1) + R(184, 107, 24, 3, '#6b4529', 1.5) + R(310, 107, 24, 3, '#6b4529', 1.5)
    + [200, 246, 292].map((x) => R(x, 80.4, 15, 1.6, '#fff', .4)).join('') + at(228, 82, cup) + at(276, 82, cup)
    + '<path d="M180 13 L152 110 M190 13 L162 110 M300 13 L272 110 M374 13 L346 110 M382 13 L354 110" stroke="#fff6" stroke-width="4"/>'
    + R(131, 20, 256, 19, '#fffd') + word(259, 34, 13.5, '#2b2a27', 'ROY SOUTHWORTH HALL', 'letter-spacing="1.600"')
    + [182, 233, 284, 335].map((x) => R(x - 1.2, 39, 2.4, 71, '#f4f6f5')).join('');
  // the New Year tree
  const bulbs = [[-6, -66], [5, -60], [-12, -48], [2, -45], [12, -42], [-18, -28], [-5, -30], [8, -25], [19, -22]];
  const tree = at(424, 110, R(-3, -14, 6, 12, '#7d5333') + '<path d="M0 -86 L15 -58 H9 L21 -37 H13 L27 -13 H-27 L-13 -37 H-21 L-9 -58 H-15z" fill="#3f7d4c"/><path d="M0 -86 L15 -58 H9 L21 -37 H13 L27 -13 H4z" fill="#356c41"/><path d="M-9 -58 Q2 -50 10 -56 M-14 -37 Q2 -28 15 -34 M-20 -20 Q3 -10 24 -17" fill="none" stroke="#e4c069" stroke-width="1.500"/>'
    + bulbs.map(([x, y], i) => `<circle class="bulb" style="--d:${i % 3}" cx="${x}" cy="${y}" r="2.500" fill="${['#da291c', '#ffd35c', '#7fc4e8'][i % 3]}"/>`).join('')
    + '<path d="M0 -96 l2.600 5.600 l6 .7 l-4.500 4.100 l1.200 6 l-5.300 -3 l-5.300 3 l1.200 -6 l-4.500 -4.100 l6 -.7z" fill="#ffd35c"/>'
    + R(-25, -11, 14, 11, '#da291c', 1) + R(-19.300, -11, 2.600, 11, '#ffd35c') + R(12, -9, 16, 9, '#3f6d8c', 1) + R(18.700, -9, 2.600, 9, '#fff'));
  const people = at(474, 110, stander({ top: '#51705a', skin: '#d9a07b', hair: '#211a16', bag: '#da291c', joy: true })) + at(504, 110, stander({ top: '#e0ddd2', leg: '#4d6f8f', hair: '#8a5a2c', long: true, joy: true }), true) + (small ? '' : at(530, 110, plant));
  return small ? svg(486, 110, at(16, 0, desk) + roy + at(-4, 0, tree) + at(-10, 0, people), 20) : svg(546, 110, desk + roy + tree + people);
}

// Friends playing cards.
export function studScene(small) {
  const sofa = R(14, 56, 88, 32, '#5d5955', 8) + R(6, 68, 13, 38, '#524e4a', 6) + R(97, 68, 13, 38, '#524e4a', 6) + R(16, 80, 42, 14, '#77716b', 4) + R(59, 80, 41, 14, '#77716b', 4) + R(14, 92, 88, 13, '#686360', 3) + R(18, 104, 4, 6, '#2b2a27') + R(94, 104, 4, 6, '#2b2a27');
  const dealt = (x, r, c) => `<g transform="translate(${x} 76) rotate(${r})">${R(0, -1.6, 7, 1.6, '#fff', .4, `stroke="${c}" stroke-width=".5"`)}</g>`;
  return svg(small ? 90 : 270, 110, R(2, 107, 160, 3, '#c98f86', 1.5) + sofa
    + '<path d="M22 66 l12 -3 l3 13 l-12 3z" fill="#da291c"/>'
    // on the sofa, laughing over their own hand
    + at(42, 84, sitter({ top: '#4d6f8f', hair: '#2a1c16', joy: true, hand: 'cards' })) + at(88, 84, sitter({ top: '#d3a94a', leg: '#5a4a6b', hair: '#6b4226', long: true, joy: true, hand: 'cards' }), true)
    // on the bean bag, in the table's game
    + '<path d="M120 110 q-7 -5 -3 -17 q4 -15 17 -14 q12 1 16 14 q4 13 -3 17z" fill="#c9343c"/><path d="M125 86 q6 -6 13 -4" fill="none" stroke="#e36a6f" stroke-width="2" stroke-linecap="round"/>'
    + at(135, 92, sitter({ top: '#51705a', skin: '#d9a07b', hair: '#211a16', joy: true, hand: 'cards' }))
    // round table: one cheers, one watches from behind, one holds cards
    + at(214, 110, stander({ top: '#e0ddd2', leg: '#4d6f8f', hair: '#211a16', skin: '#c98d68', joy: true })) + at(184, 92, chair + sitter({ top: '#a8483d', hair: '#3b2a20', long: true, joy: true, hand: 'up' })) + at(248, 92, chair + sitter({ top: '#3a4a60', hair: '#8a5a2c', joy: true, hand: 'cards' }), true)
    + R(192, 77, 48, 4, '#8a7a6a', 2) + R(214.5, 80, 3, 27, '#3a3a3a') + R(206, 107, 20, 3, '#3a3a3a', 1.5) + dealt(200, 0, '#da291c') + dealt(209, -8, '#2b2a27') + dealt(214, 0, '#da291c') + R(221, 73, 6, 4, '#da291c', .5) + (small ? '' : at(262, 110, plant)), small ? 173 : 0);
}
