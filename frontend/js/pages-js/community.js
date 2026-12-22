/* =========================================
   COMMUNITY PAGE — Public Lists Only
   - Fetch public lists from GET /api/lists
   - Category filtering (Models / Papers / Mixed)
   - Local search (title / description)
   - Pagination (10 lists per page)
========================================= */

const LISTS_API_URL = (window.TECHHUB_CONFIG ? window.TECHHUB_CONFIG.API_BASE_URL : "http://localhost:5000/api") + "/lists";

const grid = document.getElementById("community-grid");
const countLabel = document.getElementById("community-count");
const searchInput = document.getElementById("community-search");
const categorySelect = document.getElementById("community-category");
const toolbar = document.getElementById("community-toolbar");

const LISTS_PER_PAGE = 10;

let allLists = [];
let currentPage = 1;
let favoriteListIds = new Set();

// Create pagination container dynamically.
const paginationContainer = document.createElement("div");
paginationContainer.className = "community-pagination";
paginationContainer.id = "community-pagination";

grid.insertAdjacentElement("afterend", paginationContainer);


/* ---------- Navbar & Footer ---------- */

async function loadPageComponents() {
    try {
        const [navbar, footer] = await Promise.all([
            fetch("../components/navbar.html"),
            fetch("../components/footer.html")
        ]);

        if (!navbar.ok || !footer.ok) {
            throw new Error("Failed to load page components");
        }

        document.getElementById("header").innerHTML =
            await navbar.text();

        document.getElementById("footer-container").innerHTML =
            await footer.text();

        // Re-apply the saved theme.
        if (typeof applyTheme === "function") {
            applyTheme(localStorage.getItem("theme") || "dark");
        }

    } catch (error) {
        console.error("Error loading Navbar/Footer:", error);
    }
}


/* ---------- Check Public Lists ---------- */

// The List schema uses visibility: "public" or "private".
function isPublicList(list) {
    return list.visibility === "public";
}


/* ---------- Favorites ---------- */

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

function syncFavoriteButtons() {
    if (!window.TechHubFavorites) return;

    document
        .querySelectorAll(".community-favorite-btn")
        .forEach(button => {
            const listId = button.dataset.listId;

            if (!listId) return;

            window.TechHubFavorites.updateFavoriteButton(
                button,
                favoriteListIds.has(String(listId))
            );
        });
}


/* ---------- Fetch from Backend ---------- */

async function fetchLists() {
    grid.innerHTML = `
        <p class="community-empty">Loading lists...</p>
    `;

    countLabel.textContent = "";
    paginationContainer.innerHTML = "";

    const params = new URLSearchParams();

    if (categorySelect.value) {
        params.set("category", categorySelect.value);
    }

    try {
        const queryString = params.toString();

        const response = await fetch(
            queryString
                ? `${LISTS_API_URL}?${queryString}`
                : LISTS_API_URL
        );

        if (!response.ok) {
            throw new Error(
                `Failed to fetch lists. Status: ${response.status}`
            );
        }

        const result = await response.json();

        if (!result.success || !Array.isArray(result.data)) {
            throw new Error("Invalid API response");
        }

        // Display public lists only.
        allLists = result.data.filter(isPublicList);

        // Start from the first page after changing category.
        currentPage = 1;

        displayLists();

    } catch (error) {
        console.error("Error fetching lists:", error);

        allLists = [];
        countLabel.textContent = "";
        paginationContainer.innerHTML = "";

        grid.innerHTML = `
            <p class="community-empty">
                Unable to load lists. Please make sure the server is running and try again.
            </p>
        `;
    }
}


/* ---------- Search (Title + Description) ---------- */

function getVisibleLists() {
    const query = searchInput.value.trim().toLowerCase();

    if (!query) {
        return allLists;
    }

    return allLists.filter(list =>
        (list.title || "").toLowerCase().includes(query) ||
        (list.description || "").toLowerCase().includes(query)
    );
}


/* ---------- Create List Card ---------- */

function createListCard(list) {
    const card = document.createElement("article");

    card.className = "content-card item-card item-card--list";
    card.tabIndex = 0;

    card.innerHTML = `
        <div class="item-card__header">
            <span class="item-card__tag list-category"></span>
            <span class="item-card__meta list-count"></span>
        </div>

        <h3 class="item-card__title list-title"></h3>

        <p class="item-card__description list-description"></p>

        <div class="item-card__footer">
            <span class="item-card__meta">
                Community List
            </span>

            <div class="list-card__actions">
                <button
                    type="button"
                    class="item-card__button community-favorite-btn"
                ></button>

                <a class="item-card__button list-link">
                    View List &rarr;
                </a>
            </div>
        </div>
    `;

    // Display the number of items in the list.
    const itemCount = Array.isArray(list.items)
        ? list.items.length
        : 0;

    card.querySelector(".list-category").textContent =
        list.category || "Mixed";

    card.querySelector(".list-count").textContent =
        `${itemCount} ${itemCount === 1 ? "item" : "items"}`;

    card.querySelector(".list-title").textContent =
        list.title || "Untitled List";

    card.querySelector(".list-description").textContent =
        list.description || "No description available.";

    const detailsUrl =
        `list-details.html?id=${encodeURIComponent(list._id)}`;

    const listLink = card.querySelector(".list-link");

    listLink.href = detailsUrl;

    // Prevent the card click handler from running twice.
    listLink.addEventListener("click", event => {
        event.stopPropagation();
    });

    const favoriteButton = card.querySelector(".community-favorite-btn");
    const listId = String(list._id);

    favoriteButton.dataset.listId = listId;

    if (window.TechHubFavorites) {
        window.TechHubFavorites.updateFavoriteButton(
            favoriteButton,
            favoriteListIds.has(listId)
        );
    }

    favoriteButton.addEventListener("click", async event => {
        event.preventDefault();
        event.stopPropagation();

        if (!window.TechHubFavorites) return;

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

            syncFavoriteButtons();
        } catch (error) {
            console.error("Error updating favorite:", error);

            if (error && error.authRequired) {
                alert("Please log in to add lists to your favorites.");
            } else {
                alert(
                    (error && error.message) ||
                        "Unable to update favorites. Please try again."
                );
            }
        } finally {
            window.TechHubFavorites.updateFavoriteButton(
                favoriteButton,
                favoriteListIds.has(listId)
            );
        }
    });

    // Make the whole card clickable.
    card.addEventListener("click", event => {
        if (event.target.closest("button, a")) return;
        window.location.href = detailsUrl;
    });

    // Support keyboard navigation.
    card.addEventListener("keydown", event => {
        if (event.target.closest("button, a")) return;

        if (event.key === "Enter") {
            window.location.href = detailsUrl;
        }
    });

    return card;
}


/* ---------- Display Lists ---------- */

function displayLists() {
    const lists = getVisibleLists();

    grid.innerHTML = "";

    // Display the total number of filtered lists.
    countLabel.textContent =
        `${lists.length} ${lists.length === 1 ? "list" : "lists"}`;

    if (lists.length === 0) {
        grid.innerHTML = `
            <p class="community-empty">
                No public lists found.
            </p>
        `;

        paginationContainer.innerHTML = "";

        return;
    }

    // Calculate pagination.
    const totalPages = Math.ceil(lists.length / LISTS_PER_PAGE);

    // Make sure the current page is valid.
    if (currentPage > totalPages) {
        currentPage = totalPages;
    }

    const startIndex = (currentPage - 1) * LISTS_PER_PAGE;
    const endIndex = startIndex + LISTS_PER_PAGE;

    // Get only the lists for the current page.
    const currentLists = lists.slice(startIndex, endIndex);

    // Display current page lists.
    currentLists.forEach(list => {
        grid.appendChild(createListCard(list));
    });

    displayPagination(totalPages);
}


/* ---------- Pagination ---------- */

function displayPagination(totalPages) {
    paginationContainer.innerHTML = "";

    // No need for pagination if there is only one page.
    if (totalPages <= 1) {
        return;
    }

    const previousButton = document.createElement("button");

    previousButton.className = "pagination-btn";
    previousButton.textContent = "Previous";
    previousButton.type = "button";
    previousButton.disabled = currentPage === 1;

    previousButton.addEventListener("click", () => {
        if (currentPage > 1) {
            currentPage--;
            displayLists();

            grid.scrollIntoView({
                behavior: "smooth",
                block: "start"
            });
        }
    });

    const pageInfo = document.createElement("span");

    pageInfo.className = "pagination-info";
    pageInfo.textContent = `Page ${currentPage} of ${totalPages}`;

    const nextButton = document.createElement("button");

    nextButton.className = "pagination-btn";
    nextButton.textContent = "Next";
    nextButton.type = "button";
    nextButton.disabled = currentPage === totalPages;

    nextButton.addEventListener("click", () => {
        if (currentPage < totalPages) {
            currentPage++;
            displayLists();

            grid.scrollIntoView({
                behavior: "smooth",
                block: "start"
            });
        }
    });

    paginationContainer.appendChild(previousButton);
    paginationContainer.appendChild(pageInfo);
    paginationContainer.appendChild(nextButton);
}


/* ---------- Events ---------- */

// Filter by category.
categorySelect.addEventListener("change", () => {
    currentPage = 1;
    fetchLists();
});

// Search locally without sending another request.
searchInput.addEventListener("input", () => {
    currentPage = 1;
    displayLists();
});

// Prevent the toolbar form from refreshing the page.
toolbar.addEventListener("submit", event => {
    event.preventDefault();
});


/* ---------- Initialize ---------- */

async function initializeCommunityPage() {
    await Promise.all([loadPageComponents(), loadFavorites()]);
    await fetchLists();
}

initializeCommunityPage();