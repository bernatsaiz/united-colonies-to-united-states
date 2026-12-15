function saved_theme() {
  let theme = "dark";
  try {
    if (localStorage.getItem("theme") === "light") {
      theme = "light";
    }
  } catch (error) {
  }
  return theme;
}

function set_theme(theme) {
  if (theme === "light") {
    document.documentElement.dataset.theme = "light";
  } else {
    delete document.documentElement.dataset.theme;
  }
}

set_theme(saved_theme());

document.addEventListener("DOMContentLoaded", function () {
  const button = document.getElementById("theme-button");

  function update_button() {
    if (document.documentElement.dataset.theme === "light") {
      button.setAttribute("aria-label", "Switch to dark mode");
      button.title = "Dark mode";
    } else {
      button.setAttribute("aria-label", "Switch to light mode");
      button.title = "Light mode";
    }
  }
  update_button();

  function change_theme(theme) {
    set_theme(theme);
    try {
      localStorage.setItem("theme", theme);
    } catch (error) {
    }
    update_button();
    window.dispatchEvent(new Event("themechange"));
  }

  let changing = false;
  button.addEventListener("click", function () {
    if (changing) {
      return;
    }
    let theme = "light";
    if (document.documentElement.dataset.theme === "light") {
      theme = "dark";
    }
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (document.startViewTransition === undefined || reduce) {
      change_theme(theme);
      return;
    }
    changing = true;
    const transition = document.startViewTransition(function () {
      change_theme(theme);
    });
    transition.finished.then(function () {
      changing = false;
    });
  });
});
