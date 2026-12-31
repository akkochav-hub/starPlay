// Tower logic - pure game state and rules, no DOM, colors or timers.
// The display file (tower.js) calls these functions and draws the result.

// ---------- sizes, in the game's own units (the display draws them as pixels) ----------
const BOARD_WIDTH = 360;
const START_WIDTH = 180;         // width of the base and of the first block
const PERFECT_GAP = 5;           // a drop this close to the block below counts as perfect

// ---------- rules ----------
const PERFECT_FACTOR = 2;        // a perfect floor is worth this many times more
const STREAK_TO_GROW = 5;        // every 5 perfect drops in a row the block grows
const GROW_BY = 20;
const SPEED_UP_PER_FLOOR = 0.02; // 2% faster on every floor
const MAX_SPEED_FACTOR = 2;

// The levels differ only by speed (units per second), and by the points for a floor
const LEVELS = {
  easy:   { name: "קל",     speed: 140, points: 1 },
  medium: { name: "בינוני", speed: 200, points: 2 },
  hard:   { name: "קשה",    speed: 270, points: 3 }
};

// Create a fresh game: a base in the middle, and the first block on its way
function createTower(levelKey) {
  let game = {
    levelKey: LEVELS[levelKey] ? levelKey : "easy",
    status: "playing",           // "playing" / "over"
    blocks: [{ x: (BOARD_WIDTH - START_WIDTH) / 2, width: START_WIDTH }],   // blocks[0] = the base
    moving: null,                // { x, width, direction }: 1 = right, -1 = left
    score: 0,
    streak: 0                    // perfect drops in a row
  };
  addMovingBlock(game);
  return game;
}

// Floors built by the player (the base does not count)
function getFloors(game) {
  return game.blocks.length - 1;
}

function getSpeed(game) {
  let factor = Math.min(1 + getFloors(game) * SPEED_UP_PER_FLOOR, MAX_SPEED_FACTOR);
  return LEVELS[game.levelKey].speed * factor;
}

// The next block is as wide as the top of the tower, and starts from the other side each time
function addMovingBlock(game) {
  let width = game.blocks[game.blocks.length - 1].width;
  let fromLeft = getFloors(game) % 2 === 0;
  game.moving = {
    x: fromLeft ? 0 : BOARD_WIDTH - width,
    width: width,
    direction: fromLeft ? 1 : -1
  };
}

// Move the block for the time that passed, and turn around at the edges
function moveBlock(game, ms) {
  if (game.status !== "playing") {
    return;
  }
  let block = game.moving;
  let maxX = BOARD_WIDTH - block.width;
  block.x += block.direction * getSpeed(game) * ms / 1000;

  if (block.x >= maxX) {
    block.x = Math.max(maxX - (block.x - maxX), 0);
    block.direction = -1;
  } else if (block.x <= 0) {
    block.x = Math.min(-block.x, maxX);
    block.direction = 1;
  }
}

// Drop the moving block on the tower. Returns what happened, for the display:
//   { type: "perfect", grew }  - nothing was cut
//   { type: "cut", piece }     - piece = { x, width } of the part that fell
//   { type: "miss", piece }    - the whole block fell, and the game is over
// Returns null if there is no game to play.
function dropBlock(game) {
  if (game.status !== "playing") {
    return null;
  }

  let below = game.blocks[game.blocks.length - 1];
  let block = game.moving;
  let left = Math.max(block.x, below.x);
  let right = Math.min(block.x + block.width, below.x + below.width);

  if (right <= left) {
    game.status = "over";
    game.moving = null;
    return { type: "miss", piece: { x: block.x, width: block.width } };
  }

  let points = LEVELS[game.levelKey].points;
  let result;

  if (Math.abs(block.x - below.x) <= PERFECT_GAP) {
    game.streak++;
    let grew = game.streak % STREAK_TO_GROW === 0 && below.width < START_WIDTH;
    game.blocks.push(grew ? growBlock(below) : { x: below.x, width: below.width });
    game.score += points * PERFECT_FACTOR;
    result = { type: "perfect", grew: grew };
  } else {
    game.streak = 0;
    game.blocks.push({ x: left, width: right - left });
    game.score += points;
    // The part outside the tower: on the right side or on the left side
    let pieceX = block.x > below.x ? right : block.x;
    result = { type: "cut", piece: { x: pieceX, width: block.width - (right - left) } };
  }

  addMovingBlock(game);
  return result;
}

// A wider block with the same center, not wider than the first one and inside the board
function growBlock(block) {
  let width = Math.min(block.width + GROW_BY, START_WIDTH);
  let x = block.x - (width - block.width) / 2;
  return { x: Math.min(Math.max(x, 0), BOARD_WIDTH - width), width: width };
}

// Allow running unit tests directly in Node without affecting browser loading
if (typeof module !== "undefined") {
  module.exports = {
    BOARD_WIDTH, START_WIDTH, PERFECT_GAP, LEVELS,
    createTower, getFloors, getSpeed, moveBlock, dropBlock
  };
}
