// Load navbar and footer, then fix their paths (this page is inside /pages)
async function loadPart(containerId, path) {
    const response = await fetch(path);
    if (!response.ok) return;

    const container = document.getElementById(containerId);
    container.innerHTML = await response.text();

    container.querySelectorAll("a").forEach((link) => {
        const href = link.getAttribute("href");
        if (href.startsWith("pages/") || href === "index.html") {
            link.setAttribute("href", "../" + href);
        }
    });

    container.querySelectorAll("img").forEach((img) => {
        img.setAttribute("src", "../" + img.getAttribute("src"));
    });
}

loadPart("header", "../components/navbar.html");
loadPart("footer", "../components/footer.html");
