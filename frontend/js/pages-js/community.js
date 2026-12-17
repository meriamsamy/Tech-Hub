/* =========================================
   COMMUNITY PAGE — Public Lists Only
   - Fetch public lists from GET /api/lists
   - Category filtering (Models / Papers / Mixed)
   - Local search (title / description)
========================================= */

const LISTS_API_URL = "http://localhost:5000/api/lists";

const grid = document.getElementById("community-grid");
const countLabel = document.getElementById("community-count");
const searchInput = document.getElementById("community-search");
const categorySelect = document.getElementById("community-category");
const toolbar = document.getElementById("community-toolbar");

let allLists = [];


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

        // Re-apply the saved theme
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


/* ---------- Fetch from Backend ---------- */

async function fetchLists() {
    grid.innerHTML = `
        <p class="community-empty">Loading lists...</p>
    `;

    countLabel.textContent = "";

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

        displayLists();

    } catch (error) {
        console.error("Error fetching lists:", error);

        allLists = [];
        countLabel.textContent = "";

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

            <a class="item-card__button list-link">
                View List &rarr;
            </a>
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

    // Make the whole card clickable.
    card.addEventListener("click", () => {
        window.location.href = detailsUrl;
    });

    // Support keyboard navigation.
    card.addEventListener("keydown", event => {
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

    countLabel.textContent =
        `${lists.length} ${lists.length === 1 ? "list" : "lists"}`;

    if (lists.length === 0) {
        grid.innerHTML = `
            <p class="community-empty">
                No public lists found.
            </p>
        `;

        return;
    }

    lists.forEach(list => {
        grid.appendChild(createListCard(list));
    });
}


/* ---------- Events ---------- */

// Filter by category.
categorySelect.addEventListener("change", fetchLists);

// Search locally without sending another request.
searchInput.addEventListener("input", displayLists);

// Prevent the toolbar form from refreshing the page.
toolbar.addEventListener("submit", event => {
    event.preventDefault();
});


/* ---------- Initialize ---------- */

loadPageComponents();
fetchLists();