// Ember Clash — tuning and fighter definitions.
// One clear job: every number the fight runs on lives here, so balance
// changes touch this file and nothing else.
export const VIEW = { width: 1280, height: 720 };
export const FLOOR_Y = 620; // top of the stone floor, in canvas pixels
export const ARENA = { left: 90, right: 1190 }; // how far a fighter may walk
export const GRAVITY = 0.9;
export const WALK_SPEED = 4.6;
export const JUMP_SPEED = -15.5;
export const ROUND_TIME = 60; // seconds on the round clock
export const ROUNDS_TO_WIN = 2;
export const MAX_HP = 100;
export const MAX_METER = 100;
export const SPECIAL_COST = 50;
export const HITSTOP_LIGHT = 4; // frozen frames on a jab
export const HITSTOP_HEAVY = 7; // frozen frames on a kick / sweep / special

// A move: startup frames before the hit lands, active frames it can hit,
// recovery frames before the fighter can act again, reach in pixels from
// the fighter's front edge, damage, pushback, and whether it knocks down.
export const MOVES = {
  jab: { startup: 4, active: 3, recovery: 9, reach: 34, damage: 5, push: 3, knockdown: false, meter: 8 },
  kick: { startup: 8, active: 4, recovery: 15, reach: 56, damage: 9, push: 6, knockdown: false, meter: 12 },
  sweep: { startup: 10, active: 4, recovery: 19, reach: 52, damage: 7, push: 4, knockdown: true, meter: 10 },
  special: { startup: 12, active: 2, recovery: 21, reach: 0, damage: 12, push: 8, knockdown: false, meter: 0, projectile: true },
};

// The two fighters. Same skeleton, different bodies, speeds and specials:
// Ember is the quick one, Tide the heavy one. Names, colours and silhouettes
// are original to this game.
export const FIGHTERS = [
  {
    id: 'ember',
    name: 'EMBER',
    fullName: 'Kestrel Ember',
    title: 'the Falcon of the Cinders',
    primary: '#ff5a2a',
    secondary: '#ffb347',
    dark: '#7a1e08',
    accent: '#ffe08a',
    speed: 5.1,
    jump: -16.2,
    jabDamage: 5,
    kickDamage: 9,
    specialName: 'Cinder Bolt',
    specialColor: '#ff7a2a',
    build: 'lean', // slim silhouette, tall crest
  },
  {
    id: 'tide',
    name: 'TIDE',
    fullName: 'Brine Tide',
    title: 'the Brawler of the Deep',
    primary: '#2ab8c9',
    secondary: '#7fe3ef',
    dark: '#073a44',
    accent: '#b8f4ff',
    speed: 4.1,
    jump: -14.6,
    jabDamage: 4,
    kickDamage: 11,
    specialName: 'Tide Surge',
    specialColor: '#37c8e8',
    build: 'bulky', // broad shoulders, shell pauldron
  },
];

// Intro / round-end timings, in frames at 60fps.
export const TIMING = {
  intro: 110, // "ROUND 1 — FIGHT!" before control is given
  roundEnd: 100, // banner time after a K.O. before the next round
  matchEnd: 260, // banner time before the rematch prompt
  koSlowmo: 55, // slow-motion frames on a K.O.
};
