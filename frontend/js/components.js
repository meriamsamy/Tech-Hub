// landing page components.js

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
});
