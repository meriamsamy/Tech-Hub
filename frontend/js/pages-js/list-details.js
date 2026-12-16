/* =========================================
   LIST DETAILS PAGE — one list from GET /api/lists/:id
   URL looks like: list-details.html?id=<list id>
========================================= */

const LIST_API_URL = "http://localhost:5000/api/lists";

const container = document.getElementById("list-details");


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

function displayList(list) {
    document.title = `${list.title} | Tech Hub`;

    const items = Array.isArray(list.items) ? list.items : [];

    container.innerHTML = `
        <div class="list-details__header">
            <span class="list-details__tag"></span>
            <h1 class="list-details__title"></h1>
            <p class="list-details__description"></p>
            <p class="list-details__meta"></p>
        </div>

        <h2 class="list-details__items-title">Items in this list</h2>
        <div class="list-details__items"></div>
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
        return;
    }

    items.forEach(item => itemsContainer.appendChild(createItemCard(item)));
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

loadPageComponents();
fetchList();
