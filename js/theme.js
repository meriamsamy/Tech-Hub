// Light / Dark theme for all pages

function updateThemeIcons(theme) {
    document.querySelectorAll("[data-dark-src][data-light-src]").forEach(icon => {
        icon.src = theme === "dark"
            ? icon.dataset.darkSrc
            : icon.dataset.lightSrc;
    });
}

function applyTheme(theme) {
    document.body.classList.remove("dark-theme", "light-theme");
    document.body.classList.add(`${theme}-theme`);

    updateThemeIcons(theme);
}

// Apply the saved theme as soon as the page opens
applyTheme(localStorage.getItem("theme") || "dark");

// The navbar is loaded later with fetch
document.addEventListener("click", (event) => {
    if (!event.target.closest("#theme-toggle")) return;

    const newTheme = document.body.classList.contains("dark-theme")
        ? "light"
        : "dark";

    applyTheme(newTheme);
    localStorage.setItem("theme", newTheme);
});