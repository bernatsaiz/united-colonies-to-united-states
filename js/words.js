const page_style = getComputedStyle(document.documentElement);
function css_colour(name) {
  return page_style.getPropertyValue(name).trim();
}
let old_word_colour = "";
let new_word_colour = "";
let ink_colour = "";
function read_word_colours() {
  old_word_colour = css_colour("--old");
  new_word_colour = css_colour("--new");
  ink_colour = css_colour("--ink");
}
read_word_colours();
window.addEventListener("themechange", read_word_colours);

const format_percent = d3.format(".2~%");
const format_axis = d3.format(".1~%");
const format_count = d3.format(",");
const format_month = d3.timeFormat("%B %Y");

let words_data = null;
let months = [];

const word_tooltip = document.getElementById("word-tooltip");

function show_tooltip(event, html) {
  word_tooltip.innerHTML = html;
  word_tooltip.hidden = false;
  word_tooltip.style.left = "0px";
  let left = Math.min(event.clientX + 16, window.innerWidth - word_tooltip.offsetWidth - 12);
  if (left < 12) {
    left = 12;
  }
  word_tooltip.style.left = left + "px";
  word_tooltip.style.top = (event.clientY + 16) + "px";
}

function hide_tooltip() {
  word_tooltip.hidden = true;
}

const base_start = new Date("1770-01-01T00:00:00");
const base_end = new Date("1783-12-01T00:00:00");
const declaration_day = new Date("1776-07-04T00:00:00");

function base_height() {
  return Math.round(Math.min(320, Math.max(260, window.innerHeight * 0.45), window.innerHeight * 0.75));
}

function base_margin(width) {
  let right = 160;
  if (width < 600) {
    right = 104;
  }
  return { top: 44, right: right, bottom: 28, left: 8 };
}

function base_x(width, margin) {
  return d3.scaleTime().domain([base_start, base_end]).range([margin.left, width - margin.right]);
}

function draw_grid(svg, y, width, margin) {
  const ticks = y.ticks(4);
  for (let i = 0; i < ticks.length; i++) {
    svg.append("line")
      .attr("class", "grid-line")
      .attr("x1", margin.left)
      .attr("x2", width - margin.right)
      .attr("y1", y(ticks[i]))
      .attr("y2", y(ticks[i]));
    let label = format_axis(ticks[i]);
    if (i === ticks.length - 1) {
      label = label + " of the month’s texts";
    }
    if (ticks[i] > 0) {
      svg.append("text")
        .attr("class", "grid-label")
        .attr("x", margin.left)
        .attr("y", y(ticks[i]) - 6)
        .text(label);
    }
  }
}

function draw_base(svg, x, width, height, margin) {
  let years_between_ticks = 1;
  if (width < 700) {
    years_between_ticks = 2;
  }
  svg.append("g")
    .attr("class", "axis")
    .attr("transform", "translate(0," + (height - margin.bottom) + ")")
    .call(d3.axisBottom(x).ticks(d3.timeYear.every(years_between_ticks)).tickFormat(d3.timeFormat("%Y")).tickSizeOuter(0));

  let declaration_name = "Declaration of Independence, 4 July 1776";
  if (width < 600) {
    declaration_name = "Declaration, July 1776";
  }
  svg.append("line")
    .attr("class", "event-line")
    .attr("x1", x(declaration_day))
    .attr("x2", x(declaration_day))
    .attr("y1", margin.top - 26)
    .attr("y2", height - margin.bottom);
  svg.append("text")
    .attr("class", "event-name")
    .attr("x", x(declaration_day) + 6)
    .attr("y", margin.top - 14)
    .text(declaration_name);
}

function draw_chart(container_id, lines) {
  const container = d3.select("#" + container_id);
  container.selectAll("*").remove();

  const width = container.node().clientWidth;
  const height = base_height();
  const margin = base_margin(width);
  if (width < 600) {
    margin.right = 16;
  }

  const svg = container.append("svg")
    .attr("viewBox", [0, 0, width, height])
    .attr("height", height);

  const x = base_x(width, margin);

  let highest_value = 0.01;
  for (const line of lines) {
    highest_value = Math.max(highest_value, d3.max(line.values));
  }
  const y = d3.scaleLinear()
    .domain([0, highest_value])
    .nice()
    .range([height - margin.bottom, margin.top]);

  draw_grid(svg, y, width, margin);
  draw_base(svg, x, width, height, margin);

  if (lines.length === 0) {
    svg.append("text")
      .attr("class", "empty")
      .attr("x", (margin.left + width - margin.right) / 2)
      .attr("y", height / 2)
      .attr("text-anchor", "middle")
      .text("Search a word to see its curve");
    return;
  }

  const make_line = d3.line()
    .x((value, i) => x(months[i]))
    .y((value) => y(value))
    .curve(d3.curveMonotoneX);
  for (const line of lines) {
    svg.append("path")
      .attr("class", "month-line")
      .attr("stroke", line.colour)
      .attr("d", make_line(line.values));
  }

  const names = [];
  for (const line of lines) {
    names.push({ line: line, y: y(line.values[line.values.length - 1]) });
  }
  names.sort((a, b) => a.y - b.y);
  for (let i = 1; i < names.length; i++) {
    if (names[i].y - names[i - 1].y < 16) {
      names[i].y = names[i - 1].y + 16;
    }
  }
  let next_name_x = margin.left;
  for (let i = 0; i < names.length; i++) {
    const name = svg.append("text")
      .attr("class", "line-name")
      .attr("fill", names[i].line.colour)
      .text(names[i].line.name);
    if (width < 600) {
      name.attr("x", next_name_x).attr("y", 14);
      next_name_x = next_name_x + name.node().getComputedTextLength() + 16;
    } else {
      name.attr("x", width - margin.right + 8).attr("y", names[i].y + 4);
    }
  }

  const guide = svg.append("line")
    .attr("class", "guide")
    .attr("y1", margin.top)
    .attr("y2", height - margin.bottom)
    .style("opacity", 0);
  const dots = svg.append("g");

  svg.append("rect")
    .attr("x", margin.left)
    .attr("y", margin.top)
    .attr("width", width - margin.left - margin.right)
    .attr("height", height - margin.top - margin.bottom)
    .attr("fill", "transparent")
    .on("mousemove", (event) => {
      const mouse_x = d3.pointer(event)[0];
      const i = d3.bisectCenter(months, x.invert(mouse_x));

      guide
        .attr("x1", x(months[i]))
        .attr("x2", x(months[i]))
        .style("opacity", 0.4);

      dots.selectAll("*").remove();
      let html = "<b>" + format_month(months[i]) + "</b>";
      for (const line of lines) {
        dots.append("circle")
          .attr("class", "dot")
          .attr("cx", x(months[i]))
          .attr("cy", y(line.values[i]))
          .attr("r", 4)
          .attr("fill", line.colour);
        html = html + "<div><i style='background:" + line.colour + "'></i>" + line.name + ": " + format_percent(line.values[i]);
        html = html + " (" + format_count(line.counts[i]) + " of " + format_count(words_data.blocks_per_month[i]) + " texts)";
        html = html + "</div>";
      }
      show_tooltip(event, html);
    })
    .on("mouseleave", () => {
      guide.style("opacity", 0);
      dots.selectAll("*").remove();
      hide_tooltip();
    });
}

const words_ready = d3.json("data/words.json").then((loaded) => {
  words_data = loaded;
  months = [];
  for (const month of words_data.months) {
    months.push(new Date(month + "-01T00:00:00"));
  }
});
