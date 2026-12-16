// landing page components.js
// ---------- Latest Paper & Latest Model cards ----------

const API_BASE = "http://localhost:5000/api";

// Only these two lines should change if the models endpoint ends up different.
const LATEST_PAPER_URL = `${API_BASE}/papers?category=all&page=1&limit=1&sortBy=submittedDate&sortOrder=descending`;
const LATEST_MODEL_URL = `${API_BASE}/models?limit=1&sortBy=createdAt&sortOrder=descending`;

function setText(id, value) {
    const el = document.getElementById(id);
    if (el) el.textContent = value ?? "";
}

function shorten(text, max = 170) {
    if (!text) return "";
    return text.length > max ? text.slice(0, max).trim() + "…" : text;
}

function formatDate(value) {
    if (!value) return "";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    return date.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
}

// Fills one card. `prefix` is "latest-paper" or "latest-model".
function fillLatestCard(prefix, item) {
    setText(`${prefix}-title`, item.title);
    setText(`${prefix}-meta`, item.meta);
    setText(`${prefix}-date`, item.date);
    setText(`${prefix}-text`, shorten(item.text));

    const link = document.getElementById(`${prefix}-link`);
    if (link) {
        if (item.url) {
            link.href = item.url;
            link.hidden = false;
        } else {
            link.hidden = true;
        }
    }
}

function showCardMessage(prefix, title, text = "") {
    fillLatestCard(prefix, { title, meta: "", date: "", text, url: null });
}

// Reads the first item no matter how the backend wraps the list.
function extractFirst(result) {
    if (Array.isArray(result)) return result[0];
    const list = result?.data ?? result?.models ?? result?.items;
    return Array.isArray(list) ? list[0] : null;
}

// ----- Paper -----
function normalizePaper(p) {
    const authors = Array.isArray(p.authors)
        ? p.authors.slice(0, 3).join(", ")
        : (p.authors || "");

    const openAlexUrl = p.openalexId
        ? `https://openalex.org/${p.openalexId}`
        : null;

    return {
        title: p.title || "Untitled paper",
        meta: [p.primaryCategory, authors].filter(Boolean).join(" · "),
        date: formatDate(p.publishedDate) || (p.year ? String(p.year) : ""),
        text: p.abstract || "No abstract available.",
        url: openAlexUrl
    };
}

async function loadLatestPaper() {
    try {
        const response = await fetch(LATEST_PAPER_URL);
        if (!response.ok) throw new Error(`Status ${response.status}`);

        const paper = extractFirst(await response.json());
        if (!paper) return showCardMessage("latest-paper", "No papers yet", "Check back soon.");

        fillLatestCard("latest-paper", normalizePaper(paper));
    } catch (error) {
        console.error("Latest paper failed:", error);
        showCardMessage("latest-paper", "Couldn't load the latest paper", "Please try again later.");
    }
}

// ----- Model -----
function normalizeModel(m) {
    const id = m.modelId || m.id;
    return {
        title: m.name || id || "Untitled model",
        meta: [m.pipeline_tag || m.task || m.category, m.author || m.organization || m.owner]
            .filter(Boolean).join(" · "),
        date: formatDate(m.createdAt || m.lastModified || m.updatedAt),
        text: m.description || m.summary || "No description available.",
        url: m.url || m.link || (id ? `https://huggingface.co/${id}` : null)
    };
}

async function loadLatestModel() {
    try {
        const response = await fetch(LATEST_MODEL_URL);

        // 501 = the models API isn't built yet (current server.js placeholder)
        if (response.status === 501) {
            return showCardMessage("latest-model", "Coming soon", "The newest AI models will show up here.");
        }
        if (!response.ok) throw new Error(`Status ${response.status}`);

        const model = extractFirst(await response.json());
        if (!model) return showCardMessage("latest-model", "Coming soon", "The newest AI models will show up here.");

        fillLatestCard("latest-model", normalizeModel(model));
    } catch (error) {
        console.error("Latest model failed:", error);
        showCardMessage("latest-model", "Couldn't load the latest model", "Please try again later.");
    }
}


async function loadComponent(containerId, componentPath) {
    const container = document.getElementById(containerId);
    if (!container) return;

    try {
        const response = await fetch(componentPath);
        if (!response.ok) throw new Error(`Failed to load ${componentPath}`);
        container.innerHTML = await response.text();
    } catch (error) {
        console.error(error);
    }
}

function initFaqAccordion() {
    const entries = document.querySelectorAll(".faq-entry");
    if (!entries.length) return;

    function setOpen(entry, isOpen) {
        entry.classList.toggle("open", isOpen);
        entry.querySelector(".faq-question-row").setAttribute("aria-expanded", String(isOpen));
    }

    entries.forEach((entry) => {
        const row = entry.querySelector(".faq-question-row");

        function toggle() {
            const wasOpen = entry.classList.contains("open");
            entries.forEach((e) => setOpen(e, false));   // close all
            if (!wasOpen) setOpen(entry, true);           // reopen only if it was closed
        }

        row.addEventListener("click", toggle);
        row.addEventListener("keydown", (event) => {
            if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                toggle();
            }
        });
    });
}

function initTestimonialsSwap() {
    const page = document.querySelector(".landing-page");
    const prevBtn = document.querySelector(".testimonial-navigation-previous");
    const nextBtn = document.querySelector(".testimonial-navigation-next");
    const dots = document.querySelectorAll(".testimonial-pagination > div");

    if (!page || !prevBtn || !nextBtn || dots.length !== 2) return;

    let swapped = false;

    function render() {
        page.classList.toggle("testimonials-swapped", swapped);

        dots.forEach((dot, i) => {
            const isActive = i === (swapped ? 1 : 0);
            dot.className = isActive
                ? "testimonial-pagination-active"
                : "testimonial-pagination-dot";
        });
    }

    function toggle() {
        swapped = !swapped;
        render();
    }

    prevBtn.addEventListener("click", toggle);
    nextBtn.addEventListener("click", toggle);

    dots.forEach((dot, i) => {
        dot.addEventListener("click", () => {
            swapped = i === 1;
            render();
        });
    });

    render();
}

function initExploreMoreSlider() {
    const section = document.querySelector(".explore-more-section");
    const primaryImg = document.querySelector(".explore-more-image-primary");
    const secondaryImg = document.querySelector(".explore-more-image-secondary");
    const tertiaryImg = document.querySelector(".explore-more-image-tertiary");
    const titleText = document.querySelector(".explore-more-title-text");
    const linkEl = document.querySelector(".explore-more-link");
    const indicator = document.querySelector(".explore-more-indicator");

    if (!section || !primaryImg || !secondaryImg || !tertiaryImg || !indicator) {
        return;
    }

    const slides = [
        {
            title: "Discoveries",
            link: "Explore<br/>What's Next",
            left: "../assets/img/img-papers.png",
            center: "../assets/img/img-discoveries.png",
            right: "../assets/img/img-ai.png",
            indicatorX: 648
        },
        {
            title: "AI Models",
            link: "Browse<br/>All Models",
            left: "../assets/img/img-discoveries.png",
            center: "../assets/img/img-ai.png",
            right: "../assets/img/img-papers.png",
            indicatorX: 760
        },
        {
            title: "Papers",
            link: "Read<br/>Latest Papers",
            left: "../assets/img/img-ai.png",
            center: "../assets/img/img-papers.png",
            right: "../assets/img/img-discoveries.png",
            indicatorX: 875
        }
    ];

    let activeIndex = 0;
    let pointerStartX = null;

    function updateView(index) {
        const current = slides[index];

        tertiaryImg.src = current.left;
        secondaryImg.src = current.center;
        primaryImg.src = current.right;

        if (titleText) {
            titleText.textContent = current.title;
        }

        if (linkEl) {
            linkEl.innerHTML = current.link;
        }

        indicator.style.left = `${current.indicatorX}px`;
    }

    function nextSlide() {
        activeIndex = (activeIndex + 1) % slides.length;
        updateView(activeIndex);
    }

    function prevSlide() {
        activeIndex = (activeIndex - 1 + slides.length) % slides.length;
        updateView(activeIndex);
    }

    secondaryImg.style.cursor = "pointer";
    secondaryImg.addEventListener("click", nextSlide);

    section.addEventListener("pointerdown", (event) => {
        pointerStartX = event.clientX;
    });

    section.addEventListener("pointerup", (event) => {
        if (pointerStartX === null) return;

        const diffX = event.clientX - pointerStartX;
        pointerStartX = null;

        if (diffX < -40) {
            nextSlide();
        } else if (diffX > 40) {
            prevSlide();
        }
    });

    updateView(activeIndex);
}

document.addEventListener("DOMContentLoaded", async () => {
    await Promise.all([
        loadComponent("navbar-container", "../components/navbar.html"),
        loadComponent("footer-container", "../components/footer.html")
    ]);

    // Apply the saved theme to the newly loaded navbar and footer icons
    if (typeof applyTheme === "function") {
        applyTheme(localStorage.getItem("theme") || "dark");
    }

    try {
        if (typeof initializeThemeToggle === "function") {
            initializeThemeToggle();
        }
    } catch (e) {
        console.warn("Theme toggle not initialized:", e);
    }

    // Scroll to Why Choose Us Section
    const scrollDownBtn = document.getElementById("scroll-down-btn");
    const targetSection = document.getElementById("why-choose-us");

    if (scrollDownBtn && targetSection) {
        scrollDownBtn.addEventListener("click", () => {
            targetSection.scrollIntoView({
                behavior: "smooth",
                block: "start"
            });
        });
    } else {
        console.warn("Scroll button or target section not found!");
    }

    initExploreMoreSlider();
    initTestimonialsSwap();
    initFaqAccordion();
    loadLatestPaper();
    loadLatestModel();
});
