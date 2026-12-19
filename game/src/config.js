// Static tuning tables: brand colours, plane paints, rival pilots, difficulty levels, flight
// physics and the three course definitions (layout parameters plus each course's sky palette).
// Nothing here touches the DOM, so the simulation and the headless test can import it directly.

export const GOLD = '#E8B84B';
export const GOLD_HI = '#FFD877';
export const GOLD_DEEP = '#9A6F1E';
export const CREAM = '#F5F0E6';
export const INK = '#0A0A0C';
export const UI_FONT = '"Trebuchet MS", "Segoe UI", "DejaVu Sans", Arial, sans-serif';
export const TITLE_FONT = 'Georgia, "Times New Roman", "DejaVu Serif", serif';

/** Plane liveries the hangar offers: fuselage, wing top, trim, stripe and the pilot's scarf. */
export const PAINTS = [
  { id: 'gilded', name: 'Gilded Night', body: '#16151A', wing: '#1E1C22', trim: '#E8B84B', stripe: '#FFD877', scarf: '#E8B84B' },
  { id: 'cream', name: 'Cream Classic', body: '#EDE4D0', wing: '#F5F0E6', trim: '#C8962E', stripe: '#16151A', scarf: '#B8323A' },
  { id: 'crimson', name: 'Crimson Ace', body: '#7E1F27', wing: '#9A2730', trim: '#E8B84B', stripe: '#F5F0E6', scarf: '#F5F0E6' },
  { id: 'teal', name: 'Polar Teal', body: '#0F4F55', wing: '#14636A', trim: '#F5F0E6', stripe: '#E8B84B', scarf: '#E8B84B' },
];

/** The three rival penguins: their name, livery and how quick each is relative to the field. */
export const RIVALS = [
  { name: 'Pip', paint: { body: '#8E2430', wing: '#A82E3A', trim: '#F5F0E6', stripe: '#F5F0E6', scarf: '#F5F0E6' }, color: '#E0535F', pace: 1.0 },
  { name: 'Marlowe', paint: { body: '#0E5C63', wing: '#137078', trim: '#E8B84B', stripe: '#E8B84B', scarf: '#F5F0E6' }, color: '#3FC2B8', pace: 0.97 },
  { name: 'Biscuit', paint: { body: '#4B2E73', wing: '#5D3A8C', trim: '#F5F0E6', stripe: '#E8B84B', scarf: '#E8B84B' }, color: '#A784E0', pace: 0.94 },
];

/** Difficulty: rival pace scale, damage scale and how much boost each ring refunds. */
export const DIFFICULTIES = [
  { id: 'breeze', name: 'Breeze', rival: 0.9, damage: 0.7, ringBoost: 24 },
  { id: 'gale', name: 'Gale', rival: 0.985, damage: 1.0, ringBoost: 20 },
  { id: 'tempest', name: 'Tempest', rival: 1.05, damage: 1.3, ringBoost: 16 },
];

/** Flight model, in world units (about a metre each) and seconds. */
export const PHYS = {
  cruise: 72,
  boost: 112,
  brake: 46,
  lateral: 48,
  climb: 52,
  maxRoll: 0.9,
  maxPitch: 0.55,
  minAlt: 5,
  maxAlt: 150,
  boostDrain: 24,
  camBack: 22,
  camUp: 6,
  wingspan: 14,
  hullMax: 100,
  missPenalty: 3,
  invuln: 0.9,
};

/** Course layouts and looks. Distances in world units; `par` in seconds for the time bonus. */
export const COURSES = [
  {
    id: 'bay',
    name: 'Golden Hour Bay',
    tag: 'Sunset sprint between the lighthouse isles',
    rings: 18, spacing: 235, ringRadius: 10.5, swing: 38, rise: 16, baseAlt: 34,
    clouds: 5, spires: 3, gusts: 2, gustStrength: 14, islandDensity: 1.25, par: 66,
    palette: {
      skyTop: '#0A0A0C', skyMid: '#1C2146', skyLow: '#3A5466', horizon: '#F0A85A',
      sun: '#FFD877', sunGlow: [255, 196, 96], sunR: 0.19, sunX: 0.2, sunY: 0.11,
      seaFar: '#2F6E70', seaNear: '#062A31', path: [255, 205, 110], pathStrength: 1,
      aurora: 0.35, stars: 0.35, cloud: '#F5E6CC', cloudShade: '#C99A72', cloudCount: 9,
      ridge: '#1F2A44', ridge2: '#33405E', fog: [235, 168, 104], rain: 0, lightning: 0,
      snow: '#F5F0E6', snowShade: '#C3CCD8', pine: '#123A35', spire: '#BFEFF2',
    },
  },
  {
    id: 'aurora',
    name: 'Aurora Night Run',
    tag: 'Thread the ice spires under the northern lights',
    rings: 21, spacing: 215, ringRadius: 9, swing: 52, rise: 24, baseAlt: 40,
    clouds: 3, spires: 16, gusts: 3, gustStrength: 18, islandDensity: 1.0, par: 74,
    palette: {
      skyTop: '#06060B', skyMid: '#0D1838', skyLow: '#0F3A48', horizon: '#2E8F84',
      sun: '#F6E2A0', sunGlow: [190, 230, 200], sunR: 0.12, sunX: -0.27, sunY: 0.3,
      seaFar: '#17505A', seaNear: '#03161C', path: [210, 235, 200], pathStrength: 0.75,
      aurora: 1.0, stars: 1.0, cloud: '#C8D8EA', cloudShade: '#6F86A8', cloudCount: 2,
      ridge: '#0B1E30', ridge2: '#173248', fog: [60, 140, 140], rain: 0, lightning: 0,
      snow: '#EAF4F8', snowShade: '#8FB3C8', pine: '#0C2E2E', spire: '#A8F0FF',
    },
  },
  {
    id: 'storm',
    name: 'Storm Crown',
    tag: 'Lightning, squalls and gusts strong enough to toss you',
    rings: 22, spacing: 225, ringRadius: 9.5, swing: 46, rise: 22, baseAlt: 42,
    clouds: 14, spires: 8, gusts: 6, gustStrength: 26, islandDensity: 0.8, par: 80,
    palette: {
      skyTop: '#0A0A0C', skyMid: '#1B1D2A', skyLow: '#3A4150', horizon: '#9C8A62',
      sun: '#E8B84B', sunGlow: [232, 184, 75], sunR: 0.15, sunX: 0.26, sunY: 0.16,
      seaFar: '#304A52', seaNear: '#081418', path: [232, 190, 110], pathStrength: 0.6,
      aurora: 0.2, stars: 0.1, cloud: '#6E6C7C', cloudShade: '#33313F', cloudCount: 12,
      ridge: '#151821', ridge2: '#262A36', fog: [120, 118, 120], rain: 1, lightning: 1,
      snow: '#DCE3E8', snowShade: '#8C9AA6', pine: '#14282A', spire: '#9FD6E0',
    },
  },
];

export const SAVE_KEY = 'gilded-penguins-aurora-rally-v1';
export const DEFAULT_SEED = 1219;
