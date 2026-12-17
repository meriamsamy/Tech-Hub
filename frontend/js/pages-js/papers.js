/* =========================================
   CONFIGURATION
========================================= */

const PAPERS_API_URL = "http://localhost:5000/api/papers";
const SAVED_ITEMS_API_URL = "http://localhost:5000/api/profile/saved-items";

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

async function fetchPapers(page = 1) {

    papersList.innerHTML = `
        <p class="papers-empty">
            Loading research papers...
        </p>
    `;

    const selectedCategories = currentCategory === "all"
        ? "all"
        : (filterCategoryMapping[currentCategory] || []).join(",");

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

    try {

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
        displayPagination();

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


/* =========================================
   SORT PAPERS LOCALLY
========================================= */

function sortPapersLocally(papersToSort) {

    const allReviews = JSON.parse(
        localStorage.getItem("paperReviews")
    ) || {};

    const sortedPapers = [...papersToSort];

    if (currentSort === "rating") {

        sortedPapers.sort((a, b) => {

            const reviewsA = allReviews[getPaperKey(a)] || [];
            const reviewsB = allReviews[getPaperKey(b)] || [];

            const ratingsA = reviewsA.filter(r => r.rating > 0);
            const ratingsB = reviewsB.filter(r => r.rating > 0);

            const averageA = ratingsA.length
                ? ratingsA.reduce((sum, r) => sum + r.rating, 0) / ratingsA.length
                : 0;

            const averageB = ratingsB.length
                ? ratingsB.reduce((sum, r) => sum + r.rating, 0) / ratingsB.length
                : 0;

            return averageB - averageA;
        });

    } else if (currentSort === "reviews") {

        sortedPapers.sort((a, b) => {

            const reviewsA = allReviews[getPaperKey(a)] || [];
            const reviewsB = allReviews[getPaperKey(b)] || [];

            return reviewsB.length - reviewsA.length;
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

        const paperKey = getPaperKey(paper);

        // Get reviews for current paper
        const allReviews = JSON.parse(
            localStorage.getItem("paperReviews")
        ) || {};

        const paperReviews = allReviews[paperKey] || [];

        // Calculate average rating
        const ratedReviews = paperReviews.filter(
            review => review.rating > 0
        );

        const totalRating = ratedReviews.reduce(
            (sum, review) => sum + review.rating,
            0
        );

        const averageRating = ratedReviews.length > 0
            ? (totalRating / ratedReviews.length).toFixed(1)
            : null;

        const ratingDisplay = ratedReviews.length > 0
            ? `⭐ ${averageRating} (${ratedReviews.length} Ratings)`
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
        paperCard.dataset.rating = averageRating || "0";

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
                        Read Paper ↗
                    </a>

                    <a
                        class="item-card__button openalex-link"
                        target="_blank"
                        rel="noopener noreferrer"
                        hidden
                    >
                        View on OpenAlex ↗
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

function displayPagination() {

    paginationContainer.innerHTML = "";

    if (totalPages <= 1) {
        return;
    }

    paginationContainer.innerHTML = `
        <button
            class="pagination-btn"
            id="prev-page"
            ${currentPage === 1 ? "disabled" : ""}
        >
            Previous
        </button>

        <span class="pagination-info">
            Page ${currentPage} of ${totalPages}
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

                <p class="paper-modal__authors"></p>

                <p class="paper-modal__description"></p>

                <div class="paper-modal__actions">

                    <button
                        class="item-card__button"
                        id="add-to-list-btn"
                    >
                        Add to List
                    </button>

                    <button
                        class="item-card__button"
                        id="add-review-btn"
                    >
                        Add Review
                    </button>

                </div>

                <div class="paper-modal__comments">

                    <h3>Comments & Reviews</h3>

                    <div id="review-form-container"></div>

                    <div id="reviews-list"></div>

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


    /* SHOW REVIEW FORM */

    modal.querySelector("#add-review-btn")
        .addEventListener("click", () => {

            const formContainer = modal.querySelector(
                "#review-form-container"
            );

            formContainer.innerHTML = `
                <form class="review-form" id="paper-review-form">

                    <h4 class="review-form__title">
                        Write Your Review
                    </h4>

                    <div class="review-form__rating">

                        <p>Your Rating</p>

                        <div class="review-stars">

                            <button type="button" class="review-star" data-rating="1">★</button>
                            <button type="button" class="review-star" data-rating="2">★</button>
                            <button type="button" class="review-star" data-rating="3">★</button>
                            <button type="button" class="review-star" data-rating="4">★</button>
                            <button type="button" class="review-star" data-rating="5">★</button>

                        </div>

                    </div>

                    <div class="review-form__field">

                        <label for="review-text">
                            Your Review
                        </label>

                        <textarea
                            id="review-text"
                            placeholder="Share your thoughts about this paper..."
                        ></textarea>

                    </div>

                    <button
                        type="submit"
                        class="review-form__submit"
                    >
                        Submit Review
                    </button>

                </form>
            `;


            // Star Rating Interaction
            let selectedRating = 0;

            const stars = formContainer.querySelectorAll(
                ".review-star"
            );

            stars.forEach(star => {

                star.addEventListener("click", () => {

                    selectedRating = Number(star.dataset.rating);

                    stars.forEach(item => {

                        const rating = Number(item.dataset.rating);

                        item.classList.toggle(
                            "active",
                            rating <= selectedRating
                        );

                    });

                });

            });


            // Submit Review
            formContainer.querySelector("#paper-review-form")
                .addEventListener("submit", event => {

                    event.preventDefault();

                    const reviewText = formContainer
                        .querySelector("#review-text")
                        .value.trim();

                    if (selectedRating === 0 && !reviewText) {

                        alert("Please add a rating or write a review!");

                        return;

                    }

                    let allReviews = JSON.parse(
                        localStorage.getItem("paperReviews")
                    ) || {};

                    const paperId = getPaperKey(currentPaper);

                    if (!allReviews[paperId]) {
                        allReviews[paperId] = [];
                    }

                    allReviews[paperId].push({

                        rating: selectedRating,

                        comment: reviewText,

                        date: new Date().toLocaleDateString()

                    });

                    localStorage.setItem(
                        "paperReviews",
                        JSON.stringify(allReviews)
                    );

                    alert("Your review has been submitted!");

                    formContainer.innerHTML = "";

                    displayPapers(papers);

                    displayReviews();

                });

        });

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
        paper.title;

    modal.querySelector(".paper-modal__authors").textContent =
        paper.authors;

    modal.querySelector(".paper-modal__description").textContent =
        paper.description;

    displayReviews();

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
   DISPLAY PAPER REVIEWS
========================================= */

function displayReviews() {

    const reviewsList = document.getElementById("reviews-list");

    const allReviews = JSON.parse(
        localStorage.getItem("paperReviews")
    ) || {};

    const paperReviews = allReviews[
        getPaperKey(currentPaper)
    ] || [];

    reviewsList.innerHTML = "";

    if (paperReviews.length === 0) {

        reviewsList.innerHTML = `
            <p class="profile-empty">
                No reviews yet. Be the first to review this paper!
            </p>
        `;

        return;

    }

    paperReviews.forEach((review, index) => {

        const reviewCard = document.createElement("div");

        reviewCard.className = "review-card";

        reviewCard.innerHTML = `
            <div class="review-card__header">

                <span class="review-card__stars"></span>

                <span class="review-card__date"></span>

            </div>

            <p class="review-card__comment"></p>

            <button class="review-card__delete">
                Delete
            </button>
        `;

        reviewCard.querySelector(".review-card__stars")
            .textContent = review.rating
                ? "★".repeat(review.rating) +
                  "☆".repeat(5 - review.rating)
                : "";

        reviewCard.querySelector(".review-card__date")
            .textContent = review.date;

        const commentElement = reviewCard.querySelector(
            ".review-card__comment"
        );

        if (review.comment) {
            commentElement.textContent = review.comment;
        } else {
            commentElement.remove();
        }

        // Delete Review
        reviewCard.querySelector(".review-card__delete")
            .addEventListener("click", () => {

                const updatedReviews = JSON.parse(
                    localStorage.getItem("paperReviews")
                ) || {};

                updatedReviews[
                    getPaperKey(currentPaper)
                ].splice(index, 1);

                localStorage.setItem(
                    "paperReviews",
                    JSON.stringify(updatedReviews)
                );

                displayReviews();
                displayPapers(papers);

            });

        reviewsList.appendChild(reviewCard);

    });

}


/* =========================================
   SEARCH, FILTER AND SORT
========================================= */

function initializePaperSearchAndSort() {

    const searchInput = document.getElementById("searchInput");
    const sortFilter = document.getElementById("sortFilter");
    const categoryFilter = document.getElementById("categoryFilter");

    let searchDebounceTimer;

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

    // Sorting
    if (sortFilter) {
        sortFilter.addEventListener("change", () => {

            currentSort = sortFilter.value;

            if (currentSort === "default" || currentSort === "newest") {
                fetchPapers(1);
            } else {
                displayPapers(sortPapersLocally(papers));
            }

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

    // Load saved items before displaying papers
    await fetchSavedItems();

    await fetchPapers();
}

document.addEventListener(
    "DOMContentLoaded",
    initializePapersPage
);