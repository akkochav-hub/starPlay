// Sounds for the games, made in the browser with the Web Audio API (no sound files).
// A game only calls playSound(name). The page needs a #soundBtn, and #volumeInput in the settings window.
//
// localStorage key "soundSettings": { volume: 0-100, muted } - one choice for the whole site

const SOUND_STORAGE_KEY = "soundSettings";
const DEFAULT_SOUND_SETTINGS = { volume: 60, muted: false };

// The notes that go up with every perfect drop in a row (half tones above the base note)
const RISING_NOTES = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
const BASE_NOTE = 523.25;        // the note C5, in Hz

// Each sound is a list of tones: wave, from and to (Hz), length and start (seconds).
// gain makes all the sounds about equally loud: low and high notes are not heard the same.
const SOUNDS = {
  // Tower
  place:     { gain: 0.75, tones: [{ wave: "triangle", from: 420, to: 210, length: 0.13, start: 0 }] },
  perfect:   { gain: 0.47, tones: [{ wave: "triangle", from: BASE_NOTE, to: BASE_NOTE, length: 0.28, start: 0 }] },
  grow:      { gain: 0.38, tones: melody("triangle", [0, 4, 7, 12], 0.07, 0.22) },
  fall:      { gain: 0.39, tones: [{ wave: "sawtooth", from: 440, to: 90, length: 0.6, start: 0 }] },

  // Catch Stars
  catchGood: { gain: 0.72, tones: [{ wave: "triangle", from: 880, to: 1320, length: 0.12, start: 0 }] },
  missGood:  { gain: 0.65, tones: [{ wave: "triangle", from: 440, to: 300, length: 0.16, start: 0 }] },
  hit:       { gain: 0.52, tones: [{ wave: "square", from: 260, to: 80, length: 0.28, start: 0 }] },

  // All games
  over:      { gain: 0.53, tones: melody("triangle", [-5, -8, -12], 0.17, 0.26) },
  record:    { gain: 0.45, tones: melody("triangle", [0, 4, 7, 12], 0.12, 0.3) }
};

let soundSettings = loadSoundSettings();
let audioContext = null;
let masterGain = null;

setupSoundControls();

// ---------- playing ----------

// Play a sound from the list. Options:
//   step  - how many notes to go up (for a row of perfect drops)
//   delay - seconds to wait, so it starts after another sound
function playSound(name, options) {
  if (soundSettings.muted || soundSettings.volume === 0 || !openAudio()) {
    return;
  }
  let step = options && options.step ? options.step : 0;
  let delay = options && options.delay ? options.delay : 0;
  let factor = Math.pow(2, RISING_NOTES[Math.min(step, RISING_NOTES.length - 1)] / 12);

  for (let tone of SOUNDS[name].tones) {
    playTone(tone, SOUNDS[name].gain, factor, delay);
  }
}

function playTone(tone, gain, factor, delay) {
  let start = audioContext.currentTime + delay + tone.start;
  let end = start + tone.length;

  let oscillator = audioContext.createOscillator();
  oscillator.type = tone.wave;
  oscillator.frequency.setValueAtTime(tone.from * factor, start);
  oscillator.frequency.exponentialRampToValueAtTime(tone.to * factor, end);

  // Start and end softly, or the speaker clicks
  let envelope = audioContext.createGain();
  envelope.gain.setValueAtTime(0.0001, start);
  envelope.gain.exponentialRampToValueAtTime(gain, start + 0.01);
  envelope.gain.exponentialRampToValueAtTime(0.0001, end);

  oscillator.connect(envelope);
  envelope.connect(masterGain);
  oscillator.start(start);
  oscillator.stop(end);
}

// Tones that play one after the other, by half tones above the base note
function melody(wave, notes, gap, length) {
  return notes.map(function (note, index) {
    let frequency = BASE_NOTE * Math.pow(2, note / 12);
    return { wave: wave, from: frequency, to: frequency, length: length, start: index * gap };
  });
}

// Browsers allow sound only after the user touched the page, so the audio is opened late.
// Returns false in a browser without Web Audio: the game goes on without sound.
function openAudio() {
  if (audioContext === null) {
    let Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) {
      return false;
    }
    audioContext = new Context();
    masterGain = audioContext.createGain();
    masterGain.connect(audioContext.destination);
    applyVolume();
  }
  if (audioContext.state !== "running") {
    audioContext.resume();
  }
  return true;
}

// Squared, because this is how a volume control sounds even to the ear
function applyVolume() {
  if (masterGain !== null) {
    masterGain.gain.value = Math.pow(soundSettings.volume / 100, 2);
  }
}

// ---------- mute button and volume ----------

function setupSoundControls() {
  let button = document.getElementById("soundBtn");
  let input = document.getElementById("volumeInput");

  button.addEventListener("click", function () {
    soundSettings.muted = !soundSettings.muted;
    // Volume 0 is silent too, so turning the sound on must bring some volume back
    if (!soundSettings.muted && soundSettings.volume === 0) {
      soundSettings.volume = DEFAULT_SOUND_SETTINGS.volume;
    }
    saveSoundSettings();
    drawSoundControls();
    playSound("catchGood");
    button.blur();               // or the space key would press it again during a game
  });

  // The volume works at once, for the whole site - it does not wait for the save button
  input.addEventListener("input", function () {
    soundSettings.volume = Number(input.value);
    soundSettings.muted = soundSettings.volume === 0;
    saveSoundSettings();
    drawSoundControls();
  });
  input.addEventListener("change", function () {
    playSound("catchGood");
  });

  // Open the audio on the first touch, because sounds may start later from a timer
  for (let eventName of ["click", "touchend", "keydown"]) {
    document.addEventListener(eventName, function () {
      if (!soundSettings.muted) {
        openAudio();
      }
    });
  }

  drawSoundControls();
}

function drawSoundControls() {
  let button = document.getElementById("soundBtn");
  button.textContent = soundSettings.muted ? "🔇" : "🔊";
  button.setAttribute("aria-label", soundSettings.muted ? "הפעל צלילים" : "השתק צלילים");
  document.getElementById("volumeInput").value = soundSettings.muted ? 0 : soundSettings.volume;
  applyVolume();
}

function loadSoundSettings() {
  let saved = {};
  try {
    saved = JSON.parse(localStorage.getItem(SOUND_STORAGE_KEY)) || {};
  } catch (error) {
    saved = {};
  }
  let volume = Number(saved.volume);
  return {
    volume: volume >= 0 && volume <= 100 ? volume : DEFAULT_SOUND_SETTINGS.volume,
    muted: Boolean(saved.muted)
  };
}

function saveSoundSettings() {
  localStorage.setItem(SOUND_STORAGE_KEY, JSON.stringify(soundSettings));
}
