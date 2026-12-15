// Load navbar and footer, then fix their paths
// This page is inside /pages

async function loadPart(containerId, path) {
    const container = document.getElementById(containerId);

    if (!container) return;

    try {
        const response = await fetch(path);

        if (!response.ok) {
            throw new Error(`Failed to load ${path}`);
        }

        container.innerHTML = await response.text();

        // Fix image paths without duplicating ../
        container.querySelectorAll("img").forEach((img) => {
            const src = img.getAttribute("src");

            if (src && !src.startsWith("../") &&
                !src.startsWith("http") &&
                !src.startsWith("data:")) {
                img.setAttribute("src", "../" + src);
            }

            // Fix theme image paths too
            ["data-dark-src", "data-light-src"].forEach(attribute => {
                const value = img.getAttribute(attribute);

                if (value && !value.startsWith("../") &&
                    !value.startsWith("http")) {
                    img.setAttribute(attribute, "../" + value);
                }
            });
        });

    } catch (error) {
        console.error(error);
    }
}

async function initializePage() {
    await Promise.all([
        loadPart("header", "../components/navbar.html"),
        loadPart("footer", "../components/footer.html")
    ]);

    // Apply the saved theme after loading navbar and footer
    const savedTheme = localStorage.getItem("theme") || "dark";
    applyTheme(savedTheme);
}

initializePage();