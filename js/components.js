//landing page components.js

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

document.addEventListener("DOMContentLoaded", async () => {
    await Promise.all([
        loadComponent("navbar-container", "components/navbar.html"),
        loadComponent("footer-container", "components/footer.html")
    ]);

    try {
        if (typeof initializeThemeToggle === 'function') {
            initializeThemeToggle();
        }
    } catch (e) {
        console.warn("Theme toggle not initialized:", e);
    }

    //Scroll to Why Choose Us Section
    const scrollDownBtn = document.getElementById('scroll-down-btn');
    const targetSection = document.getElementById('why-choose-us');

    if (scrollDownBtn && targetSection) {
        scrollDownBtn.addEventListener('click', () => {
            targetSection.scrollIntoView({ 
                behavior: 'smooth', 
                block: 'start'      
            });
        });
    } else {
        console.warn("Scroll button or target section not found!");
    }
});