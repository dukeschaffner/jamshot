// Inline art keeps the prototype usable from file://, including offline.
const glyphs = {
  radio: 'M5 5a10 10 0 0 0 0 14M19 5a10 10 0 0 1 0 14M8 8a6 6 0 0 0 0 8m8-8a6 6 0 0 1 0 8M12 10a2 2 0 1 0 .01 0',
  share: 'M9 8l3-4 3 4m-3-4v12M6 11H4v10h16V11h-2',
  help: 'M12 2a10 10 0 1 0 .01 0M9 9a3 3 0 1 1 4.5 2.6Q12 12 12 14m0 3v.1',
  headphones: 'M3 16v-4a9 9 0 1 1 18 0v4M3 13h4v7H5q-2 0-2-2zm18 0h-4v7h2q2 0 2-2z',
  check: 'M4 12l5 5L20 6', plus: 'M5 12h14M12 5v14', x: 'M6 6l12 12M6 18L18 6',
  search: 'M10 3a7 7 0 1 0 .01 0M15 15l6 6', next: 'M9 5l7 7-7 7', up: 'M5 15l7-7 7 7',
  play: 'M6 4Q6 2 8 3L21 11Q23 12 21 13L8 21Q6 22 6 20Z',
  pause: 'M5 4h5v16H5zM14 4h5v16h-5z', stop: 'M5 5h14v14H5z',
  loop: 'M4 11V9q0-3 3-3h13l-3-3m3 3-3 3m3 4v2q0 3-3 3H4l3 3m-3-3 3-3',
  volume: 'M3 9h4l5-5v16l-5-5H3zm13 0q3 3 0 6m3-9q6 6 0 12',
  silent: 'M3 9h4l5-5v16l-5-5H3zm13 1 5 5m-5 0 5-5',
  mix: 'M5 3v10m0 4v4M12 3v4m0 4v10M19 3v11m0 4v3M2 13h6m1-6h6m1 7h6',
  mic: 'M9 5a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0zm-4 6a7 7 0 0 0 14 0m-7 0v4m-3 0h6',
  swap: 'M3 8h18l-4-4m4 12H3l4 4', undo: 'M4 10a9 9 0 1 1 1 8M4 4v6h6',
  layers: 'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
  more: 'M5 11a1 1 0 1 0 .01 0M12 11a1 1 0 1 0 .01 0M19 11a1 1 0 1 0 .01 0',
  branch: 'M6 9v8m0-8a3 3 0 1 0-.01 0M6 17a3 3 0 1 0 .01 0M18 9a3 3 0 1 0-.01 0M6 16q12 0 12-7',
  beat: 'M2 12h5l3-9 4 18 3-9h5', note: 'M9 17V5l11-2v12M9 17a3 3 0 1 1-.01 0M20 15a3 3 0 1 1-.01 0',
  clock: 'M12 2a10 10 0 1 0 .01 0M12 6v6l4 2',
  heart: 'M12 21 4 13C-3 5 7 0 12 7 17 0 27 5 20 13Z',
  activity: 'M4 19V9m5 10V4m5 15v-7m5 7V6',
};
function icon(name, size = 18) {
  const solid = ['play', 'pause', 'stop', 'more'].includes(name);
  return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="${solid ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="${solid ? 0.4 : 1.9}" stroke-linecap="round" stroke-linejoin="round"><path d="${glyphs[name]}"/></svg>`;
}

const names = {
  kai: 'Kai Rivers', june: 'June Park', mal: 'Malik West', noa: 'Noa Silva',
  sam: 'Sam Lee', ari: 'Ari Jones', liv: 'Liv Chen', eli: 'Eli Cruz', me: 'Duke',
};
function face(id, size = 38) {
  const colors = {
    kai: ['#f9bb8e','#b9704c','#2c2129','#2e5561'],
    june: ['#e6c3ed','#f2bc9f','#31273b','#974874'],
    mal: ['#a8dcca','#97593e','#231e26','#f6b453'],
    noa: ['#acd6f4','#e7a374','#643123','#314381'],
    sam: ['#f9d98f','#f1be9b','#3e3434','#767057'],
    ari: ['#f6bcbc','#975239','#3b2323','#fff1d9'],
    liv: ['#f6ccac','#f1bb94','#282432','#387d78'],
    eli: ['#bdd3f1','#c98858','#46312a','#8a4837'],
    me: ['#a9e1cf','#efb692','#594035','#254b3f'],
  };
  const [bg, skin, hair, shirt] = colors[id];
  const long = ['june', 'ari', 'liv'].includes(id);
  return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 48 48" style="border-radius:50%;background:${bg}">
    <rect x="${long ? 9 : 11}" y="5" height="${long ? 37 : 22}" width="${long ? 30 : 26}" rx="13" fill="${hair}"/>
    <path fill="${shirt}" d="M3 50Q6 35 24 35T45 50"/>
    <path fill="${skin}" d="M20 30h8v8q-4 5-8 0Z"/>
    <ellipse cx="24" cy="22" rx="11" ry="13" fill="${skin}"/>
    <path fill="${hair}" d="${long ? 'M11 23Q7 5 25 6Q39 6 36 24L24 12Q20 19 11 23' : 'M12 22Q7 5 25 5T36 22L32 15Q15 12 12 22'}"/>
    ${id === 'kai' || id === 'sam' ? '<path fill="#244855" d="M9 16Q11 2 25 3T38 16M10 12h31q5 5-6 5H10"/>' : ''}
    ${id === 'ari' || id === 'mal' ? `<path fill="${hair}" d="M11 19Q2 11 13 8Q15 0 23 5Q34 0 35 9Q43 11 36 19Q32 16 29 17Q26 14 21 17Q18 14 11 19"/>` : ''}
    ${id === 'kai' || id === 'eli' || id === 'me' ? `<path fill="${hair}" d="M13 23Q18 31 24 29Q31 31 35 23Q34 36 24 36T13 23"/>` : ''}
    <path stroke="#251d24" stroke-width="2" stroke-linecap="round" d="M20 22v1m9-1v1"/>
    <path stroke="#713f32" stroke-width="1.2" fill="none" d="M22 28q3 2 5-1"/>
    ${id === 'mal' || id === 'noa' ? '<path fill="#242130" d="M13 20h22l-2 6h-6l-3-4-2 4h-7Z"/>' : ''}
  </svg>`;
}
