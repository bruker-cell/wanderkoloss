// Hand-crafted inline SVG icons for Wanderkoloss (The Wandering Village parchment & brass aesthetic)
// Warm storybook fills with dark sepia ink outlines (#2b2016)

const S = (body, vb = '0 0 24 24') =>
  `<svg viewBox="${vb}" class="svg-icon" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

export const ICONS = {
  // === RESOURCES (matches RESOURCES keys in src/config.js) ===
  wood: S(`
    <path d="M4 15.5L15.5 5.5a3 3 0 0 1 4.2 4.2L8.2 19.7A3 3 0 0 1 4 15.5Z" fill="#a86e3b" stroke="#2b2016" stroke-width="1.6"/>
    <ellipse cx="6.2" cy="17.6" rx="2.7" ry="2.5" transform="rotate(-42 6.2 17.6)" fill="#e3bc84" stroke="#2b2016" stroke-width="1.5"/>
    <circle cx="6.2" cy="17.6" r="0.8" fill="#8f5a2d"/>
    <path d="M11 10.5l3.5-3M12.5 14l2.8-2.5" stroke="#6b411e" stroke-width="1.3"/>
  `),

  planks: S(`
    <rect x="3" y="5" width="18" height="5" rx="1.2" fill="#d9a86c" stroke="#2b2016" stroke-width="1.5"/>
    <rect x="4.5" y="10" width="16.5" height="5" rx="1.2" fill="#c68f52" stroke="#2b2016" stroke-width="1.5"/>
    <rect x="3" y="15" width="18" height="4.8" rx="1.2" fill="#e2b980" stroke="#2b2016" stroke-width="1.5"/>
    <path d="M7 7.5h6M10 12.5h5M8 17.4h7" stroke="#8b5b2c" stroke-width="1.2"/>
  `),

  stone: S(`
    <path d="M4.5 17.5L3.5 12l4.5-6 7.5-1 5 5.5-1.5 7.5-6.5 1.5-8-2Z" fill="#9ea6ad" stroke="#2b2016" stroke-width="1.6"/>
    <path d="M8 6l3 5.5-6.5 6M15.5 5l-4.5 6.5 8 6.5" stroke="#666e75" stroke-width="1.2"/>
    <path d="M8.5 7.2l5.2-.6 2.8 3.2" stroke="#cfd6dc" stroke-width="1.2"/>
  `),

  slabs: S(`
    <rect x="3" y="12.5" width="18" height="6.5" rx="1" fill="#a8b1b8" stroke="#2b2016" stroke-width="1.5"/>
    <rect x="4.5" y="6" width="15" height="6.5" rx="1" fill="#c6ced4" stroke="#2b2016" stroke-width="1.5"/>
    <path d="M12 6v6.5M8.5 12.5V19M15.5 12.5V19" stroke="#2b2016" stroke-width="1.3"/>
  `),

  berries: S(`
    <path d="M12 7c.5-2.5 2.5-3.8 5-3.5-1 2.2-2.8 3.5-5 3.5Z" fill="#6aa85c" stroke="#2b2016" stroke-width="1.4"/>
    <path d="M12 7c-.8-2.2-2.8-3.3-4.8-2.8.8 2 2.4 3 4.8 2.8Z" fill="#548c48" stroke="#2b2016" stroke-width="1.4"/>
    <circle cx="9" cy="12" r="3.6" fill="#c84357" stroke="#2b2016" stroke-width="1.5"/>
    <circle cx="15" cy="12.5" r="3.6" fill="#b3344a" stroke="#2b2016" stroke-width="1.5"/>
    <circle cx="11.8" cy="16.8" r="3.6" fill="#d95367" stroke="#2b2016" stroke-width="1.5"/>
    <circle cx="8" cy="10.8" r="0.9" fill="#f7b2bc"/>
    <circle cx="14.2" cy="11.3" r="0.9" fill="#f7b2bc"/>
    <circle cx="10.8" cy="15.6" r="0.9" fill="#f7b2bc"/>
  `),

  crops: S(`
    <path d="M12 9c0-3 2-5 4.5-5.5-.5 2.5-2 4.5-4.5 5.5Z" fill="#6ea858" stroke="#2b2016" stroke-width="1.4"/>
    <path d="M12 9c-.6-3-2.6-4.8-5-5 .6 2.4 2.2 4.2 5 5Z" fill="#578f44" stroke="#2b2016" stroke-width="1.4"/>
    <path d="M12 9V3.5" stroke="#4d7f3c" stroke-width="1.5"/>
    <path d="M7.5 11.5c0-2 2-3.2 4.5-3.2s4.5 1.2 4.5 3.2c0 3.8-2.6 8.2-4.5 9.5-1.9-1.3-4.5-5.7-4.5-9.5Z" fill="#e07c38" stroke="#2b2016" stroke-width="1.6"/>
    <path d="M9.5 12.2h3M10.5 15h2.5" stroke="#a64f1c" stroke-width="1.2"/>
  `),

  meals: S(`
    <path d="M9 6.5c0-1.2 1-1.6 1-2.8M12.5 6c0-1.2 1-1.6 1-2.8M15.5 6.8c0-1.1.9-1.5.9-2.5" stroke="#e8dcc4" stroke-width="1.4"/>
    <ellipse cx="12" cy="11" rx="8.2" ry="2.6" fill="#e8b84f" stroke="#2b2016" stroke-width="1.5"/>
    <path d="M3.8 11c0 5.2 3.5 8.5 8.2 8.5s8.2-3.3 8.2-8.5c-2.2 1.4-5.2 2-8.2 2s-6-.6-8.2-2Z" fill="#9c5d33" stroke="#2b2016" stroke-width="1.6"/>
    <path d="M8.5 19.5h7" stroke="#2b2016" stroke-width="1.8"/>
    <circle cx="9.8" cy="10.8" r="1" fill="#c94b3b"/>
    <circle cx="14" cy="11.2" r="1" fill="#6aa85c"/>
  `),

  water: S(`
    <path d="M12 3.2C12 3.2 5.8 10.6 5.8 14.8a6.2 6.2 0 1 0 12.4 0C18.2 10.6 12 3.2 12 3.2Z" fill="#57add0" stroke="#2b2016" stroke-width="1.6"/>
    <path d="M9.2 14.5a3 3 0 0 0 2.5 3.1" stroke="#c8f0ff" stroke-width="1.6"/>
    <circle cx="9.4" cy="11.6" r="0.9" fill="#d9f5ff"/>
  `),

  herbs: S(`
    <path d="M6 20C9 15 12 10 17.5 5" stroke="#3c6b34" stroke-width="1.7"/>
    <path d="M11 13.5c-3.5-.8-5.5-3-5.2-5.5 2.7.2 4.8 2 5.2 5.5Z" fill="#70b865" stroke="#2b2016" stroke-width="1.4"/>
    <path d="M13 10.5c3.4.4 5.8-1.4 6.2-4.2-2.8-.4-5.2 1-6.2 4.2Z" fill="#5da653" stroke="#2b2016" stroke-width="1.4"/>
    <path d="M9.5 16.5c3 .8 5.4-.3 6.5-2.6-2.5-.8-5-.2-6.5 2.6Z" fill="#7fc474" stroke="#2b2016" stroke-width="1.4"/>
  `),

  onbuFood: S(`
    <path d="M9.2 13v5.5c0 1.1 1.2 1.8 2.8 1.8s2.8-.7 2.8-1.8V13" fill="#e6d3b3" stroke="#2b2016" stroke-width="1.5"/>
    <path d="M3.5 13.5C3.5 7.8 7.3 4.2 12 4.2s8.5 3.6 8.5 9.3c-2.5 1-5.5 1.4-8.5 1.4s-6-.4-8.5-1.4Z" fill="#c97b42" stroke="#2b2016" stroke-width="1.6"/>
    <circle cx="8.5" cy="9.2" r="1.4" fill="#f5e7c9"/>
    <circle cx="14.5" cy="8.4" r="1.7" fill="#f5e7c9"/>
    <circle cx="16.2" cy="11.8" r="1" fill="#f5e7c9"/>
  `),

  medicine: S(`
    <rect x="9.5" y="3.2" width="5" height="2.6" rx="0.8" fill="#b8844c" stroke="#2b2016" stroke-width="1.4"/>
    <path d="M10 5.8v3l-4.5 6.4A3.6 3.6 0 0 0 8.5 20.5h7a3.6 3.6 0 0 0 3-5.3L14 8.8v-3Z" fill="#d8efe2" stroke="#2b2016" stroke-width="1.6"/>
    <path d="M6.8 14.5h10.4l.7 1.1a2.5 2.5 0 0 1-2.1 3.9H8.2a2.5 2.5 0 0 1-2.1-3.9l.7-1.1Z" fill="#5cc489"/>
    <path d="M12 15v3M10.5 16.5h3" stroke="#f6f0e2" stroke-width="1.5"/>
  `),

  bile: S(`
    <circle cx="10.5" cy="14" r="5.5" fill="#9c5cc9" stroke="#2b2016" stroke-width="1.6"/>
    <circle cx="16.5" cy="8.5" r="3.2" fill="#ba7ae6" stroke="#2b2016" stroke-width="1.5"/>
    <circle cx="17.8" cy="15.8" r="2.2" fill="#8244ad" stroke="#2b2016" stroke-width="1.4"/>
    <circle cx="8.8" cy="12.2" r="1.3" fill="#e4c2ff"/>
  `),

  knowledge: S(`
    <path d="M6.5 4.5h11a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2h-11a2 2 0 0 1-2-2v-11a2 2 0 0 1 2-2Z" fill="#eddab2" stroke="#2b2016" stroke-width="1.6"/>
    <path d="M4.5 6.5a2 2 0 0 1 2-2h11a2 2 0 0 1 2 2H4.5Z" fill="#d8bc86" stroke="#2b2016" stroke-width="1.4"/>
    <path d="M8 10h8M8 13.2h6.5M8 16.2h4" stroke="#6e5333" stroke-width="1.4"/>
    <circle cx="15.8" cy="16.2" r="2.1" fill="#c2463d" stroke="#2b2016" stroke-width="1.2"/>
  `),

  // === HUD BADGES & NAVIGATION ===
  villagers: S(`
    <circle cx="9" cy="8" r="3" fill="#ecc99a" stroke="#2b2016" stroke-width="1.5"/>
    <path d="M3.8 19c0-3.2 2.3-5.2 5.2-5.2s5.2 2 5.2 5.2H3.8Z" fill="#c98548" stroke="#2b2016" stroke-width="1.5"/>
    <circle cx="16" cy="9.2" r="2.5" fill="#e5be8a" stroke="#2b2016" stroke-width="1.5"/>
    <path d="M13.6 19h6.8c0-2.6-1.8-4.4-4.4-4.4-1 0-1.9.3-2.5.8" fill="#6b9662" stroke="#2b2016" stroke-width="1.5"/>
  `),

  happiness: S(`
    <circle cx="12" cy="12" r="8.5" fill="#e8b84f" stroke="#2b2016" stroke-width="1.6"/>
    <circle cx="9.2" cy="10.2" r="1.1" fill="#2b2016"/>
    <circle cx="14.8" cy="10.2" r="1.1" fill="#2b2016"/>
    <path d="M8.5 14.2c1 1.6 2.2 2.3 3.5 2.3s2.5-.7 3.5-2.3" stroke="#2b2016" stroke-width="1.6"/>
  `),

  happinessMid: S(`
    <circle cx="12" cy="12" r="8.5" fill="#d9a557" stroke="#2b2016" stroke-width="1.6"/>
    <circle cx="9.2" cy="10.2" r="1.1" fill="#2b2016"/>
    <circle cx="14.8" cy="10.2" r="1.1" fill="#2b2016"/>
    <path d="M9 15h6" stroke="#2b2016" stroke-width="1.6"/>
  `),

  happinessLow: S(`
    <circle cx="12" cy="12" r="8.5" fill="#cf6c5b" stroke="#2b2016" stroke-width="1.6"/>
    <circle cx="9.2" cy="10.2" r="1.1" fill="#2b2016"/>
    <circle cx="14.8" cy="10.2" r="1.1" fill="#2b2016"/>
    <path d="M8.8 16c1-1.3 2.1-1.9 3.2-1.9s2.2.6 3.2 1.9" stroke="#2b2016" stroke-width="1.6"/>
  `),

  day: S(`
    <circle cx="12" cy="12" r="4.5" fill="#e8b84f" stroke="#2b2016" stroke-width="1.5"/>
    <path d="M12 3.5v2.2M12 18.3v2.2M3.5 12h2.2M18.3 12h2.2M6 6l1.6 1.6M16.4 16.4L18 18M18 6l-1.6 1.6M7.6 16.4L6 18" stroke="#e8b84f" stroke-width="1.8"/>
  `),

  map: S(`
    <path d="M3.5 6.2L9 4.2l6 2 5.5-2v13.6L15 19.8l-6-2-5.5 2V6.2Z" fill="#ead5aa" stroke="#2b2016" stroke-width="1.6"/>
    <path d="M9 4.2v13.6M15 6.2v13.6" stroke="#9e7f4e" stroke-width="1.3"/>
    <path d="M6.2 13.5c2-1.5 4.2-.8 5.8-2.8 1.1-1.4 3.2-1.5 5.2-.7" stroke="#b84b3c" stroke-width="1.4" stroke-dasharray="2 2"/>
    <circle cx="17.2" cy="10" r="1.4" fill="#b84b3c"/>
  `),

  research: S(`
    <path d="M9 4h6M10.2 4v4.5L5.8 16.5A2.5 2.5 0 0 0 8 20h8a2.5 2.5 0 0 0 2.2-3.5l-4.4-8V4" fill="#dfeedc" stroke="#2b2016" stroke-width="1.6"/>
    <path d="M7.6 14h8.8l1.2 2.2A1.8 1.8 0 0 1 16 19H8a1.8 1.8 0 0 1-1.6-2.8L7.6 14Z" fill="#6cb5d4"/>
    <circle cx="11" cy="16.2" r="1" fill="#ffffff"/>
    <circle cx="13.8" cy="15.5" r="0.8" fill="#ffffff"/>
  `),

  // === GIANT VITALS & COMMANDS ===
  giant: S(`
    <path d="M4 17.5c.8-4.5 3.6-8 8.2-8 2.6 0 4.5 1 5.8 2.5 1.5-.3 2.7.5 2.7 1.8 0 1.4-1.2 2.2-2.8 2.2h-1.2v2.5h-2.5V16h-4.5v2.5H7.2V16.8L4 17.5Z" fill="#7c9c6b" stroke="#2b2016" stroke-width="1.5"/>
    <path d="M16.5 10.8c.5-2 1.8-3.3 3.3-3.5-.3 1.6-.9 2.9-2 3.8" fill="#d9bc82" stroke="#2b2016" stroke-width="1.4"/>
    <path d="M7.5 9.8c1-1.8 3.2-2.8 5.5-2.5 1.2.2 2.2.8 2.8 1.5" fill="#5d8c4d" stroke="#2b2016" stroke-width="1.3"/>
    <circle cx="18.2" cy="13.2" r="0.9" fill="#2b2016"/>
  `),

  hp: S(`
    <path d="M12 19.6S4.2 14.8 4.2 9.2A4.4 4.4 0 0 1 12 6.6a4.4 4.4 0 0 1 7.8 2.6c0 5.6-7.8 10.4-7.8 10.4Z" fill="#d95954" stroke="#2b2016" stroke-width="1.6"/>
    <path d="M7.5 8.8a2 2 0 0 1 2-1.8" stroke="#f7b7b4" stroke-width="1.4"/>
  `),

  hunger: S(`
    <path d="M9.5 13.5V18c0 1 1.1 1.6 2.5 1.6s2.5-.6 2.5-1.6v-4.5" fill="#e6d3b3" stroke="#2b2016" stroke-width="1.5"/>
    <path d="M4 13.8C4 8.4 7.6 4.8 12 4.8s8 3.6 8 9c-2.4.9-5.2 1.3-8 1.3s-5.6-.4-8-1.3Z" fill="#de9447" stroke="#2b2016" stroke-width="1.6"/>
    <circle cx="9" cy="9.5" r="1.3" fill="#f7ebd0"/>
    <circle cx="14.5" cy="9" r="1.5" fill="#f7ebd0"/>
  `),

  fatigue: S(`
    <path d="M16.8 14.8A6.8 6.8 0 0 1 9.2 5.4a7.5 7.5 0 1 0 9.6 9.4 6.7 6.7 0 0 1-2 0Z" fill="#7ab8de" stroke="#2b2016" stroke-width="1.6"/>
    <path d="M15.5 5.5h3l-3 3.2h3" stroke="#e8d28e" stroke-width="1.4"/>
  `),

  poison: S(`
    <circle cx="12" cy="12" r="5.5" fill="#a25ec9" stroke="#2b2016" stroke-width="1.6"/>
    <circle cx="12" cy="12" r="2" fill="#d9a8f5"/>
    <path d="M12 3.5v3M12 17.5v3M3.5 12h3M17.5 12h3M6 6l2.2 2.2M15.8 15.8L18 18M18 6l-2.2 2.2M8.2 15.8L6 18" stroke="#803fa8" stroke-width="1.6"/>
  `),

  trust: S(`
    <path d="M12 19.2S5 14.8 5 9.6A4.1 4.1 0 0 1 12 7.2a4.1 4.1 0 0 1 7 2.4c0 5.2-7 9.6-7 9.6Z" fill="#69ba6e" stroke="#2b2016" stroke-width="1.6"/>
    <path d="M9.5 12l1.8 1.8 3.5-3.8" stroke="#f6f0e2" stroke-width="1.7"/>
  `),

  // === ACTIONS & CONTROLS ===
  pet: S(`
    <path d="M12 19.2S4.8 14.6 4.8 9.4A4.2 4.2 0 0 1 12 6.8a4.2 4.2 0 0 1 7.2 2.6c0 5.2-7.2 9.8-7.2 9.8Z" fill="#6cc276" stroke="#2b2016" stroke-width="1.6"/>
    <path d="M8.5 9.2a1.8 1.8 0 0 1 1.8-1.6" stroke="#cbf5d0" stroke-width="1.4"/>
  `),

  feed: S(`
    <circle cx="12" cy="12" r="8" fill="#d99a4a" stroke="#2b2016" stroke-width="1.5"/>
    <circle cx="12" cy="12" r="4.6" fill="#efe2c6" stroke="#2b2016" stroke-width="1.4"/>
    <circle cx="12" cy="12" r="1.8" fill="#c94b3b"/>
  `),

  heal: S(`
    <rect x="4" y="4" width="16" height="16" rx="4" fill="#67b87e" stroke="#2b2016" stroke-width="1.6"/>
    <path d="M12 7.5v9M7.5 12h9" stroke="#f6f0e2" stroke-width="2.4"/>
  `),

  walk: S(`
    <path d="M5 17l4.5-6 3.5 2.5L18.5 7" stroke="#e8c374" stroke-width="2.1"/>
    <path d="M14.5 7h4v4" stroke="#e8c374" stroke-width="2.1"/>
  `),

  sleep: S(`
    <path d="M16.5 15.2A6.5 6.5 0 0 1 9.5 5.6a7.2 7.2 0 1 0 9.2 9.4 6.2 6.2 0 0 1-2.2.2Z" fill="#7ab8de" stroke="#2b2016" stroke-width="1.6"/>
  `),

  sprint: S(`
    <path d="M13.5 3.5L6.5 13h5.2l-1.2 7.5L17.5 11h-5.2l1.2-7.5Z" fill="#e8b84f" stroke="#2b2016" stroke-width="1.5"/>
  `),

  pause: S(`
    <rect x="6.5" y="5" width="4" height="14" rx="1" fill="currentColor"/>
    <rect x="13.5" y="5" width="4" height="14" rx="1" fill="currentColor"/>
  `),

  soundOn: S(`
    <path d="M5 9.5h3.5l4.5-4v13l-4.5-4H5v-5Z" fill="#e3be74" stroke="#2b2016" stroke-width="1.4"/>
    <path d="M16 9a4.5 4.5 0 0 1 0 6M18.5 6.8a7.5 7.5 0 0 1 0 10.4" stroke="currentColor" stroke-width="1.6"/>
  `),

  soundOff: S(`
    <path d="M5 9.5h3.5l4.5-4v13l-4.5-4H5v-5Z" fill="#9c8b75" stroke="#2b2016" stroke-width="1.4"/>
    <path d="M16 9.5l4 5M20 9.5l-4 5" stroke="#dc6b63" stroke-width="1.8"/>
  `),

  save: S(`
    <path d="M5 4.5h11.5L19.5 7.5V19a1 1 0 0 1-1 1H5.5a1 1 0 0 1-1-1V5.5a1 1 0 0 1 1-1Z" fill="#c99c4e" stroke="#2b2016" stroke-width="1.5"/>
    <rect x="7.5" y="4.5" width="7" height="5" fill="#efe2c6" stroke="#2b2016" stroke-width="1.3"/>
    <rect x="7.5" y="13" width="9" height="6.5" rx="0.8" fill="#efe2c6" stroke="#2b2016" stroke-width="1.3"/>
  `),

  repair: S(`
    <path d="M14.7 6.3a4 4 0 0 0-5.2 5.2L4.8 16.2a1.8 1.8 0 0 0 2.6 2.6l4.7-4.7a4 4 0 0 0 5.2-5.2l-2.3 2.3-2.6-2.6 2.3-2.3Z" fill="#c9c2b2" stroke="#2b2016" stroke-width="1.5"/>
  `),

  demolish: S(`
    <path d="M6 19l9.5-9.5" stroke="#8a5a32" stroke-width="2.4"/>
    <path d="M12.5 5.5l6 6-3 2.5-6-6 3-2.5Z" fill="#b8bec4" stroke="#2b2016" stroke-width="1.5"/>
  `),

  inspect: S(`
    <circle cx="11" cy="11" r="6" fill="#efe2c6" stroke="#2b2016" stroke-width="1.6"/>
    <path d="M15.6 15.6L20 20" stroke="#8a5a32" stroke-width="2.4"/>
    <circle cx="9.5" cy="9.5" r="1.5" fill="#ffffff"/>
  `),

  harvest: S(`
    <path d="M5.5 18.5L15 9" stroke="#8a5a32" stroke-width="2.4"/>
    <path d="M13 5.5c3.5.5 6 3 6.5 6.5l-4 1.5-4-4 1.5-4Z" fill="#bcc4cc" stroke="#2b2016" stroke-width="1.5"/>
  `),

  lock: S(`
    <path d="M8 11V8a4 4 0 0 1 8 0v3" stroke="#d9bc82" stroke-width="1.8"/>
    <rect x="5.5" y="11" width="13" height="9" rx="2" fill="#a8844c" stroke="#2b2016" stroke-width="1.5"/>
    <circle cx="12" cy="15.5" r="1.3" fill="#2b2016"/>
  `),

  check: S(`
    <circle cx="12" cy="12" r="8.5" fill="#63ab62" stroke="#2b2016" stroke-width="1.5"/>
    <path d="M8.2 12.2l2.6 2.6 5.2-5.4" stroke="#f6f0e2" stroke-width="2"/>
  `),

  // === BIOMES ===
  grassland: S(`
    <path d="M4 18c3-3 6-4 8-4s5 1 8 4H4Z" fill="#6ea858" stroke="#2b2016" stroke-width="1.5"/>
    <path d="M9 14V7M12 14V5.5M15 14V8" stroke="#8fd16c" stroke-width="1.7"/>
  `),

  mountains: S(`
    <path d="M3 19l6.5-11 4 6.5 2.5-3.5L21 19H3Z" fill="#899eb0" stroke="#2b2016" stroke-width="1.5"/>
    <path d="M9.5 8l2 3.4-2 .8-2-.8L9.5 8Z" fill="#eef4f7"/>
  `),

  desert: S(`
    <path d="M3 19c3.5-5 7.5-7 11-5 2.5 1.4 4.8 2.8 7 5H3Z" fill="#df9b55" stroke="#2b2016" stroke-width="1.5"/>
    <circle cx="17" cy="7.5" r="2.8" fill="#f0c75e" stroke="#2b2016" stroke-width="1.3"/>
  `),

  jungle: S(`
    <circle cx="12" cy="12" r="5" fill="#9a59c4" stroke="#2b2016" stroke-width="1.5"/>
    <circle cx="12" cy="12" r="1.8" fill="#dfb3ff"/>
    <path d="M5 17c2-2 4-2.5 7-2.5s5 .5 7 2.5" stroke="#5c9455" stroke-width="1.8"/>
  `),

  ruins: S(`
    <path d="M5 19h14M6.5 19V9h3v10M14.5 19v-7h3v7M5.5 9h10l-1-3h-8l-1 3Z" fill="#a8a096" stroke="#2b2016" stroke-width="1.5"/>
  `),
};

export function renderIcon(key, extraClass = '') {
  const svg = ICONS[key];
  if (!svg) return '';
  if (!extraClass) return svg;
  return svg.replace('class="svg-icon"', `class="svg-icon ${extraClass}"`);
}
