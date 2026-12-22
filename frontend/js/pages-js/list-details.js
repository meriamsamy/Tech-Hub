/* =========================================
   LIST DETAILS PAGE — one list from GET /api/lists/:id
   URL looks like: list-details.html?id=<list id>
   - Favorite toggle backed by /api/profile/saved-items
   - Comments backed by /api/reviews (targetType "List")
======================================== */

const LIST_API_URL = (window.TECHHUB_CONFIG ? window.TECHHUB_CONFIG.API_BASE_URL : "http://localhost:5000/api") + "/lists";

const container = document.getElementById("list-details");

let favoriteListIds = new Set();
let favoriteStatusTimer = null;


/* ---------- Navbar & footer ---------- */

async function loadPageComponents() {
    try {
        const [navbar, footer] = await Promise.all([
            fetch("../components/navbar.html"),
            fetch("../components/footer.html")
        ]);

        if (!navbar.ok || !footer.ok) throw new Error("Failed to load page components");

        document.getElementById("header").innerHTML = await navbar.text();
        document.getElementById("footer-container").innerHTML = await footer.text();

        if (typeof applyTheme === "function") {
            applyTheme(localStorage.getItem("theme") || "dark");
        }
    } catch (error) {
        console.error("Error loading Navbar/Footer:", error);
    }
}


/* ---------- Helpers ---------- */

function showMessage(message) {
    container.innerHTML = `<p class="community-empty"></p>`;
    container.querySelector("p").textContent = message;
}

// Only allow normal web links (blocks javascript: links etc.)
function isSafeUrl(url) {
    try {
        const parsed = new URL(url);
        return parsed.protocol === "http:" || parsed.protocol === "https:";
    } catch {
        return false;
    }
}

async function loadFavorites() {
    if (!window.TechHubFavorites) {
        favoriteListIds = new Set();
        return;
    }

    try {
        const items = await window.TechHubFavorites.fetchSavedItems();
        favoriteListIds = window.TechHubFavorites.getSavedListIds(items);
    } catch (error) {
        console.error("Error loading favorites:", error);
        favoriteListIds = new Set();
    }
}


/* ---------- Render ---------- */

function createItemCard(item) {
    const card = document.createElement("article");
    card.className = "item-card item-card--list-item";

    card.innerHTML = `
        <div class="list-item__info">
            <span class="item-card__tag item-type"></span>
            <h3 class="item-card__title item-name"></h3>
        </div>
        <a class="item-card__button item-link" target="_blank" rel="noopener noreferrer">
            Open &#8599;
        </a>
    `;

    card.querySelector(".item-type").textContent = item.type;
    card.querySelector(".item-name").textContent = item.name;

    const link = card.querySelector(".item-link");
    if (isSafeUrl(item.link)) {
        link.href = item.link;
    } else {
        link.hidden = true;
    }

    return card;
}

function setupFavoriteButton(list) {
    const favoriteButton = container.querySelector(
        ".list-details__favorite-btn"
    );
    const statusElement = container.querySelector(
        ".list-details__favorite-status"
    );

    if (!favoriteButton || !statusElement) return;

    if (list.visibility !== "public" || !window.TechHubFavorites) {
        favoriteButton.hidden = true;

        if (list.visibility !== "public") {
            statusElement.textContent = "Only public lists can be favorited.";
        }
        return;
    }

    const listId = String(list._id);

    function showFavoriteStatus(message) {
        statusElement.textContent = message;

        if (favoriteStatusTimer) {
            clearTimeout(favoriteStatusTimer);
        }

        favoriteStatusTimer = setTimeout(() => {
            statusElement.textContent = "";
            favoriteStatusTimer = null;
        }, 3500);
    }

    window.TechHubFavorites.updateFavoriteButton(
        favoriteButton,
        favoriteListIds.has(listId)
    );

    favoriteButton.addEventListener("click", async () => {
        if (!window.TechHubFavorites.getToken()) {
            alert("Please log in to add lists to your favorites.");
            return;
        }

        const wasSaved = favoriteListIds.has(listId);
        favoriteButton.disabled = true;

        try {
            await window.TechHubFavorites.toggleFavorite(listId, wasSaved);

            if (wasSaved) {
                favoriteListIds.delete(listId);
            } else {
                favoriteListIds.add(listId);
            }

            window.TechHubFavorites.updateFavoriteButton(
                favoriteButton,
                favoriteListIds.has(listId)
            );
            showFavoriteStatus(
                wasSaved ? "Removed from favorites." : "Added to favorites."
            );
        } catch (error) {
            console.error("Error updating favorite:", error);

            if (error && error.authRequired) {
                alert("Please log in to add lists to your favorites.");
            } else {
                const message =
                    (error && error.message) ||
                    "Unable to update favorites. Please try again.";
                alert(message);
                showFavoriteStatus("Unable to update favorites.");
            }
        } finally {
            window.TechHubFavorites.updateFavoriteButton(
                favoriteButton,
                favoriteListIds.has(listId)
            );
        }
    });
}

function setupComments(list) {
    const commentsMount = container.querySelector("#list-comments-mount");

    if (!commentsMount) return;

    if (
        window.TechHubReviews &&
        typeof window.TechHubReviews.createCommentsSection === "function"
    ) {
        window.TechHubReviews.createCommentsSection({
            targetType: "List",
            targetId: list._id,
            mount: commentsMount,
            heading: "Comments",
        });
        return;
    }

    commentsMount.innerHTML =
        '<p class="community-empty">Comments are unavailable right now.</p>';
}

function displayList(list) {
    document.title = `${list.title} | Tech Hub`;

    const items = Array.isArray(list.items) ? list.items : [];

    container.innerHTML = `
        <div class="list-details__header">
            <span class="list-details__tag"></span>
            <h1 class="list-details__title"></h1>
            <p class="list-details__description"></p>

            <div class="list-details__header-row">
                <p class="list-details__meta"></p>

                <div class="list-details__actions">
                    <button
                        type="button"
                        class="item-card__button list-details__favorite-btn"
                        aria-pressed="false"
                    ></button>
                    <span
                        class="list-details__favorite-status"
                        role="status"
                        aria-live="polite"
                    ></span>
                </div>
            </div>
        </div>

        <h2 class="list-details__items-title">Items in this list</h2>
        <div class="list-details__items"></div>

        <div id="list-comments-mount"></div>
    `;

    container.querySelector(".list-details__tag").textContent = list.category;
    container.querySelector(".list-details__title").textContent = list.title;
    container.querySelector(".list-details__description").textContent = list.description;
    container.querySelector(".list-details__meta").textContent =
        `${items.length} ${items.length === 1 ? "item" : "items"}` +
        (list.createdAt ? ` · Created ${new Date(list.createdAt).toLocaleDateString()}` : "");

    const itemsContainer = container.querySelector(".list-details__items");

    if (items.length === 0) {
        itemsContainer.innerHTML = `<p class="community-empty">This list has no items yet.</p>`;
    } else {
        items.forEach(item => itemsContainer.appendChild(createItemCard(item)));
    }

    setupFavoriteButton(list);
    setupComments(list);
}


/* ---------- Fetch from backend ---------- */

async function fetchList() {
    const id = new URLSearchParams(window.location.search).get("id");

    if (!id) {
        showMessage("No list selected. Go back to the Community page and pick a list.");
        return;
    }

    try {
        const response = await fetch(`${LIST_API_URL}/${encodeURIComponent(id)}`);

        if (response.status === 404 || response.status === 400) {
            showMessage("This list was not found. It may have been deleted.");
            return;
        }

        if (!response.ok) {
            throw new Error(`Failed to fetch list. Status: ${response.status}`);
        }

        const result = await response.json();

        if (!result.success || !result.data) {
            throw new Error("Invalid API response");
        }

        displayList(result.data);

    } catch (error) {
        console.error("Error fetching list:", error);
        showMessage("Unable to load this list. Please make sure the server is running and try again.");
    }
}


/* ---------- Initialize ---------- */

async function initializeListDetails() {
    await Promise.all([loadPageComponents(), loadFavorites()]);
    await fetchList();
}

initializeListDetails();
