const search_colours = [];
function read_search_colours() {
  search_colours.length = 0;
  for (let n = 1; n <= 6; n++) {
    search_colours.push(css_colour("--search-" + n));
  }
}
read_search_colours();

let search_data = null;
const words_of_letter = {};
const letter_files = {};
let searched_words = ["independence"];

const search_form = document.getElementById("search-form");
const search_input = document.getElementById("search-input");
const search_button = search_form.querySelector("button");
const suggestions = document.getElementById("suggestions");
const chips = document.getElementById("chips");
const search_message = document.getElementById("search-message");

function has_file(letter) {
  return letter >= "a" && letter <= "z";
}

function load_letter(letter) {
  if (!has_file(letter)) {
    return Promise.resolve();
  }
  if (letter_files[letter] === undefined) {
    letter_files[letter] = d3.json("data/search/" + letter + ".json").then((loaded) => {
      if (search_data === null) {
        search_data = {};
      }
      for (const word in loaded) {
        search_data[word] = loaded[word];
      }
      words_of_letter[letter] = Object.keys(loaded);
    }).catch(() => {
      letter_files[letter] = undefined;
    });
  }
  return letter_files[letter];
}

function show_suggestions() {
  const typed = search_input.value.trim().toLowerCase();
  suggestions.innerHTML = "";
  if (typed.length < 2) {
    return;
  }
  const words = words_of_letter[typed[0]];
  if (words === undefined) {
    return;
  }
  let found = 0;
  for (const word of words) {
    if (word.startsWith(typed)) {
      const option = document.createElement("option");
      option.value = word;
      suggestions.appendChild(option);
      found = found + 1;
      if (found === 12) {
        break;
      }
    }
  }
}

search_input.addEventListener("input", () => {
  show_suggestions();
  const typed = search_input.value.trim().toLowerCase();
  if (typed.length > 0 && has_file(typed[0]) && words_of_letter[typed[0]] === undefined) {
    load_letter(typed[0]).then(show_suggestions);
  }
});

search_form.addEventListener("submit", (event) => {
  event.preventDefault();
  const word = search_input.value.trim().toLowerCase();
  search_message.textContent = "";

  if (word === "") {
    return;
  }
  if (word.includes(" ")) {
    search_message.textContent = "One word at a time: phrases are not searchable yet";
    return;
  }
  load_letter(word[0]).then(() => {
    add_word(word);
  });
});

function add_word(word) {
  const words = words_of_letter[word[0]];
  if (has_file(word[0]) && words === undefined) {
    search_message.textContent = "The words could not be loaded: try again";
  } else if (words === undefined || !words.includes(word)) {
    search_message.textContent = "“" + word + "” appears in fewer than 50 texts of 1770–1783, or not at all";
  } else if (searched_words.includes(word)) {
    search_message.textContent = "“" + word + "” is already on the chart";
  } else if (searched_words.length >= search_colours.length) {
    search_message.textContent = "At most " + search_colours.length + " words: remove one first";
  } else {
    searched_words.push(word);
    search_input.value = "";
    suggestions.innerHTML = "";
    draw_search();
  }
}

function draw_search() {
  chips.innerHTML = "";
  const search_lines = [];

  for (let i = 0; i < searched_words.length; i++) {
    const word = searched_words[i];
    const colour = search_colours[i];

    const counts = search_data[word];
    const shares = [];
    for (let month = 0; month < counts.length; month++) {
      shares.push(counts[month] / words_data.blocks_per_month[month]);
    }
    search_lines.push({ name: word, colour: colour, values: shares, counts: counts });

    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "chip";
    chip.style.color = colour;
    chip.title = "Remove " + word;
    chip.innerHTML = word + " <span aria-hidden='true'>×</span>";
    chip.addEventListener("click", () => {
      const kept = [];
      for (const other of searched_words) {
        if (other !== word) {
          kept.push(other);
        }
      }
      searched_words = kept;
      draw_search();
    });
    chips.appendChild(chip);
  }

  draw_chart("chart-search", search_lines);
}

const search_loader = new IntersectionObserver((entries) => {
  if (!entries[0].isIntersecting) {
    return;
  }
  search_loader.disconnect();
  Promise.all([words_ready, load_letter(searched_words[0][0])]).then(() => {
    if (search_data === null) {
      return;
    }
    search_input.disabled = false;
    search_button.disabled = false;
    draw_search();
  });
}, { rootMargin: "200% 0px" });
search_loader.observe(document.getElementById("search"));

window.addEventListener("themechange", () => {
  read_search_colours();
  if (search_data !== null) {
    draw_search();
  }
});

let search_resize_timer = null;
window.addEventListener("resize", () => {
  clearTimeout(search_resize_timer);
  search_resize_timer = setTimeout(() => {
    if (search_data !== null) {
      draw_search();
    }
  }, 250);
});
