let merritt_data = null;
let merritt_months = [];
let quotes_data = null;

const average_window = 1;

function moving_average(values) {
  const averaged = [];
  for (let i = 0; i < values.length; i++) {
    let total = 0;
    let count = 0;
    for (let j = i - average_window; j <= i + average_window; j++) {
      if (j >= 0 && j < values.length && values[j] !== null) {
        total = total + values[j];
        count = count + 1;
      }
    }
    if (count > 0) {
      averaged.push(total / count);
    } else {
      averaged.push(null);
    }
  }
  return averaged;
}

function quote_near(word, month_index) {
  if (quotes_data === null || quotes_data[word] === undefined) {
    return null;
  }
  for (const step of [0, -1, 1, -2, 2]) {
    const i = month_index + step;
    if (i >= 0 && i < merritt_data.months.length) {
      const quote = quotes_data[word][merritt_data.months[i]];
      if (quote !== undefined) {
        return quote;
      }
    }
  }
  return null;
}

function side_words(kind, groups) {
  const words = [];
  for (const term of merritt_data.terms) {
    if (term.kind === kind && term.term !== "country" && groups.includes(term.group)) {
      words.push({ name: term.term, total: d3.sum(merritt_data.month[term.term]) });
    }
  }
  words.sort((a, b) => b.total - a.total);
  const names = [];
  for (const word of words) {
    if (word.total > 0) {
      names.push(word.name);
    }
  }
  return names;
}

// Adapted from Mike Bostock, "Difference Chart", Observable, https://observablehq.com/@d3/difference-chart
let clip_counter = 0;

function draw_difference(container_id, old_word, new_word, old_key, new_key) {
  const container = d3.select("#" + container_id);
  container.selectAll("*").remove();

  const old_values = moving_average(merritt_data.month[old_key]);
  const new_values = moving_average(merritt_data.month[new_key]);

  const width = container.node().clientWidth;
  const height = base_height();
  const margin = base_margin(width);
  margin.right = 16;

  const svg = container.append("svg")
    .attr("viewBox", [0, 0, width, height])
    .attr("height", height);

  const x = base_x(width, margin);
  let highest = 0.0001;
  for (let i = 0; i < merritt_months.length; i++) {
    highest = Math.max(highest, old_values[i], new_values[i]);
  }
  const y = d3.scaleLinear()
    .domain([0, highest])
    .nice()
    .range([height - margin.bottom, margin.top]);

  draw_grid(svg, y, width, margin);
  draw_base(svg, x, width, height, margin);

  const area_above = d3.area()
    .curve(d3.curveMonotoneX)
    .x((value, i) => x(merritt_months[i]))
    .y0(0)
    .y1((value) => y(value));
  const area_below = d3.area()
    .curve(d3.curveMonotoneX)
    .x((value, i) => x(merritt_months[i]))
    .y0(height)
    .y1((value) => y(value));

  clip_counter = clip_counter + 1;
  const above_new = "above-new-" + clip_counter;
  const below_new = "below-new-" + clip_counter;
  const defs = svg.append("defs");
  defs.append("clipPath")
    .attr("id", above_new)
    .append("path")
    .attr("d", area_above(new_values));
  defs.append("clipPath")
    .attr("id", below_new)
    .append("path")
    .attr("d", area_below(new_values));

  svg.append("path")
    .attr("class", "gap")
    .attr("fill", old_word_colour)
    .attr("clip-path", "url(#" + above_new + ")")
    .attr("d", area_below(old_values));
  svg.append("path")
    .attr("class", "gap")
    .attr("fill", new_word_colour)
    .attr("clip-path", "url(#" + below_new + ")")
    .attr("d", area_above(old_values));

  const make_line = d3.line()
    .curve(d3.curveMonotoneX)
    .x((value, i) => x(merritt_months[i]))
    .y((value) => y(value));
  svg.append("path")
    .attr("class", "month-line")
    .attr("stroke", old_word_colour)
    .attr("d", make_line(old_values));
  svg.append("path")
    .attr("class", "month-line")
    .attr("stroke", new_word_colour)
    .attr("d", make_line(new_values));

  const kind = container.node().dataset.kind;
  let side_names = "";
  if (kind !== undefined) {
    side_names = "<div class='tip-source'>British names: " + side_words(kind, [1, 2, 3]).join(", ") + "</div>" +
                 "<div class='tip-source'>American names: " + side_words(kind, [4, 5]).join(", ") + "</div>";
  }

  const guide = svg.append("line")
    .attr("class", "guide")
    .attr("y1", margin.top)
    .attr("y2", height - margin.bottom)
    .style("opacity", 0);
  const dots = svg.append("g");

  const hover_area = svg.append("rect")
    .attr("x", margin.left)
    .attr("y", margin.top)
    .attr("width", width - margin.left - margin.right)
    .attr("height", height - margin.top - margin.bottom)
    .attr("fill", "transparent")
    .on("mousemove", (event) => {
      const i = d3.bisectCenter(merritt_months, x.invert(d3.pointer(event)[0]));
      guide
        .attr("x1", x(merritt_months[i]))
        .attr("x2", x(merritt_months[i]))
        .style("opacity", 0.4);
      dots.selectAll("*").remove();
      dots.append("circle")
        .attr("cx", x(merritt_months[i]))
        .attr("cy", y(old_values[i]))
        .attr("r", 4)
        .attr("fill", old_word_colour);
      dots.append("circle")
        .attr("cx", x(merritt_months[i]))
        .attr("cy", y(new_values[i]))
        .attr("r", 4)
        .attr("fill", new_word_colour);

      let winner = new_word;
      let winner_colour = new_word_colour;
      if (old_values[i] > new_values[i]) {
        winner = old_word;
        winner_colour = old_word_colour;
      }
      let html = "<b>" + format_month(merritt_months[i]) + "</b>";
      html = html + "<div><i style='background:" + old_word_colour + "'></i>" + old_word + ": " + format_percent(old_values[i]) + " of the texts</div>";
      html = html + "<div><i style='background:" + new_word_colour + "'></i>" + new_word + ": " + format_percent(new_values[i]) + " of the texts</div>";
      html = html + side_names;
      const quote = quote_near(winner, i);
      if (old_values[i] + new_values[i] > 0 && quote !== null) {
        html = html + "<p class='tip-quote' style='border-color:" + winner_colour + "'>“" + quote.text + "”</p>";
        html = html + "<div class='tip-source'>" + format_month(new Date(quote.date + "T00:00:00")) + " · " + quote.newspaper + "</div>";
      }
      show_tooltip(event, html);
    })
    .on("mouseleave", () => {
      guide.style("opacity", 0);
      dots.selectAll("*").remove();
      hide_tooltip();
    });

  svg.selectAll(".grid-label, .event-name").raise();
  hover_area.raise();
}

function draw_all_tugs() {
  for (const chart of document.querySelectorAll(".tug-chart")) {
    let old_key = "pair: " + chart.dataset.old;
    let new_key = "pair: " + chart.dataset.new;
    if (chart.dataset.oldKey !== undefined) {
      old_key = chart.dataset.oldKey;
      new_key = chart.dataset.newKey;
    }
    draw_difference(chart.id, chart.dataset.old, chart.dataset.new, old_key, new_key);
  }
}

Promise.all([d3.json("data/merritt.json"), d3.json("data/quotes.json")]).then((loaded) => {
  merritt_data = loaded[0];
  quotes_data = loaded[1];
  merritt_months = [];
  for (const month of merritt_data.months) {
    merritt_months.push(new Date(month + "-01T00:00:00"));
  }
  draw_all_tugs();
});

window.addEventListener("themechange", () => {
  if (merritt_data !== null) {
    draw_all_tugs();
  }
});

let merritt_resize_timer = null;
window.addEventListener("resize", () => {
  clearTimeout(merritt_resize_timer);
  merritt_resize_timer = setTimeout(() => {
    if (merritt_data !== null) {
      draw_all_tugs();
    }
  }, 250);
});
