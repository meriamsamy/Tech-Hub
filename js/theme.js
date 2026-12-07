// Light / Dark theme for all pages

function applyTheme(theme) {
    document.body.classList.remove("dark-theme", "light-theme");
    document.body.classList.add(`${theme}-theme`);
}

// Apply the saved theme as soon as the page opens (dark by default)
applyTheme(localStorage.getItem("theme") || "dark");

// The navbar is loaded later with fetch, so we listen on the whole document
document.addEventListener("click", (event) => {
    if (!event.target.closest("#theme-toggle")) return;

    const newTheme = document.body.classList.contains("dark-theme") ? "light" : "dark";

    applyTheme(newTheme);
    localStorage.setItem("theme", newTheme);
});
