/* =========================================
   COMMUNITY PAGE — lists from GET /api/lists
   - ?category=  → filtered by the backend
   - search      → filtered here on the page (title / description)
========================================= */

const LISTS_API_URL = "http://localhost:5000/api/lists";

const grid = document.getElementById("community-grid");
const countLabel = document.getElementById("community-count");
const searchInput = document.getElementById("community-search");
const categorySelect = document.getElementById("community-category");
const toolbar = document.getElementById("community-toolbar");

let allLists = [];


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

        // Re-apply the saved theme so the new icons match
        if (typeof applyTheme === "function") {
            applyTheme(localStorage.getItem("theme") || "dark");
        }
    } catch (error) {
        console.error("Error loading Navbar/Footer:", error);
    }
}


/* ---------- Fetch from backend ---------- */

async function fetchLists() {
    grid.innerHTML = `<p class="community-empty">Loading lists...</p>`;
    countLabel.textContent = "";

    const params = new URLSearchParams();
    if (categorySelect.value) {
        params.set("category", categorySelect.value);
    }

    try {
        const response = await fetch(`${LISTS_API_URL}?${params.toString()}`);

        if (!response.ok) {
            throw new Error(`Failed to fetch lists. Status: ${response.status}`);
        }

        const result = await response.json();

        if (!result.success || !Array.isArray(result.data)) {
            throw new Error("Invalid API response");
        }

        allLists = result.data;
        displayLists();

    } catch (error) {
        console.error("Error fetching lists:", error);
        grid.innerHTML = `
            <p class="community-empty">
                Unable to load lists. Please make sure the server is running and try again.
            </p>`;
    }
}


/* ---------- Search (title + description) ---------- */

function getVisibleLists() {
    const query = searchInput.value.trim().toLowerCase();

    if (!query) return allLists;

    return allLists.filter(list =>
        (list.title || "").toLowerCase().includes(query) ||
        (list.description || "").toLowerCase().includes(query)
    );
}


/* ---------- Render ---------- */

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
            <span class="item-card__meta">Community List</span>
            <a class="item-card__button list-link">View List &rarr;</a>
        </div>
    `;

    // textContent keeps user-written text safe (no HTML injection)
    const itemCount = Array.isArray(list.items) ? list.items.length : 0;

    card.querySelector(".list-category").textContent = list.category;
    card.querySelector(".list-count").textContent =
        `${itemCount} ${itemCount === 1 ? "item" : "items"}`;
    card.querySelector(".list-title").textContent = list.title;
    card.querySelector(".list-description").textContent = list.description;

    const detailsUrl = `list-details.html?id=${encodeURIComponent(list._id)}`;
    card.querySelector(".list-link").href = detailsUrl;

    // The whole card is clickable
    card.addEventListener("click", () => { window.location.href = detailsUrl; });
    card.addEventListener("keydown", (event) => {
        if (event.key === "Enter") window.location.href = detailsUrl;
    });

    return card;
}

function displayLists() {
    const lists = getVisibleLists();

    grid.innerHTML = "";
    countLabel.textContent = `${lists.length} ${lists.length === 1 ? "list" : "lists"}`;

    if (lists.length === 0) {
        grid.innerHTML = `<p class="community-empty">No lists found.</p>`;
        return;
    }

    lists.forEach(list => grid.appendChild(createListCard(list)));
}


/* ---------- Events ---------- */

categorySelect.addEventListener("change", fetchLists);   // new request with ?category=
searchInput.addEventListener("input", displayLists);     // instant local search
toolbar.addEventListener("submit", (event) => event.preventDefault());

loadPageComponents();
fetchLists();
