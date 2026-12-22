// landing page components.js

// =====================================================
// Latest Paper & Latest Model Cards
// =====================================================

const API_BASE = window.TECHHUB_CONFIG ? window.TECHHUB_CONFIG.API_BASE_URL : "http://localhost:5000/api";

// Only these two lines should change if the models endpoint ends up different.
const LATEST_PAPER_URL = `${API_BASE}/papers?category=all&page=1&limit=1&sortBy=submittedDate&sortOrder=descending`;
const LATEST_MODEL_URL = `${API_BASE}/models?limit=1&sortBy=createdAt&sortOrder=descending`;


// =====================================================
// General Helper Functions
// =====================================================

function setText(id, value) {
    const el = document.getElementById(id);

    if (el) {
        el.textContent = value ?? "";
    }
}


function shorten(text, max = 170) {
    if (!text) return "";

    return text.length > max
        ? text.slice(0, max).trim() + "…"
        : text;
}


function formatDate(value) {
    if (!value) return "";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "";

    return date.toLocaleDateString("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric"
    });
}

// =====================================================
// Scroll To Top
// =====================================================

function initScrollToTop() {

    const scrollToTopBtn = document.getElementById("scroll-down-btn");

    if (!scrollToTopBtn) return;

    scrollToTopBtn.addEventListener("click", () => {

        window.scrollTo({
            top: 0,
            behavior: "smooth"
        });

    });
}

// =====================================================
// Latest Cards Functions
// =====================================================

// Fills one card.
// prefix is "latest-paper" or "latest-model".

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
        }

        else {
            link.hidden = true;
        }
    }
}


function showCardMessage(prefix, title, text = "") {

    fillLatestCard(prefix, {
        title,
        meta: "",
        date: "",
        text,
        url: null
    });
}


// Reads the first item no matter how the backend wraps the list.

function extractFirst(result) {

    if (Array.isArray(result)) {
        return result[0];
    }

    const list = result?.data ?? result?.models ?? result?.items;

    return Array.isArray(list) ? list[0] : null;
}


// =====================================================
// Latest Paper
// =====================================================

function normalizePaper(p) {

    const authors = Array.isArray(p.authors)
        ? p.authors.slice(0, 3).join(", ")
        : (p.authors || "");

    const openAlexUrl = p.openalexId
        ? `https://openalex.org/${p.openalexId}`
        : null;

    return {

        title: p.title || "Untitled paper",

        meta: [
            p.primaryCategory,
            authors
        ].filter(Boolean).join(" · "),

        date: formatDate(p.publishedDate) || (p.year ? String(p.year) : ""),

        text: p.abstract || "No abstract available.",

        url: openAlexUrl
    };
}


async function loadLatestPaper() {

    try {

        const response = await fetch(LATEST_PAPER_URL);

        if (!response.ok) {
            throw new Error(`Status ${response.status}`);
        }

        const paper = extractFirst(await response.json());

        if (!paper) {
            return showCardMessage(
                "latest-paper",
                "No papers yet",
                "Check back soon."
            );
        }

        fillLatestCard("latest-paper", normalizePaper(paper));

    }

    catch (error) {

        console.error("Latest paper failed:", error);

        showCardMessage(
            "latest-paper",
            "Couldn't load the latest paper",
            "Please try again later."
        );
    }
}


// =====================================================
// Latest AI Model
// =====================================================

function normalizeModel(m) {

    const id = m.modelId || m.id;

    return {

        title: m.name || id || "Untitled model",

        meta: [
            m.pipeline_tag || m.task || m.category,
            m.author || m.organization || m.owner
        ].filter(Boolean).join(" · "),

        date: formatDate(
            m.createdAt || m.lastModified || m.updatedAt
        ),

        text: m.description || m.summary || "No description available.",

        url: m.url || m.link || (
            id ? `https://huggingface.co/${id}` : null
        )
    };
}


async function loadLatestModel() {

    try {

        const response = await fetch(LATEST_MODEL_URL);

        // 501 = the models API isn't built yet.
        if (response.status === 501) {

            return showCardMessage(
                "latest-model",
                "Coming soon",
                "The newest AI models will show up here."
            );
        }

        if (!response.ok) {
            throw new Error(`Status ${response.status}`);
        }

        const model = extractFirst(await response.json());

        if (!model) {

            return showCardMessage(
                "latest-model",
                "Coming soon",
                "The newest AI models will show up here."
            );
        }

        fillLatestCard("latest-model", normalizeModel(model));

    }

    catch (error) {

        console.error("Latest model failed:", error);

        showCardMessage(
            "latest-model",
            "Couldn't load the latest model",
            "Please try again later."
        );
    }
}


// =====================================================
// Load Shared Components
// =====================================================

async function loadComponent(containerId, componentPath) {

    const container = document.getElementById(containerId);

    if (!container) return;
    // If another loader (navbar.js) already filled this container, skip.
    if (container.querySelector(".header-wrapper") || container.querySelector(".footer")) return;
    if (container.dataset.navbarLoaded === "true" || container.dataset.navbarLoading === "true") return;

    try {

        const response = await fetch(componentPath);

        if (!response.ok) {
            throw new Error(`Failed to load ${componentPath}`);
        }

        container.innerHTML = await response.text();

    }

    catch (error) {

        console.error(error);
    }
}

// =====================================================
// Authentication & Navbar
// =====================================================

function getAuthToken() {
    return localStorage.getItem("token");
}


// Update Navbar and CTA buttons according to login state.
function updateAuthUI() {

    const authButton = document.getElementById("navbar-auth-action");

    const isLoggedIn = Boolean(getAuthToken());


    // Update Navbar button.
    if (authButton) {

        const buttonText = authButton.querySelector("span");

        if (isLoggedIn) {

            if (buttonText) {
                buttonText.textContent = "Log Out";
            }

            authButton.href = "#";

            authButton.onclick = function (event) {
                event.preventDefault();
                logoutUser();
            };

        } else {

            if (buttonText) {
                buttonText.textContent = "Sign Up";
            }

            authButton.href = "signup.html";

            authButton.onclick = null;
        }
    }


    // Update Landing Page CTA buttons.
    const joinButtons = document.querySelectorAll("[data-auth-cta]");

    joinButtons.forEach((button) => {

        const text = button.querySelector("[data-auth-label]");

        if (isLoggedIn) {

            button.href = "communityusers.html";

            if (text) {
                text.textContent = text.dataset.loggedInText || "Explore the community";
            }

        } else {

            button.href = "signup.html";

            if (text) {
                text.textContent = text.dataset.guestText || "Join the community";
            }
        }
    });
}


// Remove authentication data and log out.
function logoutUser() {

    // Remove the exact keys saved during login.
    localStorage.removeItem("token");
    localStorage.removeItem("user_email");
    localStorage.removeItem("username");
    localStorage.removeItem("userId");

    // Redirect to the home page.
    window.location.href = "index.html";
}
// =====================================================
// FAQ Accordion
// =====================================================

function initFaqAccordion() {

    const entries = document.querySelectorAll(".faq-entry");

    if (!entries.length) return;


    function setOpen(entry, isOpen) {

        entry.classList.toggle("open", isOpen);

        const question = entry.querySelector(".faq-question-row");

        if (question) {
            question.setAttribute("aria-expanded", String(isOpen));
        }
    }


    entries.forEach((entry) => {

        const row = entry.querySelector(".faq-question-row");

        if (!row) return;


        function toggle() {

            const wasOpen = entry.classList.contains("open");

            // Close all entries.
            entries.forEach((e) => setOpen(e, false));

            // Open the clicked entry if it was previously closed.
            if (!wasOpen) {
                setOpen(entry, true);
            }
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


// =====================================================
// Latest Discoveries Navigation
// =====================================================

function initLatestNavigation() {

    const latestGrid = document.querySelector("#latest-grid");

    const prevBtn = document.querySelector("#latest-previous");

    const nextBtn = document.querySelector("#latest-next");

    const dots = document.querySelectorAll(
        ".latest-navigation__dot"
    );

    if (!latestGrid || !prevBtn || !nextBtn || dots.length !== 2) {
        console.error("Latest navigation elements were not found.");
        return;
    }

    let swapped = false;

    function render() {

        // Match the class name used in CSS.
        latestGrid.classList.toggle(
            "latest-grid--swapped",
            swapped
        );

        // Update pagination indicators.
        dots.forEach((dot, index) => {

            const isActive = index === (swapped ? 1 : 0);

            dot.classList.toggle(
                "latest-navigation__dot--active",
                isActive
            );

            dot.setAttribute(
                "aria-current",
                isActive ? "true" : "false"
            );
        });
    }

    function toggle() {
        swapped = !swapped;
        render();
    }

    // Previous and Next buttons.
    prevBtn.addEventListener("click", toggle);
    nextBtn.addEventListener("click", toggle);

    // Pagination buttons.
    dots.forEach((dot, index) => {

        dot.addEventListener("click", () => {

            swapped = index === 1;

            render();
        });
    });

    render();
}


// =====================================================
// Explore More Slider
// =====================================================

function initExploreMoreSlider() {

    const section = document.querySelector(".explore-more-section");

    const primaryImg = document.querySelector(".explore-more-image-primary");

    const secondaryImg = document.querySelector(".explore-more-image-secondary");

    const tertiaryImg = document.querySelector(".explore-more-image-tertiary");

    const titleText = document.querySelector(".explore-more-title-text");

    const linkEl = document.querySelector(".explore-more-link");

    const indicator = document.querySelector(".explore-more-indicator");


    if (
        !section ||
        !primaryImg ||
        !secondaryImg ||
        !tertiaryImg ||
        !indicator
    ) {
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


    // Updates the slider content.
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


    // Move to the next slide.
    function nextSlide() {

        activeIndex = (activeIndex + 1) % slides.length;

        updateView(activeIndex);
    }


    // Move to the previous slide.
    function prevSlide() {

        activeIndex = (activeIndex - 1 + slides.length) % slides.length;

        updateView(activeIndex);
    }


    // Click on the center image to move forward.
    secondaryImg.style.cursor = "pointer";

    secondaryImg.addEventListener("click", nextSlide);


    // Swipe support.
    section.addEventListener("pointerdown", (event) => {

        pointerStartX = event.clientX;
    });


    section.addEventListener("pointerup", (event) => {

        if (pointerStartX === null) return;


        const diffX = event.clientX - pointerStartX;

        pointerStartX = null;


        if (diffX < -40) {

            nextSlide();
        }

        else if (diffX > 40) {

            prevSlide();
        }
    });


    updateView(activeIndex);
}


// =====================================================
// DOM Content Loaded
// =====================================================

document.addEventListener("DOMContentLoaded", async () => {


    // Load Navbar and Footer.
    // Navbar is handled by navbar.js when present; keep footer loading here.
    if (window.TechHubNavbar) {
        await window.TechHubNavbar.ready.catch(() => {});
    } else {
        await loadComponent("navbar-container", "../components/navbar.html");
    }

    // Support both footer container ids used across pages.
    if (document.getElementById("footer-container")) {
        await loadComponent("footer-container", "../components/footer.html");
    } else if (document.getElementById("footer")) {
        await loadComponent("footer", "../components/footer.html");
    }
    // Update Navbar and Landing Page according to authentication state.
    // navbar.js also handles this; this is a safe fallback.
    if (!window.TechHubNavbar) {
        updateAuthUI();
    } else {
        window.TechHubNavbar.refresh();
    }

    // Apply the saved theme to the newly loaded Navbar and Footer icons.
    if (typeof applyTheme === "function") {

        applyTheme(localStorage.getItem("theme") || "dark");
    }


    // Initialize theme toggle.
    try {

        if (typeof initializeThemeToggle === "function") {

            initializeThemeToggle();
        }
    }

    catch (error) {

        console.warn("Theme toggle not initialized:", error);
    }


    // Scroll to Why Choose Us Section.
    const scrollDownBtn = document.getElementById("scroll-down-btn");

    const targetSection = document.getElementById("why-choose-us");


    if (scrollDownBtn && targetSection) {

        scrollDownBtn.addEventListener("click", () => {

            targetSection.scrollIntoView({

                behavior: "smooth",

                block: "start"
            });
        });
    }

    else {

        console.warn("Scroll button or target section not found!");
    }


    // Initialize landing page features.
    initExploreMoreSlider();

    initLatestNavigation();

    initFaqAccordion();
    initScrollToTop();


    // Load latest content from the backend (landing page only).
    if (document.getElementById("latest-paper-title") || document.getElementById("latest-model-title")) {
        loadLatestPaper();
        loadLatestModel();
    }

});