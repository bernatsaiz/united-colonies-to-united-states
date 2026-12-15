const hero = document.getElementById("hero");
const hero_frame = document.getElementById("hero-frame");
const hero_film = document.getElementById("hero-film");
const hero_video = document.getElementById("hero-video");
const tint_multiply = document.getElementById("hero-tint-multiply");
const tint_screen = document.getElementById("hero-tint-screen");
const replay = document.getElementById("hero-replay");
const reduce_motion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const phrase_left = 0.2775;
const phrase_right = 0.6756;
const phrase_height = 0.0593;
const united_states_seconds = 4.2;

let copy = "large";
if (Math.max(window.innerWidth, window.innerHeight) < 1000) {
  copy = "small";
}

const hero_title = hero.querySelector(".hero-title");

function read_variable(name) {
  return getComputedStyle(hero).getPropertyValue(name).trim();
}

const settings = {};
let zoom_now = 1;
let phrase_place = "";

function read_settings() {
  settings.width = hero.clientWidth;
  settings.height = hero.clientHeight;
  settings.margin = parseFloat(read_variable("--focus-margin")) || 0;
  settings.focus_x = parseFloat(read_variable("--focus-x")) / 100;
  settings.focus_y = parseFloat(read_variable("--focus-y")) / 100;
  settings.follow_title = read_variable("--focus-follow-title") === "1";
  settings.push = parseFloat(read_variable("--focus-push"));
  settings.zoom_start = parseFloat(read_variable("--zoom-start"));
  settings.zoom_end = parseFloat(read_variable("--zoom-end"));
  const base_side = Math.max(settings.width, settings.height);
  settings.base_side = base_side;
  hero_frame.style.width = base_side + "px";
  hero_frame.style.height = base_side + "px";
}

function frame_video() {
  const width = settings.width;
  const height = settings.height;
  const zoom = Math.max(1, zoom_now);
  const margin = settings.margin;

  const side = settings.base_side * zoom;
  const box_width = (phrase_right - phrase_left) * side;
  const box_height = phrase_height * side;

  let focus_x = settings.focus_x;
  let focus_y = settings.focus_y;
  if (settings.follow_title) {
    const hero_box = hero.getBoundingClientRect();
    const text = document.createRange();
    text.selectNodeContents(hero_title.querySelector("h1"));
    const lines_box = text.getBoundingClientRect();
    const title_box = hero_title.getBoundingClientRect();
    const title_x = (lines_box.left + lines_box.width / 2 - hero_box.left) / width;
    const title_y = (title_box.top + title_box.height / 2 - hero_box.top) / height;
    const push = settings.push;
    focus_x = 0.5 + (0.5 - title_x) * push;
    focus_y = 0.5 + (0.5 - title_y) * push;
  }

  let middle_x = focus_x * width;
  let middle_y = focus_y * height;
  if (box_width + 2 * margin < width) {
    middle_x = Math.min(width - margin - box_width / 2, Math.max(margin + box_width / 2, middle_x));
  } else {
    middle_x = width / 2;
  }
  if (box_height + 2 * margin < height) {
    middle_y = Math.min(height - margin - box_height / 2, Math.max(margin + box_height / 2, middle_y));
  } else {
    middle_y = height / 2;
  }

  const box_middle = (phrase_left + phrase_right) / 2;
  let left = middle_x - box_middle * side;
  let top = middle_y - 0.5 * side;

  left = Math.min(0, Math.max(width - side, left));
  top = Math.min(0, Math.max(height - side, top));

  hero_frame.style.transform = "translate(" + left + "px, " + top + "px) scale(" + zoom + ")";

  const phrase_x = Math.round(left + box_middle * side) + "px";
  const phrase_y = Math.round(top + 0.5 * side) + "px";
  if (phrase_x + " " + phrase_y !== phrase_place) {
    phrase_place = phrase_x + " " + phrase_y;
    hero.style.setProperty("--phrase-x", phrase_x);
    hero.style.setProperty("--phrase-y", phrase_y);
  }

  if (box_width > width || box_height > height) {
    console.warn("hero: the phrase is wider than the screen with the zoom " + zoom);
  }
}

function read_colour(value) {
  const probe = document.createElement("span");
  probe.style.color = value;
  probe.style.display = "none";
  document.body.appendChild(probe);
  const numbers = getComputedStyle(probe).color.match(/[\d.]+/g);
  probe.remove();
  return [Number(numbers[0]), Number(numbers[1]), Number(numbers[2])];
}

function mix(a, b, amount) {
  const result = [];
  for (let i = 0; i < 3; i++) {
    result.push(a[i] + (b[i] - a[i]) * amount);
  }
  return result;
}

function as_css(colour) {
  return "rgb(" + Math.round(colour[0]) + ", " + Math.round(colour[1]) + ", " + Math.round(colour[2]) + ")";
}

let side_now = "";

function colour_video(side) {
  side_now = side;
  const tint = read_variable("--tint");
  let dark;
  let light;

  if (tint === "original") {
    hero_film.classList.remove("inverted");
    dark = read_colour(read_variable("--original-ink"));
    light = read_colour(read_variable("--original-paper"));
  } else if (tint === "sides-on-paper") {
    hero_film.classList.remove("inverted");
    light = read_colour("var(--paper)");
    dark = read_colour("var(--ink)");
    const strength = parseFloat(read_variable("--tint-strength"));
    dark = mix(dark, read_colour("var(--" + side + ")"), strength);
  } else {
    hero_film.classList.add("inverted");
    dark = read_colour("var(--paper)");
    light = read_colour("var(--ink)");
    if (tint === "sides") {
      const strength = parseFloat(read_variable("--tint-strength"));
      light = mix(light, read_colour("var(--" + side + ")"), strength);
    }
  }

  const step = [];
  for (let i = 0; i < 3; i++) {
    step.push(Math.max(0, light[i] - dark[i]) / (255 - dark[i]) * 255);
  }
  tint_screen.style.backgroundColor = as_css(dark);
  tint_multiply.style.backgroundColor = as_css(step);
}

window.addEventListener("themechange", function () {
  if (side_now !== "") {
    colour_video(side_now);
  }
});

function follow_time(time) {
  let side = "old";
  if (time >= united_states_seconds - 0.017) {
    side = "new";
  }
  if (side !== side_now) {
    colour_video(side);
  }
}

function watch_frames(now, frame) {
  follow_time(frame.mediaTime);
  if (!hero_video.paused && !hero_video.ended) {
    hero_video.requestVideoFrameCallback(watch_frames);
  }
}

const breath = 1200;
let breath_over = false;
let asked = false;
let started = false;

function set_zoom() {
  let share = 0;
  if (hero_video.duration > 0) {
    share = hero_video.currentTime / hero_video.duration;
  }
  if (hero_video.ended || reduce_motion) {
    share = 1;
  }
  const eased = 0.5 - 0.5 * Math.cos(Math.PI * share);
  zoom_now = settings.zoom_start + (settings.zoom_end - settings.zoom_start) * eased;
}

function follow_zoom() {
  set_zoom();
  frame_video();
  if (!hero_video.paused && !hero_video.ended) {
    requestAnimationFrame(follow_zoom);
  }
}

function open_hero() {
  hero.classList.add("open");
}

function start_video() {
  if (started || !breath_over || !asked) {
    return;
  }
  started = true;
  hero_video.play().catch(function () {
    replay.hidden = false;
    open_hero();
  });
  setTimeout(open_hero, 9000);
}

read_settings();
set_zoom();
frame_video();

if (reduce_motion) {
  hero_video.poster = hero_video.dataset[copy + "End"];
  hero.classList.add("still");
  colour_video("new");
  open_hero();
} else {
  hero_video.poster = hero_video.dataset[copy + "Start"];
  hero_video.src = hero_video.dataset[copy];
  colour_video("old");

  hero_video.addEventListener("play", function () {
    requestAnimationFrame(follow_zoom);
    if ("requestVideoFrameCallback" in hero_video) {
      hero_video.requestVideoFrameCallback(watch_frames);
    }
  });
  if (!("requestVideoFrameCallback" in hero_video)) {
    hero_video.addEventListener("timeupdate", function () {
      follow_time(hero_video.currentTime);
    });
  }

  hero_video.addEventListener("ended", function () {
    follow_zoom();
    hero.classList.add("ended");
    replay.hidden = false;
    setTimeout(open_hero, 700);
  });

  replay.addEventListener("click", function () {
    replay.hidden = true;
    hero.classList.remove("ended");
    hero.classList.remove("open");
    hero_video.currentTime = 0;
    colour_video("old");
    set_zoom();
    hero_video.play();
  });

  setTimeout(function () {
    breath_over = true;
    start_video();
  }, breath);
  const kinds = ["pointermove", "touchstart", "wheel", "scroll", "keydown"];
  for (const kind of kinds) {
    window.addEventListener(kind, function () {
      asked = true;
      start_video();
    }, { once: true, passive: true });
  }
}

document.fonts.ready.then(function () {
  read_settings();
  frame_video();
});

let waiting = false;
window.addEventListener("resize", function () {
  if (waiting) {
    return;
  }
  waiting = true;
  requestAnimationFrame(function () {
    waiting = false;
    read_settings();
    set_zoom();
    frame_video();
  });
});

let leave_waiting = false;
function update_leave() {
  leave_waiting = false;
  const box = hero.getBoundingClientRect();
  let leave = -box.top / box.height;
  if (leave < 0) {
    leave = 0;
  }
  if (leave > 1) {
    leave = 1;
  }
  hero.style.setProperty("--leave", leave.toFixed(3));
}
window.addEventListener("scroll", function () {
  if (leave_waiting) {
    return;
  }
  leave_waiting = true;
  requestAnimationFrame(update_leave);
}, { passive: true });
update_leave();

const menu_button = document.getElementById("menu-button");
const menu_panel = document.getElementById("menu-panel");
const menu_close = document.getElementById("menu-close");

function open_menu() {
  menu_panel.hidden = false;
  menu_button.setAttribute("aria-expanded", "true");
  menu_close.focus();
}

function close_menu() {
  menu_panel.hidden = true;
  menu_button.setAttribute("aria-expanded", "false");
}

menu_button.addEventListener("click", open_menu);
menu_close.addEventListener("click", function () {
  close_menu();
  menu_button.focus();
});
for (const link of menu_panel.querySelectorAll("a")) {
  link.addEventListener("click", close_menu);
}
document.addEventListener("keydown", function (event) {
  if (event.key === "Escape" && !menu_panel.hidden) {
    close_menu();
    menu_button.focus();
  }
});
