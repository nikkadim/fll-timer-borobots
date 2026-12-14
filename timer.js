/**************************************************************
/
/           GOLBAL VARIABLES
/
/*************************************************************/
// var RESET_VALUE = 15;
var RESET_VALUE = 150;
var count = RESET_VALUE; // whole seconds currently shown on the display
var remaining_ms = RESET_VALUE * 1000; // exact time left on the clock
var end_time = null; // performance.now() value at which the clock reaches zero
var TICK_MS = 100; // how often to check the clock while running
var isRunning = false;
var counter = null;
var brick_font = false;
var options_collapsed_width;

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

//Pre-load sounds
var charge_sound = new Audio("sounds/charge.mp3");
var mk_sound = new Audio("sounds/mario_kart.mp3");
var laser_sound = new Audio("sounds/laser.mp3");
var church_bell_sound = new Audio("sounds/church_bell.mp3");
var buzzer_sound = new Audio("sounds/buzzer.mp3");
var ding_sound = new Audio("sounds/four_ding.mp3");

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
  try {
    let result = sound.play();
    if (result && result.catch) result.catch(() => {});
  } catch (e) {}
}

/**************************************************************
/
/           GET HTML ELEMENTS
/
/*************************************************************/
var display = document.getElementById("timer_display");
var startButtonText = document.querySelector("#start_pause");

/**************************************************************
/
/           INITIALIZE SOME ELEMENTS
/
/*************************************************************/
//initialize the start button text
startButtonText.innerHTML = "Start";
//initialize the timer display
setClockValue(RESET_VALUE);

function setStartTime(val) {
  RESET_VALUE = val;
  reset();
}

function textToImage(text) {
  if (text.charAt(1) != ":" || text.length != 4) {
    // if (text.length != 3){
    console.error("Format: x:yz");
  } else {
    let left = text.charAt(0);
    let mid = text.charAt(2);
    let right = text.charAt(3);

    return `<svg class="brick-font" preserveAspectRatio="xMidYMid meet" viewBox="0 0 1600 1200">
      <image x="0px" y="0px" width="650px" height="1200px" href="brick_digits/${left}-left.png"></image>
      <image x="649px" y="0px" width="470px" height="1200px" href="brick_digits/${mid}-mid.png"></image>
      <image x="1118px" y="0px" width="480px" height="1200px" href="brick_digits/${right}-right.png"></image>
</svg>`;
  }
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
  display.innerHTML = brick_font ? textToImage(formatted) : formatted;
}

/**************************************************************
/
/           MAIN TIMER FUNCTION
/             Called several times per second by setInterval()
/             when the timer is running. The time left is always
/             worked out from the clock (performance.now()), not
/             by counting calls, so late or skipped calls don't
/             make the timer run long.
/
/*************************************************************/
function timer() {
  let prev_ms = remaining_ms;
  remaining_ms = Math.max(0, end_time - performance.now());

  if (remaining_ms <= 0) {
    console.log("timer ended");
    pause();
    count = 0;
    setClockValue(0);
    playEndSound();
    //Wait 5 seconds, then reset
    setTimeout(reset, 5000);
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
  if (passed_halfway && halfwaySoundSelected()) {
    //if halfway and 30 seconds fall on the same moment (e.g. a 60 second
    //timer), only the halfway sound plays
    playHalfwaySound();
  } else if (passed_30_secs) {
    play30SecondWarning();
  }
}

/**************************************************************
/
/           START, PAUSE, RESET, TOGGLE
/            Control when to start, pause, and reset the 
/            timer.
/
/*************************************************************/
function start() {
  console.log("Starting timer");
  //play the "start" sound effect, if applicable
  if (remaining_ms === RESET_VALUE * 1000) {
    playStartSound();
  }
  if (!isRunning) {
    isRunning = true;
    end_time = performance.now() + remaining_ms;
    counter = setInterval(timer, TICK_MS);
    startButtonText.innerHTML = "Pause";
  }
}

function pause() {
  console.log("Pausing timer");
  if (isRunning) {
    //remember exactly how much time is left, so resuming doesn't gain or lose any
    remaining_ms = Math.max(0, end_time - performance.now());
  }
  clearInterval(counter);
  startButtonText.innerHTML = "Start";
  isRunning = false;
}

function reset() {
  // location.reload();
  pause();
  console.log("Resetting timer");
  count = RESET_VALUE;
  remaining_ms = RESET_VALUE * 1000;
  setClockValue(count);
}

function toggle() {
  if (isRunning) {
    pause();
  } else {
    start();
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
/           SOUND-PLAYING FUNCTIONS
/             Play the currently-selected sound in each category.
/
/*************************************************************/
function playStartSound() {
  if (document.querySelector("#start-charge").classList.contains("active")) {
    playSound(charge_sound);
  } else if (
    document.querySelector("#start-mario").classList.contains("active")
  ) {
    playSound(mk_sound);
  }
}

function halfwaySoundSelected() {
  return !document.querySelector("#halfway-none").classList.contains("active");
}

function playHalfwaySound() {
  if (document.querySelector("#halfway-bells").classList.contains("active")) {
    playSound(church_bell_sound);
  } else if (
    document.querySelector("#halfway-ding").classList.contains("active")
  ) {
    playSound(ding_sound);
  }
}

function play30SecondWarning() {
  if (document.querySelector("#warning-laser").classList.contains("active")) {
    playSound(laser_sound);
  } else if (
    document.querySelector("#warning-bells").classList.contains("active")
  ) {
    playSound(church_bell_sound);
  }
}

function playEndSound() {
  if (document.querySelector("#end-buzzer").classList.contains("active")) {
    playSound(buzzer_sound);
  } else if (document.querySelector("#end-ding").classList.contains("active")) {
    playSound(ding_sound);
  }
}

/**************************************************************
/
/           KEY LISTENER
/             Listens for keypresses and performs the
/             appropriate actions.
/
/*************************************************************/
document.addEventListener("keypress", function (event) {
  if (event.key == " " || event.key == "Spacebar") {
    if (event.target == document.body) event.preventDefault();
    if (!document.activeElement.className.includes("timer_button")) {
      toggle();
    }
  } else if (event.key == "r") {
    reset();
  }
});

// do some initialization on page load
document.addEventListener("DOMContentLoaded", () => {
  setTimeout(() => {
    options_collapsed_width = $("#optionsCard").css("width");
  }, 250);
  $("#optionsCard").animate({ right: "1em" }, 0);

  // read font choice from local storage (if any)
  document.querySelector("#font-default").checked = false;
  document.querySelector("#font-ubuntu").checked = false;
  document.querySelector("#font-7seg").checked = false;
  document.querySelector("#font-bricks").checked = false;
  switch (getPref("font_choice")) {
    case "ubuntu-mono-bold":
      document.querySelector("#font-ubuntu").checked = true;
      break;
    case "digital-7-mono":
      document.querySelector("#font-7seg").checked = true;
      break;
    case "bricks":
      document.querySelector("#font-bricks").checked = true;
      break;
    default:
      document.querySelector("#font-default").checked = true;
      setPref("font_choice", "default");
  }
  setFont();

  // read appearance choice from local storage (if any)
  document.querySelector("#appearance-light").checked = false;
  document.querySelector("#appearance-dark").checked = false;
  let appearance_pref = getPref("appearance");
  if (appearance_pref == "light") {
    document.querySelector("#appearance-light").checked = true;
  } else if (appearance_pref == "dark") {
    document.querySelector("#appearance-dark").checked = true;
  } else {
    // if no choice in local storage, default to dark
    document.querySelector("#appearance-dark").checked = true;
    setPref("appearance", "dark");
  }
  setAppearance();

  //set program to vex if specified
  let params = new URLSearchParams(window.location.search);
  if (params.get("program") == "vex") {
    setStartTime(60);
    console.log("Loaded in VEX mode");
    setTimeout(() => {
      document.querySelector("#program-fll").classList.remove("active");
      document.querySelector("#program-vex").classList.add("active");
    }, 500);
  }

  document.querySelector("#set-custom-time").onclick = () => {
	setStartTime(Number(document.querySelector("#custom-time-value").value));
  };

  document.querySelector("#custom-time-value").onchange = () => {
	setStartTime(Number(document.querySelector("#custom-time-value").value));
  };
});

function setFont() {
  let font_choice = getPref("font_choice");
  if (font_choice == "default") {
    brick_font = false;
    document.querySelector("#timer_display").style.fontFamily = "";
  } else if (font_choice == "bricks") {
    //preload images only when the brick font is selected
    preloadImages();
    brick_font = true;
  } else {
    brick_font = false;
    document.querySelector("#timer_display").style.fontFamily = font_choice;
  }
  setClockValue(count);
}

function changeFont(newFont) {
  setPref("font_choice", newFont);
  setFont();
}

$("#options").on("show.bs.collapse", function () {
  $("#optionsCard").animate({
    width: "35em",
    "max-width": "90vw",
    right: "1em",
  });
  $("#options_button_symbol").text("\u2715");
});

$("#options").on("hide.bs.collapse", function () {
  $("#optionsCard").animate({ width: options_collapsed_width, right: "1em" });
  $("#options_button_symbol").text("\u2699\uFE0E");
});

function changeAppearance(newAppearance) {
  setPref("appearance", newAppearance);
  setAppearance();
}

function setAppearance() {
  // let darkMode = mode == 'dark';
  // let color = mode == 'dark' ? 'dark' : 'light';
  let darkMode = getPref("appearance") == "dark";
  document.querySelector("body").classList.toggle("bg-dark", darkMode);
  document.querySelector("body").classList.toggle("text-light", darkMode);
  document.querySelectorAll(".card").forEach((card) => {
    card.classList.toggle("bg-dark", darkMode);
    card.classList.toggle("border-secondary", darkMode);
    // card.classList.toggle("text-light",)
  });
}
