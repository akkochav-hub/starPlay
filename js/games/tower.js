// Tower display - draws the tower, and handles the controls, pause, settings and score saving.
// All game rules live in tower-logic.js: this file only shows their results.

let currentUser = requireLogin();

// ---------- display sizes (pixels) ----------
const BOARD_HEIGHT = 480;
const BLOCK_HEIGHT = 28;
const VISIBLE_FLOORS = 8;        // a higher tower slides down, so its top stays in view
const MAX_FRAME_MS = 50;         // after a delay the block continues, and does not jump
const FLASH_MS = 700;            // how long "perfect" is shown

// ---------- options for the settings window ----------

// The color of floor number n: hue = start + n * step
const BLOCK_COLORS = {
  rainbow: { name: "קשת",  emoji: "🌈", start: 45,  step: 12,  range: 360, saturation: 80 },
  sunset:  { name: "שקיעה", emoji: "🌇", start: 0,   step: 6,   range: 50,  saturation: 85 },
  ice:     { name: "קרח",  emoji: "🧊", start: 175, step: 6,   range: 50,  saturation: 70 }
};

const BACKGROUNDS = {
  night:  { name: "כחול כהה", swatch: "#1B1F3B", css: "linear-gradient(180deg, #10132A, #2E3B6B)" },
  sea:    { name: "תכלת-ים",  swatch: "#166088", css: "linear-gradient(180deg, #0A3D5C, #1A6B8A)" },
  forest: { name: "ירוק כהה", swatch: "#2D6247", css: "linear-gradient(180deg, #163325, #285940)" },
  purple: { name: "סגול כהה", swatch: "#4B2666", css: "linear-gradient(180deg, #2A1947, #522B6B)" }
};

const DEFAULT_SETTINGS = { level: "easy", color: "rainbow", background: "night" };

// ---------- page elements ----------
let gameFrame = document.getElementById("gameFrame");
let gameArea = document.getElementById("gameArea");
let towerBox = document.getElementById("tower");
let flashText = document.getElementById("flash");
let levelNameText = document.getElementById("levelName");
let scoreText = document.getElementById("score");
let floorsText = document.getElementById("floors");
let bestText = document.getElementById("best");
let messageText = document.getElementById("message");
let instructionsText = document.getElementById("instructions");
let startBtn = document.getElementById("startBtn");
let pauseBtn = document.getElementById("pauseBtn");
let stopBtn = document.getElementById("stopBtn");
let settingsBtn = document.getElementById("settingsBtn");
let settingsOverlay = document.getElementById("settingsOverlay");

// ---------- view state ----------
let settings = loadSettings();
let draftSettings = null;        // choices in the open settings window
let game = null;                 // the state from tower-logic.js
let isRunning = false;
let isPaused = false;
let frameRequest = null;
let lastFrameTime = null;
let flashTimer = null;
let blockElements = [];          // blockElements[floor] = the element of that floor
let movingElement = null;

setPageSizes();
fitToScreen();
buildSettingsChoices();
if (currentUser !== null) {
  bestText.textContent = currentUser.games.tower.best;
}
applySettings();

// ---------- controls ----------
startBtn.addEventListener("click", startGame);
stopBtn.addEventListener("click", endGame);
pauseBtn.addEventListener("click", function () {
  setPaused(!isPaused);
  pauseBtn.blur();               // or the space key would press this button again
});

// A touch or a click anywhere on the board drops the block
gameArea.addEventListener("pointerdown", function (event) {
  if (event.isPrimary && event.button === 0) {
    drop();
  }
});

document.addEventListener("keydown", function (event) {
  if (event.code !== "Space" || !canPlay()) {
    return;
  }
  event.preventDefault();        // don't scroll the page
  if (!event.repeat) {
    drop();
  }
});

window.addEventListener("resize", fitToScreen);

// Leaving the tab pauses the game; the player continues with the button
document.addEventListener("visibilitychange", function () {
  if (document.hidden && canPlay()) {
    setPaused(true);
  }
});

settingsBtn.addEventListener("click", openSettings);
document.getElementById("saveSettingsBtn").addEventListener("click", saveSettings);
document.getElementById("cancelSettingsBtn").addEventListener("click", closeSettings);

// Warn before leaving or going Back while a game is in progress
window.addEventListener("beforeunload", function (event) {
  if (isRunning) {
    event.preventDefault();
    event.returnValue = "";
  }
});

// ---------- game flow ----------

function startGame() {
  game = createTower(settings.level);
  isRunning = true;
  isPaused = false;
  messageText.textContent = "";
  clearTower();
  drawGame();
  startMoving();
  if (IS_TOUCH) {
    gameFrame.scrollIntoView({ behavior: "smooth", block: "center" });
  }
}

// True while the player can drop a block
function canPlay() {
  return isRunning && !isPaused;
}

function setPaused(paused) {
  isPaused = paused;
  if (paused) {
    stopMoving();
  } else {
    startMoving();
  }
  drawGame();
}

function startMoving() {
  lastFrameTime = null;
  frameRequest = requestAnimationFrame(nextFrame);
}

function stopMoving() {
  cancelAnimationFrame(frameRequest);
  frameRequest = null;
}

// Move by the time that really passed, so the speed is the same on every screen
function nextFrame(time) {
  if (lastFrameTime !== null) {
    moveBlock(game, Math.min(time - lastFrameTime, MAX_FRAME_MS));
    drawMovingBlock();
  }
  lastFrameTime = time;
  frameRequest = requestAnimationFrame(nextFrame);
}

function drop() {
  if (!canPlay()) {
    return;
  }
  let floor = game.blocks.length;          // the floor this block is dropped on
  let result = dropBlock(game);

  if (result.piece) {
    showFallingPiece(result.piece, floor);
  }
  if (result.type === "perfect") {
    showPerfect(result.grew, floor);
  }
  playDropSound(result);
  if (result.type === "miss") {
    endGame();
  } else {
    drawGame();
  }
}

// Every perfect drop in a row plays a higher note
function playDropSound(result) {
  if (result.type === "miss") {
    playSound("fall");
  } else if (result.type === "cut") {
    playSound("place");
  } else if (result.grew) {
    playSound("grow");
  } else {
    playSound("perfect", { step: game.streak - 1 });
  }
}

// After a miss, or with the stop button
function endGame() {
  if (!isRunning) {
    return;
  }
  isRunning = false;
  isPaused = false;
  stopMoving();

  let isNewBest = recordGameResult(currentUser.id, "tower", game.score);
  if (isNewBest) {
    bestText.textContent = game.score;
  }
  // After a miss the falling sound comes first, and it also says that the game is over
  let missed = game.status === "over";
  if (isNewBest) {
    playSound("record", { delay: missed ? 0.6 : 0 });
  } else if (!missed) {
    playSound("over");
  }
  messageText.textContent = (isNewBest ? "שיא חדש! " : "המשחק נגמר! ") +
    "קומות: " + getFloors(game) + ", ניקוד: " + game.score;
  drawGame();
}

// ---------- drawing (copies the state to the page) ----------

function drawGame() {
  if (game !== null) {
    drawTower();
    drawMovingBlock();
  }
  scoreText.textContent = game === null ? 0 : game.score;
  floorsText.textContent = game === null ? 0 : getFloors(game);

  // No new game while the settings window is open: the choices are not saved yet
  let settingsOpen = draftSettings !== null;
  startBtn.disabled = isRunning || settingsOpen;
  settingsBtn.disabled = isRunning || settingsOpen;
  pauseBtn.disabled = !isRunning;
  stopBtn.disabled = !isRunning;
  pauseBtn.textContent = isPaused ? "המשך" : "השהה";
  gameArea.classList.toggle("playing", canPlay());
}

// Add elements for new floors, and slide a high tower down
function drawTower() {
  for (let floor = blockElements.length; floor < game.blocks.length; floor++) {
    let element = createBlockElement(floor);
    placeBlock(element, game.blocks[floor]);
    blockElements.push(element);

    // Floors that are far below the board are not needed any more
    let hiddenFloor = floor - VISIBLE_FLOORS * 3;
    if (hiddenFloor >= 0) {
      blockElements[hiddenFloor].remove();
    }
  }
  let hiddenFloors = Math.max(game.blocks.length - VISIBLE_FLOORS, 0);
  towerBox.style.transform = "translateY(" + hiddenFloors * BLOCK_HEIGHT + "px)";
}

function drawMovingBlock() {
  let shown = isRunning && game.moving !== null;
  if (movingElement !== null && (!shown || Number(movingElement.dataset.floor) !== game.blocks.length)) {
    movingElement.remove();
    movingElement = null;
  }
  if (!shown) {
    return;
  }
  if (movingElement === null) {
    movingElement = createBlockElement(game.blocks.length);
  }
  placeBlock(movingElement, game.moving);
}

function createBlockElement(floor) {
  let element = document.createElement("div");
  element.className = "block";
  element.dataset.floor = floor;
  element.style.height = BLOCK_HEIGHT + "px";
  element.style.bottom = floor * BLOCK_HEIGHT + "px";
  element.style.backgroundColor = colorOf(floor);
  towerBox.appendChild(element);
  return element;
}

function placeBlock(element, block) {
  element.style.left = block.x + "px";
  element.style.width = block.width + "px";
}

// The hue goes forward and back inside the range, so the colors never jump
function colorOf(floor) {
  let colors = BLOCK_COLORS[settings.color];
  let shift = floor * colors.step;
  if (colors.range < 360) {
    shift = shift % (colors.range * 2);
    shift = shift > colors.range ? colors.range * 2 - shift : shift;
  }
  return "hsl(" + (colors.start + shift) % 360 + ", " + colors.saturation + "%, 62%)";
}

// The part that was cut falls down and disappears
function showFallingPiece(piece, floor) {
  let element = createBlockElement(floor);
  placeBlock(element, piece);
  element.classList.add("falling");
  element.addEventListener("animationend", function () {
    element.remove();
  });
}

function showPerfect(grew, floor) {
  flashText.textContent = grew ? "מדויק! הקובייה גדלה" : "מדויק!" + (game.streak > 1 ? " ×" + game.streak : "");
  flashText.classList.remove("hidden");
  clearTimeout(flashTimer);
  flashTimer = setTimeout(hideFlash, FLASH_MS);
  drawTower();
  blockElements[floor].classList.add("perfect");
}

function hideFlash() {
  flashText.classList.add("hidden");
}

function clearTower() {
  towerBox.innerHTML = "";
  blockElements = [];
  movingElement = null;
  hideFlash();
}

// The width comes from the rules, the height is only a matter of display
function setPageSizes() {
  gameArea.style.width = BOARD_WIDTH + "px";
  gameArea.style.height = BOARD_HEIGHT + "px";
}

// Draw the board smaller when the screen is too small for it, never larger
function fitToScreen() {
  gameFrame.style.width = "100%";
  let scale = Math.min(1, gameFrame.clientWidth / BOARD_WIDTH, window.innerHeight * 0.95 / BOARD_HEIGHT);
  gameFrame.style.width = BOARD_WIDTH * scale + "px";
  gameFrame.style.height = BOARD_HEIGHT * scale + "px";
  gameArea.style.transform = scale === 1 ? "" : "scale(" + scale + ")";
}

// ---------- settings ----------

// The user's saved choices, filled up with the defaults
function loadSettings() {
  let saved = {};
  if (currentUser !== null && currentUser.settings && currentUser.settings.tower) {
    saved = currentUser.settings.tower;
  }
  let merged = Object.assign({}, DEFAULT_SETTINGS, saved);
  if (!LEVELS[merged.level]) {
    merged.level = DEFAULT_SETTINGS.level;
  }
  if (!BLOCK_COLORS[merged.color]) {
    merged.color = DEFAULT_SETTINGS.color;
  }
  if (!BACKGROUNDS[merged.background]) {
    merged.background = DEFAULT_SETTINGS.background;
  }
  return merged;
}

// Use the current settings: background, level name, instructions and block colors
function applySettings() {
  let level = LEVELS[settings.level];
  gameArea.style.background = BACKGROUNDS[settings.background].css;
  levelNameText.textContent = level.name;

  instructionsText.textContent = "";
  instructionsText.append(
    (IS_TOUCH ? "גע בלוח" : "לחץ על הלוח או על מקש הרווח") + " כדי להניח את הקובייה. מה שבולט נחתך.",
    document.createElement("br"),
    "ניקוד לקומה: " + level.points + ", ולהנחה מדויקת: " + level.points * PERFECT_FACTOR + ".",
    document.createElement("br"),
    STREAK_TO_GROW + " הנחות מדויקות ברצף מרחיבות את הקובייה."
  );

  // Show the base in the chosen color until a game starts
  game = null;
  clearTower();
  towerBox.style.transform = "";
  placeBlock(createBlockElement(0), createTower(settings.level).blocks[0]);
  drawGame();
}

// One button for every option - the lists above are the only source
function buildSettingsChoices() {
  buildChoices("levelChoices", LEVELS, function (option) {
    return option.name;
  }, function (key) {
    draftSettings.level = key;
  });
  buildChoices("colorChoices", BLOCK_COLORS, function (option) {
    return option.emoji + " " + option.name;
  }, function (key) {
    draftSettings.color = key;
  });
  buildChoices("backgroundChoices", BACKGROUNDS, function (option) {
    return option.name;
  }, function (key) {
    draftSettings.background = key;
  });
}

function openSettings() {
  draftSettings = Object.assign({}, settings);
  markSelected(document.getElementById("levelChoices"), draftSettings.level);
  markSelected(document.getElementById("colorChoices"), draftSettings.color);
  markSelected(document.getElementById("backgroundChoices"), draftSettings.background);
  settingsOverlay.classList.remove("hidden");
  drawGame();
}

function saveSettings() {
  if (draftSettings === null) {
    return;
  }
  settings = draftSettings;
  saveGameSettings(currentUser.id, "tower", settings);
  messageText.textContent = "";
  applySettings();
  closeSettings();
}

// Cancel: the choices in the window are dropped
function closeSettings() {
  draftSettings = null;
  settingsOverlay.classList.add("hidden");
  drawGame();
}
