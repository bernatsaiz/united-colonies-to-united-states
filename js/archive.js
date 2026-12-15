let data = null;
let map_data = null;
let images_data = null;
let land = null;

const south_of_panama = {
  type: "Polygon",
  coordinates: [[[-77.4, 13], [-25, 13], [-25, -60], [-95, -60], [-95, 5], [-78, 7], [-77.4, 13]]],
};
const south_america_opacity = 0.35;
let issues = [];
let number_of_issues = 0;
const newspaper_by_lccn = {};

const first_date = new Date("1770-01-01T00:00:00Z");
const last_day = 5112;
const number_of_months = 14 * 12;
const one_day = 24 * 60 * 60 * 1000;

function date_of_day(day) {
  return new Date(first_date.getTime() + day * one_day);
}

const format_date = d3.utcFormat("%-d %B %Y");
const format_number = d3.format(",");

const archive_reduce_motion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const stage = document.getElementById("stage");
const steps_box = document.getElementById("steps");
const canvas = document.getElementById("pages");
const context = canvas.getContext("2d");
const map_svg = d3.select("#map");
const labels_svg = d3.select("#labels");
const tooltip = document.getElementById("tooltip");

let screen_width = 0;
let screen_height = 0;

function whole_area() {
  return {
    left: 32,
    right: screen_width - 32,
    top: 48,
    bottom: screen_height - 24,
  };
}

let free_areas = {};

function text_box_of(step) {
  const step_box = step.getBoundingClientRect();
  let box = null;
  for (const child of step.children) {
    const child_box = child.getBoundingClientRect();
    if (box === null) {
      box = { left: child_box.left, right: child_box.right, top: child_box.top, bottom: child_box.bottom };
    } else {
      box.left = Math.min(box.left, child_box.left);
      box.right = Math.max(box.right, child_box.right);
      box.top = Math.min(box.top, child_box.top);
      box.bottom = Math.max(box.bottom, child_box.bottom);
    }
  }
  if (box === null) {
    return null;
  }
  const shift = step_box.top + (step_box.height - screen_height) / 2;
  return {
    left: box.left - step_box.left,
    right: box.right - step_box.left,
    top: box.top - shift,
    bottom: box.bottom - shift,
  };
}

function find_free_areas() {
  free_areas = {};
  const whole = whole_area();
  for (const step of document.querySelectorAll("#steps .step.view")) {
    const layout = step.dataset.layout;
    if (free_areas[layout] !== undefined) {
      continue;
    }
    const text = text_box_of(step);
    if (text === null) {
      continue;
    }
    const choices = [
      { left: text.right + 32, right: whole.right, top: whole.top, bottom: whole.bottom },
      { left: whole.left, right: whole.right, top: whole.top, bottom: text.top - 24 },
      { left: whole.left, right: whole.right, top: text.bottom + 24, bottom: whole.bottom },
    ];
    let best = whole;
    let best_size = 0;
    for (const choice of choices) {
      const width = choice.right - choice.left;
      const height = choice.bottom - choice.top;
      if (width > 0 && height > 0 && width * height > best_size) {
        best = choice;
        best_size = width * height;
      }
    }
    free_areas[layout] = best;
  }
}

function drawing_area(layout) {
  const area = free_areas[layout];
  if (area === undefined) {
    return whole_area();
  }
  return { left: area.left, right: area.right, top: area.top, bottom: area.bottom };
}

function size_canvas() {
  const box = stage.getBoundingClientRect();
  screen_width = box.width;
  screen_height = box.height;
  const pixel_ratio = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = screen_width * pixel_ratio;
  canvas.height = screen_height * pixel_ratio;
  context.setTransform(pixel_ratio, 0, 0, pixel_ratio, 0, 0);
}

function between_0_and_1(value) {
  return Math.max(0, Math.min(1, value));
}

let issue_width = 2;
let issue_height = 2.8;
let gap = 0.6;
let columns_per_month = 1;

let name_width = 290;
let smallest_row = 17;

function row_height(most_issues, columns, size, this_gap) {
  const rows_of_issues = Math.ceil(most_issues / columns);
  return Math.max(smallest_row, 4 + rows_of_issues * (size * 1.4 + this_gap));
}

function is_narrow() {
  const area = drawing_area("timeline");
  return area.right - area.left < 700;
}

const years_width = 40;
function vertical_sizes() {
  const area = drawing_area("timeline");
  return {
    column_width: (area.right - area.left - years_width) / data.newspapers.length,
    month_height: (area.bottom - area.top) / number_of_months,
  };
}

function find_issue_size() {
  if (is_narrow()) {
    find_issue_size_vertical();
    return;
  }
  name_width = 290;
  smallest_row = 17;
  if (fit_timeline(1)) {
    return;
  }
  name_width = 0;
  smallest_row = 0;
  fit_timeline(0.4);
}

function fit_timeline(smallest_size) {
  const area = drawing_area("timeline");
  const width = area.right - area.left - name_width;
  const height = area.bottom - area.top - 30;
  const month_width = width / number_of_months;

  for (let size = 8; size >= smallest_size; size = size - 0.05) {
    const this_gap = Math.max(0.5, size * 0.3);
    const columns = Math.floor(month_width / (size + this_gap));
    if (columns < 1) {
      continue;
    }
    let timeline_height = 0;
    for (const most_issues of data.most_issues_in_a_month) {
      timeline_height = timeline_height + row_height(most_issues, columns, size, this_gap);
    }
    if (timeline_height <= height) {
      issue_width = size;
      issue_height = size * 1.4;
      gap = this_gap;
      columns_per_month = columns;
      return true;
    }
  }
  return false;
}

function find_issue_size_vertical() {
  const sizes = vertical_sizes();
  for (let size = 8; size > 0.3; size = size - 0.05) {
    const this_gap = Math.max(0.3, size * 0.3);
    const columns = Math.floor((sizes.column_width - 1) / (size + this_gap));
    if (columns < 1) {
      continue;
    }
    let fits = true;
    for (const most_issues of data.most_issues_in_a_month) {
      const rows = Math.ceil(most_issues / columns);
      if (rows * (size * 1.4 + this_gap) > sizes.month_height) {
        fits = false;
      }
    }
    if (fits) {
      issue_width = size;
      issue_height = size * 1.4;
      gap = this_gap;
      columns_per_month = columns;
      return;
    }
  }
}

let seed = 11;
function random() {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
}

function make_cloud() {
  seed = 11;
  for (const issue of issues) {
    issue.cloud_across = random();
    issue.cloud_down = random();
    issue.cloud_angle = random() * 2 * Math.PI;
    issue.cloud_own = random();
    issue.cloud_speed = 0.012 + 0.02 * random();
    issue.text_fade = 1;
    issue.lit = 0;
    issue.alive = 1;
  }
}

function place_cloud() {
  for (const issue of issues) {
    issue.cloud_x = null;
    issue.cloud_y = null;
  }
}

const cards = document.querySelectorAll("#steps .step.card");
let second_card_number = 0;
let cards_seen = 0;
for (const step of document.querySelectorAll("#steps .step")) {
  if (step.classList.contains("card")) {
    cards_seen = cards_seen + 1;
  }
  if (cards_seen === 2) {
    break;
  }
  second_card_number = second_card_number + 1;
}

let cloud_strength = 1;

function text_boxes() {
  const stage_box = stage.getBoundingClientRect();
  const boxes = [];
  for (const card of cards) {
    let top = Infinity;
    let bottom = -Infinity;
    let left = Infinity;
    let right = -Infinity;
    for (const text of card.children) {
      const box = text.getBoundingClientRect();
      top = Math.min(top, box.top);
      bottom = Math.max(bottom, box.bottom);
      left = Math.min(left, box.left);
      right = Math.max(right, box.right);
    }
    if (bottom < stage_box.top - 200 || top > stage_box.bottom + 200) {
      continue;
    }
    boxes.push({
      x: (left + right) / 2 - stage_box.left,
      y: (top + bottom) / 2 - stage_box.top,
      half_width: (right - left) / 2 + 16,
      half_height: (bottom - top) / 2 + 16,
    });
  }
  return boxes;
}

function reach_of(x, y, box) {
  const u = (x - box.x) / box.half_width;
  const v = (y - box.y) / box.half_height;
  return Math.sqrt(Math.sqrt(u * u * u * u + v * v * v * v));
}

function soft_reach(x, y, box) {
  const half_height = Math.max(box.half_height, box.half_width * 0.4);
  const u = (x - box.x) / box.half_width;
  const v = (y - box.y) / half_height;
  return Math.sqrt(u * u + v * v);
}

function push_out(point, box, angle, own) {
  const reach = soft_reach(point.x, point.y, box);
  if (reach >= 4) {
    return;
  }
  const half_height = Math.max(box.half_height, box.half_width * 0.4);
  const direction = Math.atan2((point.y - box.y) / half_height, (point.x - box.x) / box.half_width);
  const edge = 1.45 + 0.8 * own * own + 0.08 * Math.sin(3 * direction + 1.3) + 0.06 * Math.sin(5 * direction + 0.4);
  const pushed = Math.sqrt(reach * reach + edge * edge);
  const kept = 1 - d3.easeCubicInOut(reach / 4);
  const new_reach = reach + (pushed - reach) * kept;
  if (reach < 0.01) {
    point.x = box.x + Math.cos(angle) * box.half_width * new_reach;
    point.y = box.y + Math.sin(angle) * half_height * new_reach;
    return;
  }
  point.x = box.x + ((point.x - box.x) / reach) * new_reach;
  point.y = box.y + ((point.y - box.y) / reach) * new_reach;
}

function cloud_joined(position) {
  return ramp(position, second_card_number + 0.6, 1.8);
}

function update_cloud(position, boxes) {
  const joined = cloud_joined(position);

  cloud_strength = 0.25 + 0.4 * ramp(position, second_card_number + 1.5, 2);
  stage.style.setProperty("--dots", (1 - joined).toFixed(3));

  let time = 0;
  if (!archive_reduce_motion) {
    time = float_time;
  }

  for (let i = 0; i < number_of_issues; i++) {
    const issue = issues[i];

    issue.appear = between_0_and_1((joined - i / number_of_issues) / 0.12);
    issue.lit = between_0_and_1(issue.appear * 2);
    issue.alive = d3.easeSinInOut(between_0_and_1(issue.appear * 2 - 1));

    const grid_x = 4 * Math.round((16 + issue.cloud_across * (screen_width - 32) - 2) / 4) + 2;
    const grid_y = 4 * Math.round((16 + issue.cloud_down * (screen_height - 32) - 2) / 4) + 2;
    const place = {
      x: grid_x - issue_width / 2,
      y: grid_y - issue_height / 2,
    };

    const current_x = Math.sin(place.y * 0.006 + time * 0.12) + 0.6 * Math.sin((place.x + place.y) * 0.004 - time * 0.08);
    const current_y = Math.sin(place.x * 0.005 - time * 0.1) + 0.6 * Math.cos((place.x - place.y) * 0.0045 + time * 0.09);
    place.x = place.x + (current_x / 1.6) * 3 * issue.alive;
    place.y = place.y + (current_y / 1.6) * 3 * issue.alive;

    for (const box of boxes) {
      push_out(place, box, issue.cloud_angle, issue.cloud_own);
    }

    if (issue.cloud_x === null || archive_reduce_motion) {
      issue.cloud_x = place.x;
      issue.cloud_y = place.y;
    } else {
      issue.cloud_x = issue.cloud_x + (place.x - issue.cloud_x) * issue.cloud_speed;
      issue.cloud_y = issue.cloud_y + (place.y - issue.cloud_y) * issue.cloud_speed;
    }

    issue.text_fade = 1;
    for (const box of boxes) {
      const reach = reach_of(issue.cloud_x, issue.cloud_y, box);
      const fade = between_0_and_1((reach - 0.85) / 0.2);
      issue.text_fade = Math.min(issue.text_fade, fade);
    }
  }
}

let month_scale = null;
let row_tops = [];

function make_timeline() {
  document.documentElement.classList.toggle("timeline-upright", is_narrow());
  if (is_narrow()) {
    make_vertical_timeline();
    return;
  }
  const area = drawing_area("timeline");

  month_scale = d3.scaleLinear()
    .domain([0, number_of_months])
    .range([area.left + name_width, area.right]);

  let total_height = 0;
  for (const most_issues of data.most_issues_in_a_month) {
    total_height = total_height + row_height(most_issues, columns_per_month, issue_width, gap);
  }
  row_tops = [];
  let y = area.top + Math.max(0, (area.bottom - area.top - 30 - total_height) / 2);
  for (const most_issues of data.most_issues_in_a_month) {
    row_tops.push(y);
    y = y + row_height(most_issues, columns_per_month, issue_width, gap);
  }
  row_tops.push(y);

  for (const issue of issues) {
    const row = newspaper_by_lccn[issue.lccn].timeline_row;
    const column_in_month = issue.place_in_month % columns_per_month;
    const row_in_month = Math.floor(issue.place_in_month / columns_per_month);
    issue.timeline_x = month_scale(issue.month) + column_in_month * (issue_width + gap);
    issue.timeline_y = row_tops[row] + 2 + row_in_month * (issue_height + gap);
  }
}

function make_vertical_timeline() {
  const area = drawing_area("timeline");
  const sizes = vertical_sizes();

  month_scale = d3.scaleLinear()
    .domain([0, number_of_months])
    .range([area.top, area.bottom]);

  for (const issue of issues) {
    const column = newspaper_by_lccn[issue.lccn].timeline_row;
    const column_in_month = issue.place_in_month % columns_per_month;
    const row_in_month = Math.floor(issue.place_in_month / columns_per_month);
    issue.timeline_x = area.left + years_width + column * sizes.column_width + column_in_month * (issue_width + gap);
    issue.timeline_y = month_scale(issue.month) + row_in_month * (issue_height + gap);
  }
}

function boxes_overlap(a, b, margin) {
  return a.left < b.left + b.width + margin &&
         b.left < a.left + a.width + margin &&
         a.top < b.top + b.height + margin &&
         b.top < a.top + a.height + margin;
}

function line_crosses_box(line, box) {
  if (Math.max(line.x1, line.x2) < box.left - 3 || Math.min(line.x1, line.x2) > box.left + box.width + 3 ||
      Math.max(line.y1, line.y2) < box.top - 3 || Math.min(line.y1, line.y2) > box.top + box.height + 3) {
    return false;
  }
  const length = Math.hypot(line.x2 - line.x1, line.y2 - line.y1);
  for (let d = 6; d < length - 2; d = d + 2) {
    const x = line.x1 + (line.x2 - line.x1) * d / length;
    const y = line.y1 + (line.y2 - line.y1) * d / length;
    if (x > box.left - 2 && x < box.left + box.width + 2 && y > box.top - 2 && y < box.top + box.height + 2) {
      return true;
    }
  }
  return false;
}

function side(ax, ay, bx, by, px, py) {
  return Math.sign((bx - ax) * (py - ay) - (by - ay) * (px - ax));
}

function lines_cross(a, b) {
  const ends_of_b_on_different_sides = side(a.x1, a.y1, a.x2, a.y2, b.x1, b.y1) !== side(a.x1, a.y1, a.x2, a.y2, b.x2, b.y2);
  const ends_of_a_on_different_sides = side(b.x1, b.y1, b.x2, b.y2, a.x1, a.y1) !== side(b.x1, b.y1, b.x2, b.y2, a.x2, a.y2);
  return ends_of_b_on_different_sides && ends_of_a_on_different_sides;
}

function distance_to_line(x, y, line) {
  const dx = line.x2 - line.x1;
  const dy = line.y2 - line.y1;
  let length_squared = dx * dx + dy * dy;
  if (length_squared === 0) {
    length_squared = 1;
  }
  let t = ((x - line.x1) * dx + (y - line.y1) * dy) / length_squared;
  t = between_0_and_1(t);
  return Math.hypot(x - (line.x1 + t * dx), y - (line.y1 + t * dy));
}

function lines_too_close(a, b) {
  if (Math.min(a.x1, a.x2) > Math.max(b.x1, b.x2) + 5 || Math.max(a.x1, a.x2) < Math.min(b.x1, b.x2) - 5 ||
      Math.min(a.y1, a.y2) > Math.max(b.y1, b.y2) + 5 || Math.max(a.y1, a.y2) < Math.min(b.y1, b.y2) - 5) {
    return false;
  }
  const length = Math.hypot(a.x2 - a.x1, a.y2 - a.y1);
  for (let d = 6; d < length - 2; d = d + 3) {
    const x = a.x1 + (a.x2 - a.x1) * d / length;
    const y = a.y1 + (a.y2 - a.y1) * d / length;
    if (distance_to_line(x, y, b) < 4) {
      return true;
    }
  }
  return false;
}

function ring_box(position) {
  return { left: position.x - 5, top: position.y - 5, width: 10, height: 10 };
}

let projection = null;
let piles = [];
let town_position = {};
let map_ready = false;

const offsets = [];
for (let distance = 0; distance < 500; distance = distance + 5) {
  let tries = 1;
  if (distance > 0) {
    tries = Math.ceil(distance / 3);
  }
  for (let t = 0; t < tries; t++) {
    const angle = (t / tries) * 2 * Math.PI;
    const westward = Math.max(0, -Math.cos(angle));
    offsets.push({
      x: Math.cos(angle) * distance,
      y: Math.sin(angle) * distance,
      cost: distance * (1 + westward),
    });
  }
}
offsets.sort((a, b) => a.cost - b.cost);

function line_to_pile(pile, left, top) {
  const inside_x = pile.town_x >= left - 2 && pile.town_x <= left + pile.width + 2;
  const inside_y = pile.town_y >= top - 2 && pile.town_y <= top + pile.height + 2;
  if (inside_x && inside_y) {
    return null;
  }
  return {
    x1: pile.town_x,
    y1: pile.town_y,
    x2: Math.max(left, Math.min(left + pile.width, pile.town_x)),
    y2: Math.max(top, Math.min(top + pile.height, pile.town_y)),
  };
}

function pile_box(pile, left, top) {
  return { left: left, top: top, width: pile.width, height: pile.height };
}
function pile_and_name_box(pile, left, top) {
  return { left: left, top: top, width: pile.box_width, height: pile.box_height };
}
function name_box(pile, left, top) {
  return { left: left + pile.width + 4, top: top, width: pile.box_width - pile.width - 4, height: pile.box_height };
}

function place_is_free_alone(pile, left, top, line, area) {
  if (left < area.left || left + pile.box_width > area.right) {
    return false;
  }
  if (top < area.top + 20 || top + pile.box_height > area.bottom - 40) {
    return false;
  }

  const box_with_name = pile_and_name_box(pile, left, top);
  for (const town of data.towns) {
    let margin = 3;
    if (town.town === pile.town) {
      margin = 8;
    }
    if (boxes_overlap(box_with_name, ring_box(town_position[town.town]), margin)) {
      return false;
    }
  }

  if (line === null) {
    return true;
  }

  if (line_crosses_box(line, name_box(pile, left, top))) {
    return false;
  }
  for (const town of data.towns) {
    if (town.town !== pile.town && line_crosses_box(line, ring_box(town_position[town.town]))) {
      return false;
    }
  }
  return true;
}

function place_is_free_among(pile, left, top, line, placed) {
  const box_with_name = pile_and_name_box(pile, left, top);
  const box = pile_box(pile, left, top);

  for (const other of placed) {
    if (boxes_overlap(box_with_name, pile_and_name_box(other, other.left, other.top), 6)) {
      return false;
    }
  }

  for (const other of placed) {
    if (other.line !== null && line_crosses_box(other.line, box)) {
      return false;
    }
  }

  if (line === null) {
    return true;
  }

  for (const other of placed) {
    if (other.line !== null && (lines_cross(line, other.line) || lines_too_close(line, other.line))) {
      return false;
    }
    if (line_crosses_box(line, pile_box(other, other.left, other.top))) {
      return false;
    }
  }
  return true;
}

function place_piles(order, area, limit) {
  const placed = [];
  let total_cost = 0;
  for (const pile of order) {
    let found = false;
    for (let k = 0; k < offsets.length; k++) {
      const offset = offsets[k];
      const left = pile.wanted_left + offset.x;
      const top = pile.wanted_top + offset.y;
      if (pile.free_alone[k] === false) {
        continue;
      }
      const line = line_to_pile(pile, left, top);
      if (pile.free_alone[k] === undefined) {
        pile.free_alone[k] = place_is_free_alone(pile, left, top, line, area);
      }
      if (pile.free_alone[k] && place_is_free_among(pile, left, top, line, placed)) {
        pile.left = left;
        pile.top = top;
        pile.line = line;
        total_cost = total_cost + offset.cost * Math.sqrt(pile.count);
        for (const other of placed) {
          if (line !== null && line_crosses_box(line, name_box(other, other.left, other.top))) {
            total_cost = total_cost + 400;
          }
          if (other.line !== null && line_crosses_box(other.line, name_box(pile, left, top))) {
            total_cost = total_cost + 400;
          }
        }
        found = true;
        break;
      }
    }
    if (!found) {
      return Infinity;
    }
    if (total_cost >= limit) {
      return Infinity;
    }
    placed.push(pile);
  }
  return total_cost;
}

function make_map(in_column) {
  const area = drawing_area("map");

  const town_points = [];
  for (const town of data.towns) {
    town_points.push([town.lon, town.lat]);
  }
  town_points.push([-83.5, 31.0]);
  town_points.push([-67.0, 47.4]);
  const whole = whole_area();
  const margin_x = screen_width * 0.06;
  const margin_y = screen_height * 0.06;
  let map_box = [[whole.left + margin_x + 100, whole.top + margin_y], [whole.right - margin_x - 100, whole.bottom - margin_y]];
  if (in_column) {
    map_box = [[whole.left + margin_x, whole.top + margin_y], [area.right - 190, whole.bottom - margin_y]];
  }
  if (in_column && is_narrow()) {
    map_box = [[area.left + 8, area.top + 40], [area.right - 150, area.bottom - 40]];
  }
  projection = d3.geoConicConformal()
    .parallels([33, 45])
    .rotate([78, 0])
    .fitExtent(map_box, { type: "MultiPoint", coordinates: town_points });

  town_position = {};
  for (const town of data.towns) {
    const point = projection([town.lon, town.lat]);
    town_position[town.town] = { x: point[0], y: point[1] };
  }

  const issues_per_town = {};
  const newspapers_of_town = {};
  for (const newspaper of data.newspapers) {
    newspapers_of_town[newspaper.town] = [];
  }
  for (const newspaper of data.newspapers) {
    newspapers_of_town[newspaper.town].push(newspaper.lccn);
  }
  for (const issue of issues) {
    if (issues_per_town[issue.town] === undefined) {
      issues_per_town[issue.town] = 0;
    }
    issues_per_town[issue.town] = issues_per_town[issue.town] + 1;
  }

  piles = [];
  for (const town of data.towns) {
    const count = issues_per_town[town.town];
    if (count === undefined) {
      continue;
    }
    const columns = Math.ceil(Math.sqrt(count * (issue_height + gap) / (issue_width + gap)));
    const rows = Math.ceil(count / columns);
    const width = Math.min(count, columns) * (issue_width + gap);
    const height = rows * (issue_height + gap);
    const label_width = (town.town + " " + format_number(count)).length * 6.5 + 4;
    const position = town_position[town.town];
    piles.push({
      town: town.town,
      count: count,
      columns: columns,
      width: width,
      height: height,
      newspapers: newspapers_of_town[town.town],
      town_x: position.x,
      town_y: position.y,
      box_width: width + 6 + label_width,
      box_height: Math.max(height, 14),
      wanted_left: position.x - width / 2,
      wanted_top: position.y - height / 2,
      line: null,
      free_alone: [],
    });
  }

  if (in_column) {
    place_piles_in_column();
  } else if (!place_piles_near_towns()) {
    return false;
  }

  for (const pile of piles) {
    let n = 0;
    for (let newspaper_number = 0; newspaper_number < pile.newspapers.length; newspaper_number++) {
      const lccn = pile.newspapers[newspaper_number];
      const newspaper_rgb = d3.rgb(newspaper_colour(newspaper_number));
      for (const issue of issues) {
        if (issue.lccn !== lccn) {
          continue;
        }
        issue.map_x = pile.left + (n % pile.columns) * (issue_width + gap);
        issue.map_y = pile.top + Math.floor(n / pile.columns) * (issue_height + gap);
        issue.rgb = newspaper_rgb;
        n = n + 1;
      }
    }
  }
  return true;
}

function place_piles_in_column() {
  const area = drawing_area("map");
  const order = piles.slice();
  order.sort((a, b) => a.town_y - b.town_y);

  let widest = 0;
  let total_height = 0;
  for (const pile of order) {
    widest = Math.max(widest, pile.box_width);
    total_height = total_height + pile.box_height;
  }
  const space = Math.max(4, (area.bottom - area.top - 40 - total_height) / (order.length - 1));
  let top = area.top + 20;
  for (const pile of order) {
    pile.left = area.right - widest;
    pile.top = top;
    pile.line = line_to_pile(pile, pile.left, pile.top);
    top = top + pile.box_height + space;
  }
}

function place_piles_near_towns() {
  const area = drawing_area("map");
  seed = 7;
  let best_order = null;
  let best_cost = Infinity;
  for (let attempt = 0; attempt < 100; attempt++) {
    const order = piles.slice();
    order.sort((a, b) => b.count - a.count);
    if (attempt > 0) {
      for (let i = order.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        const kept = order[i];
        order[i] = order[j];
        order[j] = kept;
      }
    }
    const cost = place_piles(order, area, best_cost);
    if (cost < best_cost) {
      best_cost = cost;
      best_order = order;
    }
  }

  if (best_order === null) {
    return false;
  }
  place_piles(best_order, area, Infinity);
  return true;
}

function ensure_map() {
  if (map_ready) {
    return;
  }
  const placed = make_map(is_narrow());
  if (!placed) {
    make_map(true);
  }
  draw_map();
  map_ready = true;
  placed_layout = null;
}

function place_map_when_idle() {
  if (window.requestIdleCallback !== undefined) {
    requestIdleCallback(ensure_map);
  } else {
    setTimeout(ensure_map, 1500);
  }
}

let colony_colour = "";
let paper = "";
let neutral = "";
let hover_colour = "";
let light_page = false;

const colony_of_abbreviation = {
  NH: "New Hampshire",
  MA: "Massachusetts",
  RI: "Rhode Island",
  CT: "Connecticut",
  NY: "New York",
  NJ: "New Jersey",
  PA: "Pennsylvania",
  VA: "Virginia",
  SC: "South Carolina",
};

const colonies_with_newspapers = {};

function shade(colour, lightness) {
  const hcl = d3.hcl(colour);
  hcl.l = lightness;
  if (light_page) {
    hcl.l = 100 - lightness;
  }
  hcl.c = hcl.c * 0.95;
  return hcl.formatHex();
}

let town_colour = "";

const newspaper_lightness = [74, 58, 68, 52, 71, 55, 64, 50, 61, 47];
function newspaper_colour(n) {
  return shade(colony_colour, newspaper_lightness[n % newspaper_lightness.length]);
}

function colour_of(name) {
  const short_name = name.replace(" Colony", "");
  if (!colonies_with_newspapers[short_name]) {
    return d3.interpolateLab(paper, neutral)(0.1);
  }
  return d3.interpolateLab(paper, colony_colour)(0.16);
}

let grey = null;
let cloud_colour = null;
let unseen = null;

function read_archive_colours() {
  colony_colour = ink_colour;
  paper = css_colour("--paper");
  neutral = css_colour("--map-empty");
  hover_colour = css_colour("--issue-hover");
  light_page = d3.hcl(paper).l > 50;
  town_colour = shade(colony_colour, 76);
  const issue_rgb = d3.rgb(css_colour("--issue"));
  const cloud_rgb = d3.rgb(css_colour("--issue-cloud"));
  grey = { r: issue_rgb.r, g: issue_rgb.g, b: issue_rgb.b, a: 0.6 };
  cloud_colour = { r: cloud_rgb.r, g: cloud_rgb.g, b: cloud_rgb.b, a: 0.45 };
  unseen = { r: cloud_rgb.r, g: cloud_rgb.g, b: cloud_rgb.b, a: 0 };
}
read_archive_colours();

function mix_rgba(a, b, amount) {
  return {
    r: a.r + (b.r - a.r) * amount,
    g: a.g + (b.g - a.g) * amount,
    b: a.b + (b.b - a.b) * amount,
    a: a.a + (b.a - a.a) * amount,
  };
}
const rgba_texts = new Map();
function rgba_text(colour) {
  const r = Math.round(colour.r);
  const g = Math.round(colour.g);
  const b = Math.round(colour.b);
  const a = Math.round(colour.a * 100);
  const key = ((r * 256 + g) * 256 + b) * 101 + a;
  let text = rgba_texts.get(key);
  if (text === undefined) {
    text = "rgba(" + r + "," + g + "," + b + "," + (a / 100).toFixed(2) + ")";
    rgba_texts.set(key, text);
  }
  return text;
}

function county_to_path(county) {
  let path = "";
  for (const ring of county.rings) {
    for (let i = 0; i < ring.length; i++) {
      const point = projection(ring[i]);
      if (i === 0) {
        path = path + "M";
      } else {
        path = path + "L";
      }
      path = path + point[0].toFixed(1) + "," + point[1].toFixed(1);
    }
    path = path + "Z";
  }
  return path;
}

let colony_shapes = {};

function colony_centres() {
  const sums = {};
  colony_shapes = {};
  for (const county of map_data.counties) {
    const name = county.colony.replace(" Colony", "");
    if (sums[name] === undefined) {
      sums[name] = { x: 0, y: 0, area: 0 };
      colony_shapes[name] = [];
    }
    for (const ring of county.rings) {
      const points = [];
      for (const point of ring) {
        points.push(projection(point));
      }
      colony_shapes[name].push(points);
      const area = Math.abs(d3.polygonArea(points));
      const centre = d3.polygonCentroid(points);
      sums[name].x = sums[name].x + centre[0] * area;
      sums[name].y = sums[name].y + centre[1] * area;
      sums[name].area = sums[name].area + area;
    }
  }
  const names = [];
  for (const name in sums) {
    if (sums[name].area > 400) {
      names.push({ name: name, x: sums[name].x / sums[name].area, y: sums[name].y / sums[name].area });
    }
  }
  return names;
}

function inside_colony(name, x, y) {
  for (const shape of colony_shapes[name]) {
    if (d3.polygonContains(shape, [x, y])) {
      return true;
    }
  }
  return false;
}

function move_names_away_from_piles(names) {
  const names_placed = [];
  const kept = [];
  for (const label of names) {
    const width = label.name.length * 6 + 4;
    const height = 13;
    let found = false;
    for (let distance = 0; distance < 160 && !found; distance = distance + 4) {
      let tries = 1;
      if (distance > 0) {
        tries = Math.ceil(distance / 2);
      }
      for (let t = 0; t < tries && !found; t++) {
        const angle = (t / tries) * 2 * Math.PI;
        const x = label.x + Math.cos(angle) * distance;
        const y = label.y + Math.sin(angle) * distance;
        const box = { left: x - width / 2, top: y - 10, width: width, height: height };
        let free = true;
        for (const pile of piles) {
          if (boxes_overlap(box, pile_and_name_box(pile, pile.left, pile.top), 3)) {
            free = false;
          }
          if (Math.abs(pile.town_x - x) < width / 2 + 6 && Math.abs(pile.town_y - (box.top + height / 2)) < height / 2 + 6) {
            free = false;
          }
        }
        for (const other of names_placed) {
          if (boxes_overlap(box, other, 0)) {
            free = false;
          }
        }
        if (free && !inside_colony(label.name, x, y - 4)) {
          free = false;
        }
        if (free) {
          names_placed.push(box);
          kept.push({ name: label.name, x: x, y: y });
          found = true;
        }
      }
    }
  }
  return kept;
}

function draw_map() {
  map_svg.selectAll("*").remove();
  const path = d3.geoPath(projection);

  if (land !== null) {
    const land_colour = css_colour("--map-land");
    const defs = map_svg.append("defs");
    const gradient = defs.append("radialGradient").attr("id", "map-fade");
    gradient.append("stop").attr("offset", 0.5).attr("stop-color", "white").attr("stop-opacity", 1);
    gradient.append("stop").attr("offset", 0.8).attr("stop-color", "white").attr("stop-opacity", 0.45);
    gradient.append("stop").attr("offset", 1).attr("stop-color", "white").attr("stop-opacity", 0);
    defs.append("mask").attr("id", "map-edges")
      .attr("maskUnits", "userSpaceOnUse").attr("x", 0).attr("y", 0).attr("width", screen_width).attr("height", screen_height)
      .append("rect").attr("width", screen_width).attr("height", screen_height).attr("fill", "url(#map-fade)");
    const land_layer = map_svg.append("g").attr("mask", "url(#map-edges)");
    land_layer.append("path").datum(land.rest).attr("d", path).attr("fill", land_colour).attr("opacity", 0.5);
    const south_shape = path(south_of_panama) || "";
    defs.append("clipPath").attr("id", "map-south")
      .append("path").attr("d", south_shape);
    defs.append("clipPath").attr("id", "map-north")
      .append("path").attr("d", "M-99999,-99999H99999V99999H-99999Z" + south_shape).attr("clip-rule", "evenodd");
    land_layer.append("path").datum(land.americas).attr("d", path).attr("fill", land_colour)
      .attr("clip-path", "url(#map-north)");
    land_layer.append("path").attr("class", "south-america").datum(land.americas).attr("d", path).attr("fill", land_colour)
      .attr("clip-path", "url(#map-south)").attr("opacity", south_america_opacity);
    land_layer.append("path").datum(land.lakes).attr("d", path).attr("fill", paper);
  }

  map_svg.append("g")
    .selectAll("path")
    .data(map_data.counties)
    .join("path")
    .attr("d", (county) => county_to_path(county))
    .attr("fill-rule", "evenodd")
    .attr("fill", (county) => colour_of(county.colony))
    .attr("stroke", (county) => colour_of(county.colony))
    .attr("stroke-width", 1);

  map_svg.append("path")
    .datum({ type: "MultiLineString", coordinates: map_data.borders })
    .attr("d", path)
    .attr("fill", "none")
    .attr("stroke", paper)
    .attr("stroke-width", 1.3)
    .attr("stroke-linejoin", "round");

  const names = move_names_away_from_piles(colony_centres());
  map_svg.append("g")
    .attr("class", "colony-names")
    .selectAll("text")
    .data(names)
    .join("text")
    .attr("x", (d) => d.x)
    .attr("y", (d) => d.y)
    .attr("text-anchor", "middle")
    .text((d) => d.name);
}

const printers = {
  sn84024739: "Purdie & Dixon, then Dixon & Hunter",
  sn84024741: "Rind, then Pinkney",
  sn84024742: "Purdie",
};

function newspaper_label(newspaper) {
  let title = newspaper.title.replace(/^The /, "").replace(" ,", ",");
  if (printers[newspaper.lccn] !== undefined) {
    title = title + " (" + printers[newspaper.lccn] + ")";
  }
  return title;
}

function draw_vertical_timeline_labels() {
  const area = drawing_area("timeline");
  for (let year = 1770; year <= 1784; year = year + 2) {
    labels_svg.append("text")
      .attr("x", area.left)
      .attr("y", month_scale((year - 1770) * 12) + 4)
      .text(year);
  }
  const july_1776 = month_scale(6 * 12 + 6);
  labels_svg.append("line")
    .attr("x1", area.left + years_width)
    .attr("x2", area.right)
    .attr("y1", july_1776)
    .attr("y2", july_1776)
    .attr("stroke", new_word_colour)
    .attr("stroke-dasharray", "1 3")
    .attr("opacity", 0.6);
}

function draw_timeline_labels() {
  if (is_narrow()) {
    draw_vertical_timeline_labels();
    return;
  }
  for (const newspaper of data.newspapers) {
    if (name_width === 0) {
      break;
    }
    let title = newspaper_label(newspaper);
    if (title.length > 46) {
      title = title.slice(0, 45) + "…";
    }
    labels_svg.append("text")
      .attr("class", "newspaper-name")
      .attr("x", month_scale.range()[0] - 12)
      .attr("y", row_tops[newspaper.timeline_row] + 10)
      .attr("text-anchor", "end")
      .text(title);
  }

  const year_scale = d3.scaleUtc()
    .domain([first_date, date_of_day(last_day + 1)])
    .range(month_scale.range());
  labels_svg.append("g")
    .attr("class", "axis")
    .attr("transform", "translate(0," + (row_tops[row_tops.length - 1] + 6) + ")")
    .call(d3.axisBottom(year_scale).ticks(d3.utcYear.every(1)).tickFormat(d3.utcFormat("%Y")));

  const july_1776 = month_scale(6 * 12 + 6);
  labels_svg.append("line")
    .attr("x1", july_1776)
    .attr("x2", july_1776)
    .attr("y1", row_tops[0])
    .attr("y2", row_tops[row_tops.length - 1])
    .attr("stroke", new_word_colour)
    .attr("stroke-dasharray", "1 3")
    .attr("opacity", 0.6);
}

function draw_pile_labels() {
  for (const pile of piles) {
    if (pile.line !== null) {
      labels_svg.append("line")
        .attr("x1", pile.line.x1)
        .attr("y1", pile.line.y1)
        .attr("x2", pile.line.x2)
        .attr("y2", pile.line.y2)
        .attr("stroke", town_colour)
        .attr("stroke-width", 0.7)
        .attr("opacity", 0.8);
      labels_svg.append("circle")
        .attr("cx", pile.town_x)
        .attr("cy", pile.town_y)
        .attr("r", 2.8)
        .attr("fill", paper)
        .attr("stroke", town_colour)
        .attr("stroke-width", 1.1);
    }
    const label = labels_svg.append("text")
      .attr("class", "town")
      .attr("x", pile.left + pile.width + 8)
      .attr("y", pile.top + 9)
      .style("fill", town_colour)
      .text(pile.town + " ");
    label.append("tspan")
      .attr("class", "count")
      .text(format_number(pile.count));
  }
}

let labels_view = null;

let labels_timer = null;
function draw_labels(view) {
  labels_view = view;
  clearTimeout(labels_timer);
  labels_svg.classed("on", false);
  if (view !== 1 && view !== 2) {
    labels_timer = setTimeout(() => {
      if (labels_view === view) {
        labels_svg.selectAll("*").remove();
      }
    }, 700);
    return;
  }
  labels_timer = setTimeout(() => {
    if (labels_view !== view) {
      return;
    }
    labels_svg.selectAll("*").remove();
    if (view === 1) {
      draw_timeline_labels();
    }
    if (view === 2) {
      draw_pile_labels();
    }
    labels_svg.classed("on", true);
  }, 150);
}

function scroll_position() {
  const top = steps_box.getBoundingClientRect().top;
  return (window.innerHeight * 0.5 - top) / window.innerHeight;
}

const layout_numbers = { cloud: -1, block: 0, timeline: 1, map: 2 };
const step_layouts = [];
for (const step of document.querySelectorAll("#steps .step")) {
  step_layouts.push(layout_numbers[step.dataset.layout]);
}

function ramp(position, middle, width) {
  return between_0_and_1((position - (middle - width / 2)) / width);
}
function layout_at(position) {
  let layout = step_layouts[0];
  for (let k = 1; k < step_layouts.length; k++) {
    const change = step_layouts[k] - step_layouts[k - 1];
    if (change === 0) {
      continue;
    }
    let width = 0.8;
    let middle = k;
    if (step_layouts[k - 1] === 1 && step_layouts[k] === 2) {
      middle = k + 0.1;
    }
    layout = layout + change * ramp(position, middle, width);
  }
  if (archive_reduce_motion) {
    layout = Math.round(layout);
  }
  return layout;
}

function x_of(issue, layout) {
  if (layout <= 0) {
    return issue.cloud_x;
  }
  if (layout === 1) {
    return issue.timeline_x;
  }
  return issue.map_x;
}
function y_of(issue, layout) {
  if (layout <= 0) {
    return issue.cloud_y;
  }
  if (layout === 1) {
    return issue.timeline_y;
  }
  return issue.map_y;
}

let shown_layout = -1;
let float_time = 0;
let placed_layout = null;
let issues_changed = true;
let placed_unseen = false;

function place_issues(position) {
  const layout = layout_at(position);
  shown_layout = layout;

  const unseen = layout < 0 && cloud_joined(position) === 0;
  if (unseen && placed_unseen) {
    issues_changed = false;
    return;
  }
  placed_unseen = unseen;

  if (layout > 1 && !map_ready) {
    ensure_map();
  }
  if (layout < 1) {
    update_cloud(position, text_boxes());
  }

  issues_changed = layout < 1 || layout !== placed_layout;
  if (issues_changed) {
    place_every_issue(layout);
    placed_layout = layout;
  }

  map_svg.style("opacity", between_0_and_1(layout - 1));
  const map_step = step_layouts.indexOf(2);
  const fading = between_0_and_1((position - (map_step + 0.5)) / (step_layouts.length - 0.5 - (map_step + 0.5)));
  map_svg.select(".south-america").attr("opacity", south_america_opacity * (1 - fading));

  let still_at = null;
  if (Math.abs(layout - Math.round(layout)) < 0.001) {
    still_at = Math.round(layout);
  }
  if (still_at !== labels_view) {
    draw_labels(still_at);
    make_finder(still_at);
  }
}

function place_every_issue(layout) {
  let from = Math.floor(layout);
  if (from === 2) {
    from = 1;
  }
  const progress = layout - from;

  let colour_before = null;
  let fill_before = "";

  for (let i = 0; i < number_of_issues; i++) {
    const issue = issues[i];

    let delay = (i / number_of_issues) * 0.5;
    let stretch = 0.5;
    if (from === 0) {
      delay = ((i * 0.618) % 1) * 0.25;
      stretch = 0.6 + ((i * 0.381) % 1) * 0.15;
      stretch = Math.min(stretch, 1 - delay);
    }
    let moved = d3.easeCubicInOut(between_0_and_1((progress - delay) / stretch));
    if (from === 0) {
      moved = d3.easeSinInOut(between_0_and_1((progress - delay) / stretch));
    }
    issue.x = x_of(issue, from) + (x_of(issue, from + 1) - x_of(issue, from)) * moved;
    issue.y = y_of(issue, from) + (y_of(issue, from + 1) - y_of(issue, from)) * moved;

    if (from === 0 && moved > 0 && moved < 1) {
      const bend = Math.sin(moved * Math.PI) * 60 * (((i * 0.7548) % 1) - 0.5);
      const dx = x_of(issue, 1) - x_of(issue, 0);
      const dy = y_of(issue, 1) - y_of(issue, 0);
      const length = Math.max(1, Math.hypot(dx, dy));
      issue.x = issue.x - (dy / length) * bend;
      issue.y = issue.y + (dx / length) * bend;
    }

    let float_weight = 0;
    if (layout < 0) {
      float_weight = 1;
    } else if (layout < 1) {
      float_weight = 1 - layout;
    }
    float_weight = float_weight * issue.alive;
    if (float_weight > 0 && !archive_reduce_motion) {
      const phase = i * 2.399;
      issue.x = issue.x + Math.sin(float_time * 0.25 + phase) * 0.7 * float_weight;
      issue.y = issue.y + Math.cos(float_time * 0.2 + phase * 1.3) * 0.7 * float_weight;
    }

    let colour = grey;
    if (from === -1) {
      colour = mix_rgba(cloud_colour, grey, moved);
    }
    if (from <= 0) {
      let strength = issue.lit * cloud_strength * issue.text_fade;
      if (from === 0) {
        strength = strength + (1 - strength) * moved;
      }
      colour = mix_rgba(unseen, colour, strength);
    }
    if (from === 1 && moved > 0) {
      const own = { r: issue.rgb.r, g: issue.rgb.g, b: issue.rgb.b, a: 1 };
      colour = mix_rgba(grey, own, moved);
    }
    if (colour_before === null || colour.r !== colour_before.r || colour.g !== colour_before.g ||
        colour.b !== colour_before.b || colour.a !== colour_before.a) {
      colour_before = colour;
      fill_before = rgba_text(colour);
    }
    issue.fill = fill_before;
    issue.opacity = colour.a;

    let size = 1;
    if (from <= 0) {
      size = issue.alive;
    }
    if (from === 0) {
      size = issue.alive + (1 - issue.alive) * moved;
    }
    issue.draw_width = 1.2 + (issue_width - 1.2) * size;
    issue.draw_height = 1.2 + (issue_height - 1.2) * size;
  }
}

let issue_under_mouse = null;

function draw_issues() {
  context.clearRect(0, 0, screen_width, screen_height);
  let colour_set = null;
  for (const issue of issues) {
    if (issue.opacity === 0) {
      continue;
    }
    let colour = issue.fill;
    if (labels_view === 2 && issue_under_mouse !== null && issue.lccn === issue_under_mouse.lccn) {
      colour = hover_colour;
    }
    if (colour !== colour_set) {
      context.fillStyle = colour;
      colour_set = colour;
    }
    const left = issue.x + (issue_width - issue.draw_width) / 2;
    const top = issue.y + (issue_height - issue.draw_height) / 2;
    context.fillRect(left, top, issue.draw_width, issue.draw_height);
  }

  if (issue_under_mouse !== null) {
    context.strokeStyle = ink_colour;
    context.lineWidth = 1;
    context.strokeRect(issue_under_mouse.x - 2, issue_under_mouse.y - 2, issue_width + 4, issue_height + 4);
  }
}

let target_position = 0;
let shown_position = 0;
let following = false;

function stage_is_near() {
  const box = stage.getBoundingClientRect();
  return box.bottom > -window.innerHeight && box.top < 2 * window.innerHeight;
}

function follow_scroll() {
  const distance = target_position - shown_position;
  if (Math.abs(distance) < 0.0005 || archive_reduce_motion) {
    shown_position = target_position;
  } else {
    shown_position = shown_position + distance * 0.2;
  }
  if (stage_is_near()) {
    place_issues(shown_position);
    if (issues_changed) {
      draw_issues();
    }
  }
  if (shown_position !== target_position) {
    requestAnimationFrame(follow_scroll);
  } else {
    following = false;
  }
}

const touch_screen = window.matchMedia("(pointer: coarse)").matches;
let float_frame = 0;

function float_loop(time) {
  float_frame = float_frame + 1;
  if (touch_screen && float_frame % 2 === 1) {
    requestAnimationFrame(float_loop);
    return;
  }
  float_time = time / 1000;
  const cloud_on_screen = shown_layout < 1;
  const box = steps_box.getBoundingClientRect();
  const archive_on_screen = box.top < window.innerHeight && box.bottom > 0;
  if (!following && cloud_on_screen && archive_on_screen && !archive_reduce_motion) {
    place_issues(shown_position);
    if (issues_changed) {
      draw_issues();
    }
  }
  requestAnimationFrame(float_loop);
}
requestAnimationFrame(float_loop);

function on_scroll() {
  target_position = scroll_position();
  if (!following) {
    following = true;
    requestAnimationFrame(follow_scroll);
  }
}

let finder = null;

function make_finder(layout) {
  finder = null;
  issue_under_mouse = null;
  tooltip.hidden = true;
  if (layout === null || layout < 1) {
    return;
  }
  finder = d3.quadtree()
    .x((issue) => issue.x + issue_width / 2)
    .y((issue) => issue.y + issue_height / 2)
    .addAll(issues);
}

function issue_at_mouse(event) {
  if (finder === null) {
    return null;
  }
  const box = canvas.getBoundingClientRect();
  const issue = finder.find(event.clientX - box.left, event.clientY - box.top, 5);
  if (issue === undefined) {
    return null;
  }
  return issue;
}

function describe_newspaper(issue) {
  const newspaper = newspaper_by_lccn[issue.lccn];
  let count = 0;
  for (const other of issues) {
    if (other.lccn === issue.lccn) {
      count = count + 1;
    }
  }
  let years = newspaper.first_issue.slice(0, 4);
  if (newspaper.last_issue.slice(0, 4) !== years) {
    years = years + "–" + newspaper.last_issue.slice(0, 4);
  }
  return "<b>" + newspaper.title + "</b><br>" + newspaper.town + " · " + format_number(count) + " issues · " + years +
         "<br><span class='hint'>this issue: " + format_date(date_of_day(issue.day)) + " · click to see its pages</span>";
}

canvas.addEventListener("mousemove", (event) => {
  const issue = issue_at_mouse(event);
  if (issue !== issue_under_mouse) {
    issue_under_mouse = issue;
    draw_issues();
  }
  if (issue === null) {
    tooltip.hidden = true;
    canvas.style.cursor = "default";
    return;
  }
  const newspaper = newspaper_by_lccn[issue.lccn];
  if (labels_view === 2) {
    tooltip.innerHTML = describe_newspaper(issue);
  } else {
    tooltip.innerHTML = "<b>" + newspaper.title + "</b><br>" + issue.town + " · " + format_date(date_of_day(issue.day)) +
                        " · " + issue.number_of_pages + " pages";
  }
  tooltip.innerHTML = tooltip.innerHTML + '<span class="tip-hint">Click to see its pages</span>';
  const box = stage.getBoundingClientRect();
  tooltip.style.left = Math.min(event.clientX - box.left + 12, screen_width - 270) + "px";
  tooltip.style.top = event.clientY - box.top + 12 + "px";
  tooltip.hidden = false;
  canvas.style.cursor = "pointer";
});

canvas.addEventListener("mouseleave", () => {
  tooltip.hidden = true;
  issue_under_mouse = null;
  draw_issues();
});

const shortest_loading = 1500;
const slow_after = 10000;
const placeholder_pages = [];
for (let number = 1; number <= 10; number++) {
  placeholder_pages.push("media/pages/page_" + String(number).padStart(2, "0") + ".jpg");
}

function open_viewer(issue) {
  const newspaper = newspaper_by_lccn[issue.lccn];
  const pages = images_data.issues[issue.number];
  const date = format_date(date_of_day(issue.day));
  document.getElementById("viewer-meta").innerHTML =
    "<strong>" + newspaper.title + "</strong>" + issue.town + " · " + date + " · " + issue.number_of_pages + " pages";

  const notice = document.createElement("span");
  notice.className = "viewer-notice";
  notice.setAttribute("role", "status");
  document.getElementById("viewer-meta").appendChild(notice);
  const number_of_images = pages.images.length;
  let images_waiting = number_of_images;
  let images_failed = 0;
  let is_slow = false;

  function write_notice() {
    if (images_waiting === number_of_images && is_slow) {
      notice.textContent = "Still loading: the image request has not returned anything yet.";
    } else if (images_waiting > 0 && is_slow) {
      notice.textContent = "Still loading: the request for " + images_waiting + " of the " + number_of_images +
                           " images has not returned anything yet.";
    } else if (images_waiting > 0) {
      notice.textContent = "Loading images…";
    } else if (images_failed === number_of_images) {
      notice.textContent = "The image request returned nothing. Close this issue and open it again to retry.";
    } else if (images_failed > 0) {
      notice.textContent = "The request for " + images_failed + " of the " + number_of_images +
                           " images returned nothing. Close this issue and open it again to retry.";
    } else {
      notice.textContent = "Click a page to open it larger in a new tab.";
    }
  }
  write_notice();

  setTimeout(() => {
    is_slow = true;
    write_notice();
  }, slow_after);

  const opened_at = performance.now();

  d3.shuffle(placeholder_pages);

  const pages_box = document.getElementById("viewer-pages");
  pages_box.innerHTML = "";
  for (let i = 0; i < pages.images.length; i++) {
    const image_link = images_data.image_server + pages.images[i];
    const link_to_page = document.createElement("a");
    link_to_page.href = image_link + "/full/pct:50/0/default.jpg";
    link_to_page.target = "_blank";
    link_to_page.rel = "noopener";
    const frame = document.createElement("span");
    frame.className = "page-frame loading";
    const caption = document.createElement("span");
    caption.textContent = "page " + pages.page_numbers[i];

    const placeholder = document.createElement("img");
    placeholder.className = "placeholder";
    placeholder.src = placeholder_pages[i % placeholder_pages.length];
    placeholder.alt = "";

    const real_page = document.createElement("img");
    real_page.className = "real-page";
    real_page.alt = newspaper.title + ", " + date + ", page " + pages.page_numbers[i];
    real_page.onload = () => {
      const time_loading = performance.now() - opened_at;
      setTimeout(() => {
        frame.style.aspectRatio = real_page.naturalWidth + " / " + real_page.naturalHeight;
        frame.classList.remove("loading");
        real_page.classList.add("arrived");
        images_waiting = images_waiting - 1;
        write_notice();
      }, Math.max(0, shortest_loading - time_loading));
    };
    real_page.onerror = () => {
      frame.classList.remove("loading");
      frame.classList.add("failed");
      caption.textContent = "page " + pages.page_numbers[i] + " · no image";
      images_waiting = images_waiting - 1;
      images_failed = images_failed + 1;
      write_notice();
    };
    real_page.src = image_link + "/full/pct:12.5/0/default.jpg";

    frame.appendChild(placeholder);
    frame.appendChild(real_page);
    link_to_page.appendChild(frame);
    link_to_page.appendChild(caption);
    pages_box.appendChild(link_to_page);
  }
  pages_box.style.setProperty("--per-row", Math.min(pages.images.length, 4));
  document.getElementById("viewer").hidden = false;
}

canvas.addEventListener("click", (event) => {
  const issue = issue_at_mouse(event);
  if (issue === null) {
    return;
  }
  if (images_data === null) {
    d3.json("data/images.json").then((loaded) => {
      images_data = loaded;
      open_viewer(issue);
    });
  } else {
    open_viewer(issue);
  }
});

function close_viewer() {
  document.getElementById("viewer").hidden = true;
}
document.getElementById("viewer-close").addEventListener("click", close_viewer);
document.getElementById("viewer").addEventListener("click", (event) => {
  if (event.target.id === "viewer") {
    close_viewer();
  }
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    close_viewer();
  }
});

function make_layouts() {
  size_canvas();
  find_free_areas();
  find_issue_size();
  place_cloud();
  make_timeline();
  map_ready = false;
  labels_view = undefined;
  placed_layout = null;
}

Promise.all([d3.json("data/archive.json"), d3.json("data/map.json")]).then((loaded) => {
  data = loaded[0];
  map_data = loaded[1];
  issues = data.issues;
  number_of_issues = issues.length;
  for (let i = 0; i < number_of_issues; i++) {
    issues[i].number = i;
  }
  for (const newspaper of data.newspapers) {
    newspaper_by_lccn[newspaper.lccn] = newspaper;
  }
  for (const town of data.towns) {
    const colony = colony_of_abbreviation[town.state];
    colonies_with_newspapers[colony] = true;
  }

  make_cloud();
  make_layouts();
  on_scroll();
  window.addEventListener("scroll", on_scroll, { passive: true });

  document.fonts.ready.then(() => {
    window.dispatchEvent(new Event("resize"));
  });

  Promise.all([d3.json("data/land.json"), d3.json("data/lakes.json")]).then((loaded) => {
    const land_file = loaded[0];
    land = {
      americas: topojson.feature(land_file, land_file.objects.americas).geometry,
      rest: topojson.feature(land_file, land_file.objects.islands).geometry,
      lakes: loaded[1],
    };
    if (map_ready) {
      draw_map();
    }
  });
});

window.addEventListener("themechange", () => {
  read_archive_colours();
  if (data === null) {
    return;
  }
  map_ready = false;
  labels_view = undefined;
  placed_layout = null;
  placed_unseen = false;
  if (shown_layout > 0.5) {
    ensure_map();
  } else {
    place_map_when_idle();
  }
  place_issues(shown_position);
  draw_issues();
});

let archive_resize_timer = null;
window.addEventListener("resize", () => {
  clearTimeout(archive_resize_timer);
  archive_resize_timer = setTimeout(() => {
    make_layouts();
    placed_unseen = false;
    if (shown_layout > 0.5) {
      ensure_map();
    } else {
      place_map_when_idle();
    }
    place_issues(shown_position);
    draw_issues();
  }, 250);
});
