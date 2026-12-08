// Sunset Strikers — shared constants for the whole game.
// One place for every number that shapes the pitch, the teams and the match,
// so tuning never means hunting through the physics or the renderer.
export const VIEW_W = 1280;
export const VIEW_H = 720;

// The pitch sits inside the stands; goals open on the left and right ends.
export const PITCH = { x: 96, y: 96, w: 1088, h: 528 };
export const GOAL_MOUTH = 150; // height of the goal opening, centred on the pitch
export const GOAL_DEPTH = 26;
export const BALL_R = 9;
export const PLAYER_R = 17;

// A match lasts two minutes of playing time.
export const MATCH_SECONDS = 120;
export const GOAL_CELEBRATION_MS = 2600;
export const KICKOFF_FREEZE_MS = 700;

// Physics, per second.
export const PLAYER_SPEED = 235;
export const PLAYER_SPRINT = 330;
export const PLAYER_ACCEL = 1500;
export const BALL_FRICTION = 0.55; // exponential damping, per second
export const BALL_MAX_SPEED = 980;
export const SHOOT_POWER = 760;
export const PASS_POWER = 470;
export const DRIBBLE_PUSH = 300;

// Stamina: sprinting drains it, standing still refills it fastest.
export const STAMINA_MAX = 100;
export const STAMINA_DRAIN = 34;
export const STAMINA_REGEN = 20;
export const STAMINA_SHOOT_MIN = 12; // a tired shot is a weak shot

// The two clubs. Ember Foxes (home, red) attack to the right;
// Azure Sharks (away, blue) attack to the left.
export const TEAMS = {
  home: {
    key: 'home',
    name: 'Ember Foxes',
    short: 'FOX',
    shirt: '#e8491d',
    shirtDark: '#b2320f',
    shorts: '#fff3e0',
    sock: '#e8491d',
    attackDir: 1,
  },
  away: {
    key: 'away',
    name: 'Azure Sharks',
    short: 'SHK',
    shirt: '#1e6fd9',
    shirtDark: '#144e9e',
    shorts: '#eaf3ff',
    sock: '#1e6fd9',
    attackDir: -1,
  },
};

// Formation slots, as fractions of the pitch from the team's own goal.
// [role, x, y] — x grows toward the goal the team attacks.
export const FORMATION = [
  ['GK', 0.04, 0.5],
  ['DF', 0.24, 0.26],
  ['DF', 0.24, 0.74],
  ['MF', 0.48, 0.5],
  ['FW', 0.68, 0.5],
];

export const PLAYER_NAMES = {
  home: ['Ash', 'Bram', 'Cleo', 'Dax', 'Ember'],
  away: ['Finn', 'Gale', 'Hugo', 'Iris', 'Jett'],
};
