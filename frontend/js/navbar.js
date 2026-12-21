/* =========================================
   SHARED NAVBAR
   - Loads components/navbar.html into every page
   - Keeps links working from any directory depth
   - Uses the existing localStorage token as the single auth source
========================================= */

(function (global) {
    "use strict";

    if (global.TechHubNavbar) return;

    const script =
        document.currentScript ||
        Array.from(document.scripts).find((item) =>
            /\/js\/navbar\.js(?:\?|#|$)/.test(item.src || "")
        );

    const frontendRoot = script
        ? new URL("../", script.src)
        : new URL("../", window.location.href);

    const NAVBAR_URL = new URL("components/navbar.html", frontendRoot).href;
    const PAGES_PATH = "pages/";

    const AUTH_STORAGE_KEYS = [
        "token",
        "user_email",
        "username",
        "userId",
        "authToken",
        "accessToken",
    ];

    let navbarReadyPromise = null;

    function getPageUrl(fileName) {
        return new URL(PAGES_PATH + fileName, frontendRoot).href;
    }

    function toRootRelative(url) {
        const parsed = new URL(url, frontendRoot);
        return `${parsed.pathname}${parsed.search}${parsed.hash}`;
    }

    function resolvePageHref(href) {
        if (!href || href === "#") return href;
        if (/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(href)) return href;

        const [path, suffix = ""] = href.split(/(?=[?#])/);
        if (!path.endsWith(".html")) return href;

        const pageName = path.replace(/^\.?\//, "").replace(/^pages\//, "");
        return toRootRelative(getPageUrl(pageName) + suffix);
    }

    function getAuthToken() {
        return localStorage.getItem("token");
    }

    function isAuthenticated() {
        return Boolean(getAuthToken());
    }

    function getNavbarContainers() {
        const navbarContainer = document.querySelector("#navbar-container");

        if (navbarContainer) {
            return [navbarContainer];
        }

        const headerContainer = document.querySelector("#header");

        return headerContainer ? [headerContainer] : [];
    }
    function prepareNavbar(container) {
        container.dataset.navbarLoaded = "true";

        container.querySelectorAll(".logo-text, .nav-link").forEach((link) => {
            const href = link.getAttribute("href");
            const resolved = resolvePageHref(href);

            if (resolved && resolved !== href) {
                link.setAttribute("href", resolved);
            }
        });

        const authButton = container.querySelector("#navbar-auth-action");

        if (authButton) {
            authButton.onclick = null;
        }
    }

    function updateAuthUI() {
        const loggedIn = isAuthenticated();

        document.querySelectorAll("#navbar-auth-action").forEach((authButton) => {
            const buttonText = authButton.querySelector("span");

            authButton.onclick = null;

            if (loggedIn) {
                if (buttonText) buttonText.textContent = "Log Out";
                authButton.setAttribute("href", "#");
                authButton.dataset.authState = "logged-in";
            } else {
                if (buttonText) buttonText.textContent = "Sign Up";
                authButton.setAttribute("href", toRootRelative(getPageUrl("signup.html")));
                authButton.dataset.authState = "guest";
            }
        });

        // Landing page calls-to-action use the same auth state.
        document.querySelectorAll("[data-auth-cta]").forEach((button) => {
            const text = button.querySelector("[data-auth-label]");

            if (loggedIn) {
                button.setAttribute(
                    "href",
                    toRootRelative(getPageUrl("communityusers.html"))
                );

                if (text) {
                    text.textContent =
                        text.dataset.loggedInText || "Explore the community";
                }
            } else {
                button.setAttribute(
                    "href",
                    toRootRelative(getPageUrl("signup.html"))
                );

                if (text) {
                    text.textContent =
                        text.dataset.guestText || "Join the community";
                }
            }
        });
    }

    function notifyAuthChanged() {
        updateAuthUI();

        document.dispatchEvent(
            new CustomEvent("techhub:auth-changed", {
                detail: { authenticated: isAuthenticated() },
            })
        );
    }

    function logoutUser() {
        AUTH_STORAGE_KEYS.forEach((key) => localStorage.removeItem(key));
        notifyAuthChanged();

        window.location.href = getPageUrl("index.html");
    }

    async function loadNavbar(container) {
        if (container.querySelector(".header-wrapper")) {
            prepareNavbar(container);
            return;
        }

        if (container.dataset.navbarLoading === "true") return;

        container.dataset.navbarLoading = "true";

        try {
            const response = await fetch(NAVBAR_URL);

            if (!response.ok) {
                throw new Error(`Failed to load navbar (${response.status})`);
            }

            if (!container.querySelector(".header-wrapper")) {
                container.innerHTML = await response.text();
            }

            prepareNavbar(container);
        } catch (error) {
            console.error("Navbar loading error:", error);
        } finally {
            container.dataset.navbarLoading = "false";
        }
    }

    function startNavbar() {
        const containers = getNavbarContainers();

        navbarReadyPromise = Promise.all(
            containers.map((container) => loadNavbar(container))
        ).then(() => {
            updateAuthUI();
            document.dispatchEvent(new CustomEvent("techhub:navbar-ready"));
        });

        return navbarReadyPromise;
    }

    global.TechHubNavbar = {
        get ready() {
            return navbarReadyPromise || Promise.resolve();
        },
        getPageUrl,
        refresh: updateAuthUI,
        authChanged: notifyAuthChanged,
        logout: logoutUser,
    };

    // The theme toggle remains handled by theme.js.
    // This listener owns the auth action and cross-tab auth synchronization.
    document.addEventListener("click", (event) => {
        const authButton = event.target.closest("#navbar-auth-action");

        if (!authButton || !isAuthenticated()) return;

        event.preventDefault();
        logoutUser();
    });

    window.addEventListener("storage", (event) => {
        if (
            event.key === null ||
            AUTH_STORAGE_KEYS.includes(event.key)
        ) {
            updateAuthUI();
        }
    });

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", startNavbar, {
            once: true,
        });
    } else {
        startNavbar();
    }
})(window);
