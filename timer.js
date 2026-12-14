/**************************************************************
/
/           GLOBAL VARIABLES
/
/*************************************************************/
var RESET_VALUE = 150;
var count = RESET_VALUE; // whole seconds currently shown on the display
var remaining_ms = RESET_VALUE * 1000; // exact time left on the clock
var end_time = null; // performance.now() value at which the clock reaches zero
var TICK_MS = 100; // longest wait between checks of the clock while running
var isRunning = false;
var counter = null;
var brick_font = false;
var stud_font = false;
var block_font = false;
var preview_sound = null; // sound currently playing because it was picked in settings
var reset_timer = null; // the automatic reset that follows the end of a match
var ending_animations = []; // the chicken's movements, while it is on screen
var ending_timers = []; // the moments at which it eats each character

//only preload the digits we'll actually need
var brick_font_digits = [
  "0-left.png",
  "1-left.png",
  "2-left.png",
  "0-mid.png",
  "1-mid.png",
  "2-mid.png",
  "3-mid.png",
  "4-mid.png",
  "5-mid.png",
  "0-right.png",
  "1-right.png",
  "2-right.png",
  "3-right.png",
  "4-right.png",
  "5-right.png",
  "6-right.png",
  "7-right.png",
  "8-right.png",
  "9-right.png",
];

//Pre-load sounds. The keys match the "value" of the choices in the settings panel.
var SOUNDS = {
  charge: new Audio("sounds/charge.mp3"),
  lego: new Audio("sounds/lego.mp3"),
  laser: new Audio("sounds/laser.mp3"),
  bells: new Audio("sounds/church_bell.mp3"),
  buzzer: new Audio("sounds/buzzer.mp3"),
  halftime: new Audio("sounds/halftime.mp3"),
  gameover: new Audio("sounds/game_over.mp3"),
  voice: new Audio("sounds/thirty_seconds.mp3"),
};

//the four moments a sound can play, and the choice used until the user picks another
var SOUND_DEFAULTS = {
  start: "charge",
  halfway: "none",
  warning: "laser",
  end: "buzzer",
};

/**************************************************************
/
/           SAVED CHOICES AND SOUND HELPERS
/             localStorage can be missing or blocked (private
/             browsing, embedded pages), and a browser can refuse
/             to play a sound. Neither should stop the timer.
/
/*************************************************************/
var prefs_fallback = {}; // choices kept for this page load only

function getPref(key) {
  try {
    let val = localStorage.getItem(key);
    if (val !== null) return val;
  } catch (e) {}
  return key in prefs_fallback ? prefs_fallback[key] : null;
}

function setPref(key, val) {
  prefs_fallback[key] = val;
  try {
    localStorage.setItem(key, val);
  } catch (e) {}
}

function playSound(sound) {
  if (!sound) return;
  try {
    let result = sound.play();
    if (result && result.catch) result.catch(() => {});
  } catch (e) {}
}

function stopSound(sound) {
  if (!sound) return;
  try {
    sound.pause();
    sound.currentTime = 0;
  } catch (e) {}
}

//the sound chosen for one of the four moments, or null for "None"
function selectedSound(moment) {
  let choice = document.querySelector(
    'input[name="sound-' + moment + '"]:checked'
  );
  return choice && SOUNDS[choice.value] ? SOUNDS[choice.value] : null;
}

//play a sound once from the beginning because the user just picked it in settings
function previewSound(sound) {
  stopSound(preview_sound);
  preview_sound = sound;
  if (sound) {
    stopSound(sound);
    playSound(sound);
  }
}

/**************************************************************
/
/           GET HTML ELEMENTS
/
/*************************************************************/
var display = document.getElementById("timer_display");
var startButtonText = document.querySelector("#start_pause");
var progressBar = document.getElementById("progress");
var settingsButton = document.getElementById("settings_button");
var settingsPanel = document.getElementById("settings_panel");
var customTimeInput = document.getElementById("custom-time-value");
var chicken = document.getElementById("chicken");
var chickenJaw = document.getElementById("chicken_jaw");

/**************************************************************
/
/           DISPLAY
/
/*************************************************************/
function setStartTime(val) {
  RESET_VALUE = val;
  reset();
}

function textToImage(text) {
  let left = text.charAt(0);
  let mid = text.charAt(2);
  let right = text.charAt(3);

  return `<svg class="brick-font" preserveAspectRatio="xMidYMid meet" viewBox="0 0 1600 1200">
      <image class="ch" x="0px" y="0px" width="650px" height="1200px" href="brick_digits/${left}-left.png"></image>
      <image class="ch" x="649px" y="0px" width="470px" height="1200px" href="brick_digits/${mid}-mid.png"></image>
      <image class="ch" x="1118px" y="0px" width="480px" height="1200px" href="brick_digits/${right}-right.png"></image>
</svg>`;
}

//"Studs" digits: each digit is a 5 x 7 pattern of building-block studs, seen from above.
//A "1" in a row means a brick sits there. The colon is one stud wide.
var STUD_DIGITS = {
  0: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  1: ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  2: ["01110", "10001", "00001", "00010", "00100", "01000", "11111"],
  3: ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
  4: ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  5: ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  6: ["00110", "01000", "10000", "11110", "10001", "10001", "01110"],
  7: ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  8: ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  9: ["01110", "10001", "10001", "01111", "00001", "00010", "01100"],
  ":": ["0", "0", "1", "0", "1", "0", "0"],
};

//draw the time as bricks on a studded baseplate (an SVG picture, 10 units per stud)
function textToStuds(text) {
  //lay the characters side by side with one empty column between them.
  //Each character's bricks go in a group of their own (class "ch").
  let plate = ""; //the bare studs of the baseplate, under everything
  let chars = "";
  let cols = 0;
  text.split("").forEach(function (ch, i) {
    let pattern = STUD_DIGITS[ch];
    if (i > 0) cols += 1;
    let bricks = "";
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < pattern[r].length; c++) {
        if (pattern[r].charAt(c) == "1") {
          bricks += `<use href="#stud-on" x="${(cols + c) * 10}" y="${r * 10}"></use>`;
        }
      }
    }
    chars += `<g class="ch">${bricks}</g>`;
    cols += pattern[0].length;
  });
  for (let r = 0; r < 7; r++) {
    for (let c = 0; c < cols; c++) {
      plate += `<use href="#stud-off" x="${c * 10}" y="${r * 10}"></use>`;
    }
  }
  let cells = plate + chars;
  return `<svg class="stud-font" viewBox="-2 -2 ${cols * 10 + 4} 74">
      <defs>
        <g id="stud-on">
          <rect class="brick" x="0.3" y="0.3" width="9.4" height="9.4" rx="1.3"></rect>
          <circle class="brick-stud" cx="5" cy="5" r="3"></circle>
          <path class="brick-shine" d="M3 4.6a2.2 2.2 0 0 1 2.6-1.7"></path>
        </g>
        <g id="stud-off">
          <circle class="plate-stud" cx="5" cy="5" r="2.4"></circle>
        </g>
      </defs>
      ${cells}
</svg>`;
}

//"3D Blocks" digits: a seven segment display built from toy bricks, drawn in 3D.
//Each digit is 4 bricks wide and 7 tall. The letters are the usual segment names:
//a = top, g = middle, d = bottom, f / b = upper left / right, e / c = lower left / right.
var BLOCK_SEGMENTS = {
  0: "abcdef",
  1: "bc",
  2: "abged",
  3: "abgcd",
  4: "fgbc",
  5: "afgcd",
  6: "afgecd",
  7: "abc",
  8: "abcdefg",
  9: "abfgcd",
};

//which of the 4 x 7 brick positions a character fills (true = a brick sits there)
function blockPattern(ch) {
  if (ch == ":") {
    return [[false], [false], [true], [false], [true], [false], [false]];
  }
  let seg = BLOCK_SEGMENTS[ch] || "";
  let on = (name) => seg.indexOf(name) >= 0;
  let rows = [];
  for (let r = 0; r < 7; r++) {
    let row = [];
    for (let c = 0; c < 4; c++) {
      row.push(
        (r == 0 && on("a")) ||
          (r == 3 && on("g")) ||
          (r == 6 && on("d")) ||
          (c == 0 && r <= 3 && on("f")) ||
          (c == 3 && r <= 3 && on("b")) ||
          (c == 0 && r >= 3 && on("e")) ||
          (c == 3 && r >= 3 && on("c"))
      );
    }
    rows.push(row);
  }
  return rows;
}

//draw the time as standing bricks seen slightly from the right and from above
//(an SVG picture: each brick is 10 units wide and tall, and 4.5 units deep)
function textToBlocks(text) {
  let size = 10;
  let dx = 4.5; //how far the top and side faces lean to the right...
  let dy = -3.6; //...and upward, which is what gives the bricks their depth
  let gap = 12; //space between characters
  let chars = ""; //one group per character (class "ch")
  let x0 = 0;
  text.split("").forEach(function (ch) {
    let backs = ""; //top faces, side faces and studs
    let fronts = ""; //front faces, drawn last because they are nearest to the viewer
    let grid = blockPattern(ch);
    let cols = grid[0].length;
    let has = (r, c) => r >= 0 && r < 7 && c >= 0 && c < cols && grid[r][c];
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < cols; c++) {
        if (!grid[r][c]) continue;
        let x = x0 + c * size;
        let y = r * size;
        if (!has(r - 1, c)) {
          //nothing on top of this brick: show its top face, with a stud on it
          backs += `<path class="b3-top" d="M${x} ${y}h${size}l${dx} ${dy}h${-size}z"></path>`;
          let cx = x + size / 2 + dx / 2;
          let cy = y + dy / 2;
          backs += `<path class="b3-stud-side" d="M${cx - 2.7} ${cy - 1.7}v1.7a2.7 1 0 0 0 5.4 0v-1.7z"></path>`;
          backs += `<ellipse class="b3-stud-top" cx="${cx}" cy="${cy - 1.7}" rx="2.7" ry="1"></ellipse>`;
        }
        if (!has(r, c + 1)) {
          //nothing to the right of this brick: show its side face
          backs += `<path class="b3-side" d="M${x + size} ${y}l${dx} ${dy}v${size}l${-dx} ${-dy}z"></path>`;
        }
        fronts += `<rect class="b3-front" x="${x}" y="${y}" width="${size}" height="${size}"></rect>`;
      }
    }
    chars += `<g class="ch">${backs}${fronts}</g>`;
    x0 += cols * size + gap;
  });
  let width = x0 - gap + dx;
  return `<svg class="block-font" viewBox="-1.5 -7 ${width + 3} 78.5">${chars}</svg>`;
}

//one fixed-width cell per character, so the clock doesn't shift as numbers change
function textToCells(text) {
  return text
    .split("")
    .map((ch) =>
      ch == ":" ? '<span class="c ch">:</span>' : `<span class="d ch">${ch}</span>`
    )
    .join("");
}

function preloadImages() {
  brick_font_digits.forEach((digit) => {
    let img = new Image();
    img.src = `brick_digits/${digit}`;
  });
}

//set the clock value (val in seconds)
function setClockValue(val) {
  let formatted = secsToClock(val);
  //the brick digits only exist for times shaped like 2:30
  let use_bricks = brick_font && /^\d:[0-5]\d$/.test(formatted);
  if (use_bricks) {
    display.innerHTML = textToImage(formatted);
  } else if (stud_font) {
    display.innerHTML = textToStuds(formatted);
  } else if (block_font) {
    display.innerHTML = textToBlocks(formatted);
  } else {
    display.innerHTML = textToCells(formatted);
  }
  display.setAttribute("aria-label", formatted);
}

//the bar under the clock fills up as the match runs, and the robot drives along with it
//(0 = match not started, 1 = time is up)
function updateProgress() {
  let total_ms = RESET_VALUE * 1000;
  let done = total_ms > 0 ? 1 - remaining_ms / total_ms : 0;
  progressBar.style.setProperty("--p", Math.max(0, Math.min(1, done)));
}

//"idle", "running", "paused" or "done": the page styles itself from this
function setState(state) {
  document.body.dataset.state = state;
}

/**************************************************************
/
/           MAIN TIMER FUNCTION
/             Called several times per second when the timer is
/             running. The time left is always worked out from
/             the clock (performance.now()), not by counting
/             calls, so late or skipped calls don't make the
/             timer run long.
/
/*************************************************************/
//Plan the next check of the clock. It is aimed at the next moment something has
//to happen (the shown second changes, the halfway or 30 second sound, time is up),
//so those happen on time instead of up to one tick late.
function scheduleTick() {
  let next_second = remaining_ms - (Math.ceil(remaining_ms / 1000) - 1) * 1000;
  let wait = Math.min(TICK_MS, next_second);
  [RESET_VALUE * 500, 30000].forEach(function (mark) {
    if (remaining_ms > mark) wait = Math.min(wait, remaining_ms - mark);
  });
  counter = setTimeout(function () {
    timer();
    if (isRunning) scheduleTick();
  }, Math.max(0, wait));
}

function timer() {
  let prev_ms = remaining_ms;
  remaining_ms = Math.max(0, end_time - performance.now());
  updateProgress();

  if (remaining_ms <= 0) {
    console.log("timer ended");
    pause();
    count = 0;
    setClockValue(0);
    setState("done");
    playSound(selectedSound("end"));
    playEnding();
    //Wait 5 seconds, then reset
    reset_timer = setTimeout(reset, 5000);
    return;
  }

  //update the time on the display (only when the shown value changes)
  let new_count = Math.ceil(remaining_ms / 1000);
  if (new_count != count) {
    count = new_count;
    setClockValue(count);
  }

  //play sound effects, if any, when the clock passes each mark
  let halfway_ms = RESET_VALUE * 500;
  let passed_halfway = prev_ms > halfway_ms && remaining_ms <= halfway_ms;
  let passed_30_secs = prev_ms > 30000 && remaining_ms <= 30000;
  if (passed_halfway && selectedSound("halfway")) {
    //if halfway and 30 seconds fall on the same moment (e.g. a 60 second
    //timer), only the halfway sound plays
    playSound(selectedSound("halfway"));
  } else if (passed_30_secs) {
    playSound(selectedSound("warning"));
  }
}

/**************************************************************
/
/           START, PAUSE, RESET, TOGGLE
/            Control when to start, pause, and reset the
/            timer.
/
/*************************************************************/
//The moment a click, tap or key press reached the browser, on the same clock as
//performance.now(). The page may get to handle the press a little later (it can be
//busy for a moment), so the timer uses this instead of "now".
function pressTime(event) {
  let now = performance.now();
  let stamp = event && event.timeStamp;
  //ignore a missing or implausible stamp (some older browsers use a different clock)
  if (typeof stamp == "number" && stamp > 0 && stamp <= now && now - stamp < 5000) {
    return stamp;
  }
  return now;
}

//"at" is the moment the timer should count from (see pressTime); it defaults to now
function start(at) {
  if (typeof at != "number") at = performance.now();
  //time is up and the clock is about to reset itself: nothing to start
  if (remaining_ms <= 0) return;
  console.log("Starting timer");
  //a sound being tried out in settings shouldn't play over the match
  stopSound(preview_sound);
  preview_sound = null;
  //play the "start" sound effect, if applicable
  if (remaining_ms === RESET_VALUE * 1000) {
    playSound(selectedSound("start"));
  }
  if (!isRunning) {
    isRunning = true;
    end_time = at + remaining_ms;
    startButtonText.innerHTML = "Pause";
    setState("running");
    //the press may already be a moment old, so look at the clock right away
    timer();
    if (isRunning) scheduleTick();
  }
}

function pause(at) {
  if (typeof at != "number") at = performance.now();
  console.log("Pausing timer");
  if (isRunning) {
    //remember exactly how much time is left, so resuming doesn't gain or lose any
    remaining_ms = Math.max(0, Math.min(remaining_ms, end_time - at));
  }
  clearTimeout(counter);
  startButtonText.innerHTML = "Start";
  isRunning = false;
  setState(remaining_ms === RESET_VALUE * 1000 ? "idle" : "paused");
}

function reset() {
  pause();
  console.log("Resetting timer");
  //a reset by hand must not be followed by the automatic one a few seconds later
  clearTimeout(reset_timer);
  stopEnding();
  count = RESET_VALUE;
  remaining_ms = RESET_VALUE * 1000;
  setClockValue(count);
  updateProgress();
  setState("idle");
}

/**************************************************************
/
/           ENDING ANIMATION
/             When time is up, a chicken leans in from the right
/             and eats the zeros, one character at a time, before
/             the clock resets. It can be turned off in the
/             settings, and it stays away when the device asks
/             for reduced motion.
/
/*************************************************************/
function endingEnabled() {
  let choice = document.querySelector('input[name="ending"]:checked');
  if (!choice || choice.value != "chicken") return false;
  if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  return typeof chicken.animate == "function";
}

function playEnding() {
  stopEnding();
  if (!endingEnabled()) return;
  let chars = Array.from(display.querySelectorAll(".ch"));
  if (chars.length == 0) return;

  //everything is measured from the top left corner of the area the clock sits in
  let stage = chicken.parentElement.getBoundingClientRect();
  let clock = display.getBoundingClientRect();
  let size = Math.max(60, clock.height * 0.95); //the head is about as tall as the digits
  chicken.style.width = size + "px";
  chicken.style.height = size + "px";

  //where the head must be for the tip of its beak (at 3, 58 in its 120 x 120 drawing)
  //to poke into a character
  let beak_x = (3 / 120) * size;
  let beak_y = (58 / 120) * size;
  let y = clock.top + clock.height / 2 - stage.top - beak_y;
  let spots = chars
    .map(function (el) {
      let box = el.getBoundingClientRect();
      return { el: el, x: box.right - box.width * 0.2 - stage.left - beak_x };
    })
    .reverse(); //eat from right to left
  let off_screen = window.innerWidth - stage.left + size * 0.1;

  //the plan, in milliseconds after time ran out
  let hold = 1000; //leave the plain 0:00 alone for a moment first
  let arrive = 500;
  let per_char = 480;
  let peck = 150; //into each character's slot, the moment the beak snaps shut
  let gloat = 360;
  let leave = 450;
  let total = hold + arrive + spots.length * per_char + gloat + leave;

  //two movements run side by side: the whole chicken slides, and its lower beak opens and shuts
  let at = (x, dx, dy) => `translate(${x + (dx || 0)}px, ${y + (dy || 0)}px)`;
  let jaw = (turn) => `rotate(${turn}deg)`;
  let back = size * 0.13; //how far the head pulls back before it lunges
  let moves = [
    { offset: 0, transform: at(off_screen) },
    { offset: hold / total, transform: at(off_screen), easing: "cubic-bezier(.2,.9,.3,1.1)" },
  ];
  let bites = [
    { offset: 0, transform: jaw(0) },
    { offset: (hold + arrive * 0.6) / total, transform: jaw(0) },
  ];
  spots.forEach(function (spot, i) {
    let t = hold + arrive + i * per_char;
    //lined up with the character, head pulled back, beak open
    moves.push({ offset: t / total, transform: at(spot.x, back, -size * 0.03), easing: "ease-in" });
    bites.push({ offset: t / total, transform: jaw(-26), easing: "ease-in" });
    //lunge forward and snap the beak shut: this is the bite
    moves.push({ offset: (t + peck) / total, transform: at(spot.x, 0, size * 0.03), easing: "ease-out" });
    bites.push({ offset: (t + peck) / total, transform: jaw(0) });
    //pull back again, then slide along to the next one
    moves.push({ offset: (t + peck + 150) / total, transform: at(spot.x, back, -size * 0.03), easing: "ease-in-out" });
    bites.push({ offset: (t + peck + 150) / total, transform: jaw(0), easing: "ease-in-out" });
    ending_timers.push(
      setTimeout(function () {
        spot.el.classList.add("eaten");
      }, t + peck)
    );
  });
  //a pleased little nod and two clucks, then back out the way it came
  let last_x = spots[spots.length - 1].x;
  let t_done = hold + arrive + spots.length * per_char;
  moves.push({ offset: t_done / total, transform: at(last_x, back), easing: "ease-in-out" });
  moves.push({ offset: (t_done + gloat * 0.5) / total, transform: at(last_x, back, -size * 0.05), easing: "ease-in-out" });
  moves.push({ offset: (t_done + gloat) / total, transform: at(last_x, back), easing: "ease-in" });
  moves.push({ offset: 1, transform: at(off_screen) });
  bites.push({ offset: t_done / total, transform: jaw(0) });
  bites.push({ offset: (t_done + gloat * 0.25) / total, transform: jaw(-18) });
  bites.push({ offset: (t_done + gloat * 0.5) / total, transform: jaw(0) });
  bites.push({ offset: (t_done + gloat * 0.75) / total, transform: jaw(-18) });
  bites.push({ offset: (t_done + gloat) / total, transform: jaw(0) });
  bites.push({ offset: 1, transform: jaw(0) });

  chicken.classList.add("on");
  let slide = chicken.animate(moves, { duration: total, fill: "forwards" });
  let chew = chickenJaw.animate(bites, { duration: total, fill: "forwards" });
  slide.onfinish = function () {
    chicken.classList.remove("on");
  };
  ending_animations = [slide, chew];
}

//put the chicken away at once (used when the clock resets, by itself or by hand)
function stopEnding() {
  ending_timers.forEach(clearTimeout);
  ending_timers = [];
  ending_animations.forEach(function (animation) {
    animation.onfinish = null;
    animation.cancel();
  });
  ending_animations = [];
  chicken.classList.remove("on");
}

function toggle(at) {
  if (isRunning) {
    pause(at);
  } else {
    start(at);
  }
}

/**************************************************************
/
/           SECONDS TO CLOCK FUNCTION
/             Converts a number of seconds (e.g. 67) to a
/             clock display format (e.g. 1:07).
/
/*************************************************************/
function secsToClock(time) {
  var secs = time % 60;
  if (secs < 10) {
    //force 2-digit display of seconds
    secs = "0" + secs;
  }
  var mins = Math.floor(time / 60);
  return mins + ":" + secs;
}

/**************************************************************
/
/           BUTTONS AND KEYS
/
/*************************************************************/
//The buttons act the moment they are pressed (pointerdown), not when the mouse button
//or finger is let go, which is when "click" happens. A "click" that comes from the
//keyboard (Enter or Space on a focused button) has no press before it, so it is handled too.
function onPress(button, action) {
  button.addEventListener("pointerdown", function (event) {
    if (event.pointerType == "mouse" && event.button != 0) return;
    action(event);
  });
  button.addEventListener("click", function (event) {
    if (event.detail === 0) action(event);
  });
}

onPress(document.getElementById("start_button"), function (event) {
  toggle(pressTime(event));
});
onPress(document.getElementById("reset_button"), function () {
  reset();
});

document.addEventListener("keydown", function (event) {
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  let target = event.target;
  if (event.key == "Escape") {
    closeSettings();
    return;
  }
  //typing in the custom time box, or moving through the settings, is not a timer command
  if (target.closest && target.closest(".settings")) return;
  if (event.key == " " || event.key == "Spacebar") {
    //a focused button or link already reacts to the spacebar by itself
    if (target.closest && target.closest("button, a")) return;
    event.preventDefault();
    if (!event.repeat) toggle(pressTime(event));
  } else if (event.key == "r" || event.key == "R") {
    if (!event.repeat) reset();
  }
});

/**************************************************************
/
/           SETTINGS PANEL
/
/*************************************************************/
function openSettings() {
  settingsPanel.hidden = false;
  settingsButton.setAttribute("aria-expanded", "true");
}

function closeSettings() {
  settingsPanel.hidden = true;
  settingsButton.setAttribute("aria-expanded", "false");
  stopSound(preview_sound);
  preview_sound = null;
}

settingsButton.addEventListener("click", function () {
  if (settingsPanel.hidden) {
    openSettings();
  } else {
    closeSettings();
  }
});

//a click anywhere outside the panel closes it
document.addEventListener("click", function (event) {
  if (settingsPanel.hidden) return;
  if (event.target.closest(".settings, .settings-button")) return;
  closeSettings();
});

//check the radio button for a saved choice, if that choice still exists
function restoreChoice(name, value) {
  let input = document.querySelector(
    'input[name="' + name + '"][value="' + value + '"]'
  );
  if (input) input.checked = true;
  return !!input;
}

function customTime() {
  let secs = Math.round(Number(customTimeInput.value));
  if (!isFinite(secs) || secs < 1) secs = 1;
  if (secs > 5999) secs = 5999;
  return secs;
}

function setFont() {
  let font_choice = getPref("font_choice");
  brick_font = font_choice == "bricks";
  stud_font = font_choice == "studs";
  block_font = font_choice == "blocks";
  //preload images only when the brick font is selected
  if (brick_font) preloadImages();
  display.dataset.font = font_choice;
  setClockValue(count);
}

function changeFont(newFont) {
  setPref("font_choice", newFont);
  setFont();
}

function setAppearance() {
  document.body.classList.toggle("light", getPref("appearance") == "light");
}

function changeAppearance(newAppearance) {
  setPref("appearance", newAppearance);
  setAppearance();
}

//clicking into the custom time box picks the Custom program
customTimeInput.addEventListener("focus", function () {
  let custom = document.getElementById("program-custom");
  if (!custom.checked) {
    custom.checked = true;
    setStartTime(customTime());
  }
});

//picking a sound remembers it and plays it, so the user hears the choice.
//This listens for clicks (not changes) so the current choice can be heard again.
settingsPanel.addEventListener("click", function (event) {
  let input = event.target;
  if (input.name && input.name.indexOf("sound-") == 0) {
    setPref(input.name, input.value);
    previewSound(SOUNDS[input.value] || null);
  }
});

settingsPanel.addEventListener("change", function (event) {
  let input = event.target;
  if (input.name == "program") {
    setStartTime(input.value == "custom" ? customTime() : Number(input.value));
  } else if (input.id == "custom-time-value") {
    document.getElementById("program-custom").checked = true;
    setStartTime(customTime());
  } else if (input.name == "font") {
    changeFont(input.value);
  } else if (input.name == "appearance") {
    changeAppearance(input.value);
  } else if (input.name == "ending") {
    setPref("ending", input.value);
  }
});

/**************************************************************
/
/           INITIALIZE
/
/*************************************************************/
//sound choices: use the saved one, otherwise the default
Object.keys(SOUND_DEFAULTS).forEach(function (moment) {
  let name = "sound-" + moment;
  if (!restoreChoice(name, getPref(name))) {
    restoreChoice(name, SOUND_DEFAULTS[moment]);
  }
});

//font choice from last time (if any)
if (!restoreChoice("font", getPref("font_choice"))) {
  restoreChoice("font", "default");
  setPref("font_choice", "default");
}

//ending choice from last time (if any), otherwise the chicken
if (!restoreChoice("ending", getPref("ending"))) {
  restoreChoice("ending", "chicken");
}

//appearance choice from last time (if any), otherwise dark
if (!restoreChoice("appearance", getPref("appearance"))) {
  restoreChoice("appearance", "dark");
  setPref("appearance", "dark");
}
setAppearance();

restoreChoice("program", "150");

//show the starting time
count = RESET_VALUE;
remaining_ms = RESET_VALUE * 1000;
setFont();
updateProgress();
setState("idle");
