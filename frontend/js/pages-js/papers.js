/* =========================================
   CONFIGURATION
========================================= */

const PAPERS_API_URL = (window.TECHHUB_CONFIG ? window.TECHHUB_CONFIG.API_BASE_URL : "http://localhost:5000/api") + "/papers";
const SAVED_ITEMS_API_URL = (window.TECHHUB_CONFIG ? window.TECHHUB_CONFIG.API_BASE_URL : "http://localhost:5000/api") + "/profile/saved-items";

let papers = [];
let savedItems = [];

const papersList = document.getElementById("papers-list");
const paginationContainer = document.createElement("div");
paginationContainer.className = "papers-pagination";

papersList.insertAdjacentElement(
    "afterend",
    paginationContainer
);

let currentPaper = null;
let currentPage = 1;
const PAPERS_PER_PAGE = 10;

let currentSearchQuery = "";
let currentCategory = "all";
let currentSort = "default";
let currentRatingMin = 0;
let totalPages = 1;


/* =========================================
   SAVED ITEMS - BACKEND INTEGRATION
========================================= */

function getAuthHeaders() {
    const token = localStorage.getItem("token");

    return {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token}`
    };
}

// Load saved items for the logged-in user
async function fetchSavedItems() {
    const token = localStorage.getItem("token");

    if (!token) {
        savedItems = [];
        return;
    }

    try {
        const response = await fetch(SAVED_ITEMS_API_URL, {
            method: "GET",
            headers: getAuthHeaders()
        });

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.message || "Failed to load saved items");
        }

        savedItems = result.data || [];

    } catch (error) {
        console.error("Error fetching saved items:", error);
        savedItems = [];
    }
}

// Check whether a paper is saved by the current user
function isPaperSaved(paper) {
    if (!paper || !paper._id) return false;

    return savedItems.some(item =>
        item.itemType === "Paper" &&
        String(item.externalId) === String(paper._id) &&
        item.source === "database"
    );
}

// Save a paper in the user's savedItems
async function savePaper(paper) {
    if (!localStorage.getItem("token")) {
        alert("Please log in to save papers.");
        return false;
    }

    if (!paper || !paper._id) {
        alert("This paper cannot be saved because its database ID is missing.");
        return false;
    }

    try {
        const response = await fetch(SAVED_ITEMS_API_URL, {
            method: "POST",
            headers: getAuthHeaders(),
            body: JSON.stringify({
                itemType: "Paper",
                externalId: String(paper._id),
                source: "database",
                title: paper.title,
                url: paper.url
            })
        });

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.message || "Failed to save paper");
        }

        await fetchSavedItems();
        return true;

    } catch (error) {
        console.error("Error saving paper:", error);
        alert(error.message);
        return false;
    }
}

// Remove a paper from the user's savedItems
async function unsavePaper(paper) {
    if (!paper || !paper._id) return false;

    try {
        const params = new URLSearchParams({
            itemType: "Paper",
            externalId: String(paper._id),
            source: "database"
        });

        const response = await fetch(
            `${SAVED_ITEMS_API_URL}?${params.toString()}`,
            {
                method: "DELETE",
                headers: getAuthHeaders()
            }
        );

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.message || "Failed to remove paper");
        }

        await fetchSavedItems();
        return true;

    } catch (error) {
        console.error("Error removing paper:", error);
        alert(error.message);
        return false;
    }
}

// Add or remove a paper depending on its current saved state
async function togglePaperSaved(paper) {
    if (isPaperSaved(paper)) {
        return await unsavePaper(paper);
    }

    return await savePaper(paper);
}

// Update the save buttons in the paper card and modal
function updatePaperSaveButtons(paper) {
    const buttonText = isPaperSaved(paper)
        ? "Remove from List"
        : "Add to List";

    const card = [...document.querySelectorAll(".item-card--paper")]
        .find(item => item.dataset.paperId === String(paper._id));

    if (card) {
        const cardButton = card.querySelector(".paper-card-save");

        if (cardButton) {
            cardButton.textContent = buttonText;
        }
    }

    if (currentPaper && String(currentPaper._id) === String(paper._id)) {
        const modalButton = document.getElementById("add-to-list-btn");

        if (modalButton) {
            modalButton.textContent = buttonText;
        }
    }
}


/* =========================================
   CATEGORY MAPPING
========================================= */

const categoryMapping = {
    "cs.AI": {
        name: "Artificial Intelligence",
        slug: "artificial-intelligence"
    },
    "cs.LG": {
        name: "Machine Learning",
        slug: "deep-learning"
    },
    "cs.CL": {
        name: "Natural Language Processing",
        slug: "nlp"
    },
    "cs.CV": {
        name: "Computer Vision",
        slug: "computer-vision"
    },
    "cs.NE": {
        name: "Neural Networks",
        slug: "deep-learning"
    },
    "stat.ML": {
        name: "Statistical Machine Learning",
        slug: "deep-learning"
    },
    "cs.RO": {
        name: "Robotics",
        slug: "robotics"
    },
    "cs.CR": {
        name: "Cryptography & Security",
        slug: "cybersecurity"
    },
    "cs.HC": {
        name: "Human-Computer Interaction",
        slug: "human-computer-interaction"
    }
};

const filterCategoryMapping = {
    "machine-learning": ["cs.LG", "stat.ML"],
    "deep-learning": ["cs.LG", "cs.NE", "stat.ML"],
    "computer-vision": ["cs.CV"],
    "nlp": ["cs.CL"],
    "generative-ai": ["cs.AI"]
};

function getCategoryInfo(category) {
    return categoryMapping[category] || {
        name: category || "Other Research",
        slug: category
            ? category.toLowerCase().replace(/[^a-z0-9]+/g, "-")
            : "all"
    };
}


/* =========================================
   MAP API DATA
========================================= */

function mapApiPaper(apiPaper) {

    const authors = Array.isArray(apiPaper.authors)
        ? apiPaper.authors.join(", ")
        : apiPaper.authors || "Unknown authors";

    const categoryInfo = getCategoryInfo(
        apiPaper.primaryCategory
    );

    const sources = Array.isArray(apiPaper.sources)
        ? [...new Set(
            apiPaper.sources.map(source => source.name)
        )]
        : [];

    const sourceDisplay = sources.length > 0
        ? sources.map(source => {
            if (source === "arxiv") return "arXiv";
            if (source === "openalex") return "OpenAlex";

            return source;
        }).join(" + ")
        : "Research";

    const openAlexUrl = apiPaper.openalexId
        ? `https://openalex.org/${apiPaper.openalexId}`
        : null;

    return {
        ...apiPaper,

        authors,

        category: categoryInfo.name,
        categorySlug: categoryInfo.slug,

        source: sourceDisplay,

        description: apiPaper.abstract || "No abstract available.",

        url: apiPaper.pdfUrl || apiPaper.url || openAlexUrl || "#"
    };
}


/* =========================================
   LOAD NAVBAR AND FOOTER
========================================= */

async function loadPageComponents() {

    try {

        const navbarResponse = await fetch("../components/navbar.html");
        const footerResponse = await fetch("../components/footer.html");

        if (!navbarResponse.ok || !footerResponse.ok) {
            throw new Error("Failed to load page components");
        }

        document.getElementById("header").innerHTML =
            await navbarResponse.text();

        console.log("Navbar loaded successfully");

        document.getElementById("footer-container").innerHTML =
            await footerResponse.text();

        console.log("Footer loaded successfully");

    } catch (error) {

        console.error("Error loading Navbar/Footer:", error);

    }

}


/* =========================================
   LOAD SEARCH & FILTER COMPONENT
========================================= */

async function loadSearchFilter() {

    const container = document.getElementById(
        "papers-search-container"
    );

    try {

        const response = await fetch(
            "../components/searching-filtering.html"
        );

        if (!response.ok) {
            throw new Error("Failed to load Search & Filter");
        }

        container.innerHTML = await response.text();

    } catch (error) {

        console.error("Error loading Search & Filter:", error);

    }

}


/* =========================================
   FETCH PAPERS FROM BACKEND
========================================= */

function isRatingSortActive() {
    return currentSort === "rating" ||
        currentSort === "highest-rated" ||
        currentSort === "lowest-rated" ||
        currentSort === "reviews";
}

function isClientSidePaperProcessingActive() {
    return currentRatingMin > 0 || isRatingSortActive();
}

async function fetchAllPapersForCurrentQuery() {
    const selectedCategories = currentCategory === "all"
        ? "all"
        : (filterCategoryMapping[currentCategory] || []).join(",");

    const baseParams = new URLSearchParams({
        category: selectedCategories,
        page: "1",
        limit: "50",
        sortOrder: "descending"
    });

    if (currentSearchQuery.trim()) {
        baseParams.set("q", currentSearchQuery.trim());
    }

    // Keep backend ordering for default/newest relevance/date; rating sort is applied client-side.
    if (currentSort === "newest" || currentSort === "default") {
        baseParams.set("sortBy", "submittedDate");
    }

    const allPapers = [];
    let page = 1;
    let total = 1;

    while (page <= total) {
        baseParams.set("page", String(page));
        const response = await fetch(`${PAPERS_API_URL}?${baseParams.toString()}`);
        if (!response.ok) {
            throw new Error(`Failed to fetch papers. Status: ${response.status}`);
        }

        const result = await response.json();
        if (!result.success || !Array.isArray(result.data)) {
            throw new Error("Invalid API response");
        }

        allPapers.push(...result.data.map(mapApiPaper));
        total = Math.max(1, Number(result.pagination?.totalPages) || 1);
        page += 1;
    }

    return allPapers;
}

async function fetchPapers(page = 1) {

    papersList.innerHTML = `
        <p class="papers-empty">
            Loading research papers...
        </p>
    `;

    const selectedCategories = currentCategory === "all"
        ? "all"
        : (filterCategoryMapping[currentCategory] || []).join(",");

    try {
        // Rating filter/sort needs the full matching result set so we don't only
        // filter/sort the currently loaded server page.
        if (isClientSidePaperProcessingActive()) {
            const allMatchingPapers = await fetchAllPapersForCurrentQuery();
            papers = allMatchingPapers;

            const processed = sortPapersLocally(applyPaperRatingFilter(allMatchingPapers));
            totalPages = Math.max(1, Math.ceil(processed.length / PAPERS_PER_PAGE));
            currentPage = Math.min(Math.max(1, page), totalPages);

            displayPapers(processed.slice((currentPage - 1) * PAPERS_PER_PAGE, currentPage * PAPERS_PER_PAGE));
            displayPagination(processed.length);
            return;
        }

        const params = new URLSearchParams({
            category: selectedCategories,
            page: String(page),
            limit: String(PAPERS_PER_PAGE),
            sortOrder: "descending"
        });

        if (currentSearchQuery.trim()) {
            params.set("q", currentSearchQuery.trim());
        }

        // Newest is handled by the backend.
        if (currentSort === "newest") {
            params.set("sortBy", "submittedDate");
        }

        const response = await fetch(
            `${PAPERS_API_URL}?${params.toString()}`
        );

        if (!response.ok) {
            throw new Error(
                `Failed to fetch papers. Status: ${response.status}`
            );
        }

        const result = await response.json();

        if (!result.success || !Array.isArray(result.data)) {
            throw new Error("Invalid API response");
        }

        papers = result.data.map(mapApiPaper);

        currentPage = result.pagination.page;
        totalPages = result.pagination.totalPages;

        console.log("Research papers loaded:", papers.length);
        console.log("Pagination:", result.pagination);

        const sortedPapers = sortPapersLocally(papers);

        displayPapers(sortedPapers);
        displayPagination(result.pagination.totalResults);

    } catch (error) {

        console.error("Error fetching research papers:", error);

        papersList.innerHTML = `
            <p class="papers-empty">
                Unable to load research papers.
                Please try again later.
            </p>
        `;

    }
}


/* =========================================
   PAPER STORAGE KEY - REVIEWS ONLY
========================================= */

function getPaperKey(paper) {

    return paper.url ||
        paper.arxivId ||
        paper.openalexId ||
        paper._id;

}

function getPaperTargetId(paper) {

    if (!paper) return "";

    return String(paper._id || getPaperKey(paper));

}


/* =========================================
   RATING FILTER + SORT (client-side, using TechHubReviews)
========================================= */

function getPaperAverageRating(paper) {
    if (!window.TechHubReviews) return 0;
    return window.TechHubReviews.getAverageRating("Paper", getPaperTargetId(paper));
}

function getPaperReviewCount(paper) {
    if (!window.TechHubReviews) return 0;
    return window.TechHubReviews.getReviewCount("Paper", getPaperTargetId(paper));
}

function getPaperRatedReviewCount(paper) {
    if (!window.TechHubReviews) return 0;
    // Average is based on reviews with rating > 0; use review count only as a secondary signal.
    // We infer "has rating" from average > 0 or display containing a rating.
    return getPaperAverageRating(paper) > 0 ? 1 : 0;
}

function hasPaperRating(paper) {
    return getPaperAverageRating(paper) > 0;
}

function applyPaperRatingFilter(papersToFilter) {
    if (currentRatingMin <= 0) return [...papersToFilter];

    return papersToFilter.filter((paper) => {
        const avg = getPaperAverageRating(paper);
        // Papers with no ratings (avg 0) must not pass a minimum-rating filter.
        return hasPaperRating(paper) && avg >= currentRatingMin;
    });
}

function sortPapersLocally(papersToSort) {

    const sortedPapers = [...papersToSort];

    if (!window.TechHubReviews) return sortedPapers;

    const byNewest = (a, b) => {
        const da = new Date(a.publishedDate || a.year || 0).getTime() || 0;
        const db = new Date(b.publishedDate || b.year || 0).getTime() || 0;
        return db - da;
    };

    if (currentSort === "rating" || currentSort === "highest-rated") {

        sortedPapers.sort((a, b) => {
            const aHas = hasPaperRating(a);
            const bHas = hasPaperRating(b);
            if (aHas !== bHas) return aHas ? -1 : 1; // unrated last
            const diff = getPaperAverageRating(b) - getPaperAverageRating(a);
            if (diff !== 0) return diff;
            const reviewDiff = getPaperReviewCount(b) - getPaperReviewCount(a);
            if (reviewDiff !== 0) return reviewDiff;
            return byNewest(a, b);
        });

    } else if (currentSort === "lowest-rated") {

        sortedPapers.sort((a, b) => {
            const aHas = hasPaperRating(a);
            const bHas = hasPaperRating(b);
            if (aHas !== bHas) return aHas ? -1 : 1; // unrated last (not treated as 0)
            const diff = getPaperAverageRating(a) - getPaperAverageRating(b);
            if (diff !== 0) return diff;
            const reviewDiff = getPaperReviewCount(a) - getPaperReviewCount(b);
            if (reviewDiff !== 0) return reviewDiff;
            return byNewest(a, b);
        });

    } else if (currentSort === "reviews") {

        sortedPapers.sort((a, b) => {
            const diff = getPaperReviewCount(b) - getPaperReviewCount(a);
            if (diff !== 0) return diff;
            const avgDiff = getPaperAverageRating(b) - getPaperAverageRating(a);
            if (avgDiff !== 0) return avgDiff;
            return byNewest(a, b);
        });

    }

    return sortedPapers;
}
/* =========================================
   DISPLAY PAPERS
========================================= */

function displayPapers(papersToDisplay) {

    papersList.innerHTML = "";

    if (!papersToDisplay || papersToDisplay.length === 0) {

        papersList.innerHTML = `
            <p class="papers-empty">
                No research papers found.
            </p>
        `;

        return;
    }

    papersToDisplay.forEach(paper => {

        const paperTargetId = getPaperTargetId(paper);

        // Get rating summary from the shared reviews cache
        const averageRating = window.TechHubReviews
            ? window.TechHubReviews.getAverageRating("Paper", paperTargetId)
            : 0;

        const ratingDisplay = window.TechHubReviews
            ? window.TechHubReviews.getRatingDisplay("Paper", paperTargetId)
            : "No ratings yet";

        // Create paper card
        const paperCard = document.createElement("article");

        paperCard.className =
            "content-card item-card item-card--paper";

        // Keep the MongoDB ID on the card for saved-item updates
        paperCard.dataset.paperId = paper._id ? String(paper._id) : "";

        // Search and filtering data
        paperCard.dataset.name = paper.title;
        paperCard.dataset.author = paper.authors;

        paperCard.dataset.tags = [
            paper.category,
            paper.source,
            paper.description,
            ...(paper.categories || [])
        ].join(" ");

        paperCard.dataset.type = "paper";
        paperCard.dataset.category = paper.categorySlug;
        paperCard.dataset.rating = averageRating ? averageRating.toFixed(1) : "0";

        // Create card structure
        paperCard.innerHTML = `
            <div class="item-card__header">

                <span class="item-card__tag paper-category"></span>

                <span class="item-card__meta paper-meta"></span>

            </div>

            <h3 class="item-card__title paper-title"></h3>

            <p class="item-card__authors paper-authors"></p>

            <p class="item-card__description paper-description"></p>

            <div class="paper-card__rating"></div>

            <div class="item-card__footer">

                <span class="item-card__meta">
                    Research Paper
                </span>

                <div class="paper-card__actions">

                    <a
                        class="item-card__button paper-link"
                        target="_blank"
                        rel="noopener noreferrer"
                    >
                        Read Paper &#8599;
                    </a>

                    <a
                        class="item-card__button openalex-link"
                        target="_blank"
                        rel="noopener noreferrer"
                        hidden
                    >
                        View on OpenAlex &#8599;
                    </a>

                    <button
                        type="button"
                        class="item-card__button paper-card-save"
                    >
                        Add to List
                    </button>

                </div>

            </div>
        `;

        // Insert API data safely
        paperCard.querySelector(".paper-category").textContent =
            paper.category;

        paperCard.querySelector(".paper-meta").textContent =
            `${paper.source} · ${paper.year || "Unknown year"}`;

        paperCard.querySelector(".paper-title").textContent =
            paper.title;

        paperCard.querySelector(".paper-authors").textContent =
            paper.authors;

        paperCard.querySelector(".paper-description").textContent =
            paper.description;

        paperCard.querySelector(".paper-card__rating").textContent =
            ratingDisplay;

        // Read Paper link
        const paperLink = paperCard.querySelector(".paper-link");
        paperLink.href = paper.url;

        // OpenAlex alternative link
        const openAlexLink = paperCard.querySelector(".openalex-link");

        if (paper.openalexId) {

            openAlexLink.href =
                `https://openalex.org/${paper.openalexId}`;

            openAlexLink.style.display = "inline";

        } else {

            openAlexLink.style.display = "none";

        }

        // Saved Items button
        const saveButton = paperCard.querySelector(".paper-card-save");

        saveButton.textContent = isPaperSaved(paper)
            ? "Remove from List"
            : "Add to List";

        saveButton.addEventListener("click", async event => {

            event.stopPropagation();

            saveButton.disabled = true;

            const success = await togglePaperSaved(paper);

            if (success) {
                updatePaperSaveButtons(paper);
            }

            saveButton.disabled = false;

        });

        papersList.appendChild(paperCard);

        // Open paper details modal
        paperCard.addEventListener("click", event => {

            if (
                event.target.closest(".paper-link") ||
                event.target.closest(".openalex-link") ||
                event.target.closest(".paper-card-save")
            ) {
                return;
            }

            openPaperModal(paper);

        });

    });

}


/* =========================================
   DISPLAY PAGINATION
========================================= */

function displayPagination(totalResults) {

    paginationContainer.innerHTML = "";

    if (totalPages <= 1) {
        return;
    }

    const countText = typeof totalResults === "number"
        ? ` (${totalResults} results)`
        : "";

    paginationContainer.innerHTML = `
        <button
            class="pagination-btn"
            id="prev-page"
            ${currentPage === 1 ? "disabled" : ""}
        >
            Previous
        </button>

        <span class="pagination-info">
            Page ${currentPage} of ${totalPages}${countText}
        </span>

        <button
            class="pagination-btn"
            id="next-page"
            ${currentPage === totalPages ? "disabled" : ""}
        >
            Next
        </button>
    `;

    document.getElementById("prev-page")
        .addEventListener("click", () => {
            if (currentPage > 1) {
                fetchPapers(currentPage - 1);
            }
        });

    document.getElementById("next-page")
        .addEventListener("click", () => {
            if (currentPage < totalPages) {
                fetchPapers(currentPage + 1);
            }
        });
}


let paperFeedback = null;


/* =========================================
   CREATE PAPER DETAILS MODAL
========================================= */

function createPaperModal() {

    const modal = document.createElement("div");

    modal.id = "paper-modal";
    modal.className = "paper-modal";

    modal.innerHTML = `
        <div class="paper-modal__overlay"></div>

        <div class="paper-modal__content">

            <button
                class="paper-modal__close"
                aria-label="Close modal"
            >
                &times;
            </button>

            <div class="paper-modal__body">

                <h2 class="paper-modal__title"></h2>

                <p class="paper-modal__description"></p>

                <p class="paper-modal__authors"></p>

                <p class="paper-modal__meta"></p>

                <div class="paper-modal__actions">

                    <a
                        class="item-card__button paper-modal__link"
                        href="#"
                        target="_blank"
                        rel="noopener noreferrer"
                    >
                        Read Paper &#8599;
                    </a>

                    <a
                        class="item-card__button paper-modal__openalex-link"
                        href="#"
                        target="_blank"
                        rel="noopener noreferrer"
                    >
                        View on OpenAlex &#8599;
                    </a>

                    <button
                        type="button"
                        class="item-card__button"
                        id="add-to-list-btn"
                    >
                        Add to List
                    </button>

                </div>

            </div>

        </div>
    `;

    document.body.appendChild(modal);

    // Close modal
    modal.querySelector(".paper-modal__close")
        .addEventListener("click", closePaperModal);

    modal.querySelector(".paper-modal__overlay")
        .addEventListener("click", closePaperModal);


    /* ADD OR REMOVE PAPER FROM SAVED ITEMS */

    modal.querySelector("#add-to-list-btn")
        .addEventListener("click", async () => {

            const addToListButton = modal.querySelector(
                "#add-to-list-btn"
            );

            if (!currentPaper) return;

            addToListButton.disabled = true;

            const success = await togglePaperSaved(currentPaper);

            if (success) {
                updatePaperSaveButtons(currentPaper);
            }

            addToListButton.disabled = false;

        });


    /* SHARED RATING, REVIEWS & COMMENTS */

    if (window.TechHubReviews) {
        paperFeedback = window.TechHubReviews.createFeedbackSection({
            targetType: "Paper",
            mount: modal.querySelector(".paper-modal__body"),
            onChange: () => {
                // Re-apply current rating filter/sort without an extra API request.
                if (isClientSidePaperProcessingActive()) {
                    const processed = sortPapersLocally(applyPaperRatingFilter(papers));
                    totalPages = Math.max(1, Math.ceil(processed.length / PAPERS_PER_PAGE));
                    currentPage = Math.min(Math.max(1, currentPage), totalPages);
                    displayPapers(processed.slice((currentPage - 1) * PAPERS_PER_PAGE, currentPage * PAPERS_PER_PAGE));
                    displayPagination(processed.length);
                } else {
                    displayPapers(sortPapersLocally(papers));
                }
            },
        });
    } else {
        console.error("Shared reviews module is not loaded.");
    }

}


/* =========================================
   OPEN PAPER MODAL
========================================= */

function openPaperModal(paper) {

    currentPaper = paper;

    const addToListButton = document.getElementById(
        "add-to-list-btn"
    );

    addToListButton.textContent = isPaperSaved(paper)
        ? "Remove from List"
        : "Add to List";

    const modal = document.getElementById("paper-modal");

    modal.querySelector(".paper-modal__title").textContent =
        paper.title || "";

    // Keep the full, original paper description/abstract intact.
    modal.querySelector(".paper-modal__description").textContent =
        paper.description || "";

    modal.querySelector(".paper-modal__authors").textContent =
        paper.authors || "Unknown authors";

    const metaParts = [
        paper.category,
        paper.source,
        paper.year ? String(paper.year) : "",
    ].filter(Boolean);

    modal.querySelector(".paper-modal__meta").textContent =
        metaParts.join(" · ");

    const readPaperLink = modal.querySelector(".paper-modal__link");

    if (paper.url) {
        readPaperLink.href = paper.url;
        readPaperLink.style.display = "inline-flex";
    } else {
        readPaperLink.style.display = "none";
    }

    const openAlexLink = modal.querySelector(
        ".paper-modal__openalex-link"
    );

    if (paper.openalexId) {
        openAlexLink.href = `https://openalex.org/${paper.openalexId}`;
        openAlexLink.style.display = "inline-flex";
    } else {
        openAlexLink.style.display = "none";
    }

    if (paperFeedback) {
        paperFeedback.setTarget(getPaperTargetId(paper));
    }

    modal.classList.add("active");

    document.body.classList.add("modal-open");

}


/* =========================================
   CLOSE PAPER MODAL
========================================= */

function closePaperModal() {

    document.getElementById("paper-modal")
        .classList.remove("active");

    document.body.classList.remove("modal-open");

}


/* =========================================
   SEARCH, FILTER AND SORT
========================================= */

function initializePaperSearchAndSort() {

    const searchInput = document.getElementById("searchInput");
    const sortFilter = document.getElementById("sortFilter");
    const categoryFilter = document.getElementById("categoryFilter");
    const ratingFilter = document.getElementById("ratingFilter");

    let searchDebounceTimer;

    // Add Lowest Rated option for Papers (shared component only has Highest Rated).
    if (sortFilter && !sortFilter.querySelector('option[value="lowest-rated"]')) {
        const opt = document.createElement("option");
        opt.value = "lowest-rated";
        opt.textContent = "Lowest Rated";
        const highest = sortFilter.querySelector('option[value="rating"]');
        if (highest && highest.nextSibling) {
            highest.parentNode.insertBefore(opt, highest.nextSibling);
        } else {
            sortFilter.appendChild(opt);
        }
    }

    // Backend search
    if (searchInput) {
        searchInput.addEventListener("input", () => {

            clearTimeout(searchDebounceTimer);

            currentSearchQuery = searchInput.value.trim();

            searchDebounceTimer = setTimeout(() => {
                fetchPapers(1);
            }, 400);

        });
    }

    // Category filtering
    if (categoryFilter) {
        categoryFilter.addEventListener("change", () => {

            currentCategory = categoryFilter.value;

            fetchPapers(1);

        });
    }

    // Rating filtering (uses review averages from TechHubReviews)
    if (ratingFilter) {
        ratingFilter.addEventListener("change", () => {
            currentRatingMin = Number(ratingFilter.value) || 0;
            fetchPapers(1);
        });
    }

    // Sorting
    if (sortFilter) {
        sortFilter.addEventListener("change", () => {

            currentSort = sortFilter.value;

            // Rating/reviews sorting and rating filtering need the full matching
            // result set, so fetchPapers handles both modes.
            fetchPapers(1);

        });
    }

}


/* =========================================
   INITIALIZE PAPERS PAGE
========================================= */

async function initializePapersPage() {

    await loadPageComponents();
    await loadSearchFilter();

    createPaperModal();

    initializePaperSearchAndSort();

    // Load reviews before displaying papers so ratings are accurate
    if (window.TechHubReviews) {
        await window.TechHubReviews.fetchReviewsForType("Paper", {
            force: true,
        });
    }

    // Load saved items before displaying papers
    await fetchSavedItems();

    await fetchPapers();
}

document.addEventListener(
    "DOMContentLoaded",
    initializePapersPage
);