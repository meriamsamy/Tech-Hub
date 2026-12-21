// Load Navbar and Footer

async function loadPageComponents() {
    const isSubPage = window.location.pathname.includes("/pages/");
    const basePath = isSubPage ? "../" : "";

    const navbar = document.getElementById("navbar-container");
    const footer = document.getElementById("footer-container");

    // Load Navbar
    if (navbar) {
        try {
            const response = await fetch(`${basePath}components/navbar.html`);

            if (!response.ok) {
                throw new Error("Failed to load navbar");
            }

            navbar.innerHTML = await response.text();

            navbar.querySelectorAll(".nav-link, .cta-button").forEach(link => {
                const href = link.getAttribute("href");

                if (isSubPage && href && !href.startsWith("../")) {
                    link.setAttribute("href", "../" + href);
                }
            });

        } catch (error) {
            console.error("Navbar loading error:", error);
        }
    }

    // Load Footer
    if (footer) {
        try {
            const response = await fetch(`${basePath}components/footer.html`);

            if (!response.ok) {
                throw new Error("Failed to load footer");
            }

            footer.innerHTML = await response.text();

            // Fix footer image paths
            footer.querySelectorAll("img").forEach(img => {
                const src = img.getAttribute("src");

                if (isSubPage && src && !src.startsWith("../")) {
                    img.setAttribute("src", "../" + src);
                }
            });

            // Apply current theme to footer icons
            if (typeof updateThemeIcons === "function") {
                const currentTheme = document.body.classList.contains("dark-theme")
                    ? "dark"
                    : "light";

                updateThemeIcons(currentTheme);
            }

        } catch (error) {
            console.error("Footer loading error:", error);
        }
    }
}

loadPageComponents();


// ======================================================
// SAVED ITEMS - BACKEND INTEGRATION
// ======================================================

const SAVED_ITEMS_API_URL = "http://localhost:5000/api/profile/saved-items";

let savedItems = [];

function getAuthHeaders() {
    const token = localStorage.getItem("token");

    return {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token}`
    };
}


// Fetch saved items belonging to the logged-in user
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


// Check whether a model is already saved
function isModelSaved(model) {

    return savedItems.some(item =>
        item.itemType === "Model" &&
        item.externalId === model.id &&
        item.source === "huggingface"
    );
}


// Save a model
async function saveModel(model) {

    if (!localStorage.getItem("token")) {
        alert("Please log in to save models.");
        return false;
    }

    try {
        const response = await fetch(SAVED_ITEMS_API_URL, {
            method: "POST",
            headers: getAuthHeaders(),
            body: JSON.stringify({
                itemType: "Model",
                externalId: model.id,
                source: "huggingface",
                title: model.name,
                url: model.url
            })
        });

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.message || "Failed to save model");
        }

        await fetchSavedItems();

        return true;

    } catch (error) {
        console.error("Error saving model:", error);
        alert(error.message);
        return false;
    }
}


// Remove a saved model
async function unsaveModel(model) {

    try {
        const params = new URLSearchParams({
            itemType: "Model",
            externalId: model.id,
            source: "huggingface"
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
            throw new Error(result.message || "Failed to remove model");
        }

        await fetchSavedItems();

        return true;

    } catch (error) {
        console.error("Error removing model:", error);
        alert(error.message);
        return false;
    }
}


// Toggle save/remove
async function toggleModelSaved(model) {

    if (isModelSaved(model)) {
        return await unsaveModel(model);
    }

    return await saveModel(model);
}


// Update save buttons in both card and modal
function updateModelSaveButtons(model) {

    const buttonText = isModelSaved(model)
        ? "Remove from List"
        : "Add to List";

    const card = [...document.querySelectorAll(".item-card--model")]
        .find(card => card.dataset.modelId === model.id);

    if (card) {
        const cardButton = card.querySelector(".model-card-add-to-list");

        if (cardButton) {
            cardButton.textContent = buttonText;
        }
    }

    if (currentModel && currentModel.id === model.id) {
        const modalButton = document.querySelector(".model-add-to-list");

        if (modalButton) {
            modalButton.textContent = buttonText;
        }
    }
}


// ======================================================
// 1. AI MODELS DATA
// ======================================================

let models = [];

function normalizeApiModel(apiModel) {

    return {
        id: apiModel.id,
        name: apiModel.name,
        company: apiModel.author || "Unknown",
        year: apiModel.lastModified
            ? new Date(apiModel.lastModified).getFullYear()
            : "N/A",
        category: apiModel.task || "Other",
        description: apiModel.description || "Description not provided by the developer.",
        url: `https://huggingface.co/${apiModel.id}`,
        downloads: apiModel.downloads || 0,
        likes: apiModel.likes || 0
    };
}


async function fetchModels() {

    try {
        const response = await fetch("http://localhost:5000/api/models?limit=50");

        if (!response.ok) {
            throw new Error("Failed to fetch models");
        }

        const result = await response.json();

        models = result.data.map(normalizeApiModel);

        displayModels(models);

    } catch (error) {
        console.error("Models loading error:", error);

        modelsList.innerHTML = `
            <p class="models-empty">
                Failed to load AI models. Please try again later.
            </p>
        `;
    }
}


// ======================================================
// 2. GET MODELS CONTAINER
// ======================================================

const modelsList = document.getElementById("models-list");
// ======================================================
// MODELS PAGINATION
// ======================================================

const MODELS_PER_PAGE = 10;

let currentModelPage = 1;
let filteredModels = [];

const modelsPagination = document.createElement("div");
modelsPagination.className = "models-pagination";

modelsList.insertAdjacentElement("afterend", modelsPagination);

// Current Selected Model
let currentModel = null;


// ======================================================
// 3. DISPLAY MODELS
// ======================================================

function getModelRating(modelName) {

    const allReviews = JSON.parse(localStorage.getItem("modelReviews")) || {};
    const reviews = allReviews[modelName] || [];

    const ratedReviews = reviews.filter(review => review.rating > 0);

    if (ratedReviews.length === 0) {
        return "No ratings yet";
    }

    const average = (
        ratedReviews.reduce((sum, review) => sum + review.rating, 0) /
        ratedReviews.length
    ).toFixed(1);

    return `⭐ ${average} / 5 (${ratedReviews.length} Ratings)`;
}


function displayModels(modelsToDisplay) {

    // Store filtered models
    filteredModels = modelsToDisplay;

    // Reset page if current page exceeds available pages
    const totalPages = Math.ceil(
        filteredModels.length / MODELS_PER_PAGE
    );

    if (currentModelPage > totalPages) {
        currentModelPage = Math.max(1, totalPages);
    }

    modelsList.innerHTML = "";
    modelsPagination.innerHTML = "";

    if (filteredModels.length === 0) {
        modelsList.innerHTML = `
            <p class="models-empty">
                No AI models found.
            </p>
        `;
        return;
    }

    // Get models for current page
    const startIndex = (currentModelPage - 1) * MODELS_PER_PAGE;

    const currentModels = filteredModels.slice(
        startIndex,
        startIndex + MODELS_PER_PAGE
    );

    currentModels.forEach((model) => {

        const modelCard = document.createElement("article");

        modelCard.className = "content-card item-card item-card--model";

        modelCard.dataset.modelId = model.id;

        modelCard.innerHTML = `
            <div class="item-card__header">

                <span class="item-card__tag">
                    ${model.category}
                </span>

                <span class="item-card__meta">
                    ${model.year}
                </span>

            </div>

            <h3 class="item-card__title">
                ${model.name}
            </h3>

            <div class="model-card-rating" data-model="${model.name}">
            </div>

            <p class="item-card__authors">
                Developed by ${model.company}
            </p>

            <p class="item-card__description">
                ${model.description}
            </p>

            <div class="item-card__footer">

                <span class="item-card__meta">
                    AI Model
                </span>

                <a
                    href="${model.url}"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="item-card__button"
                >
                    View Model ↗
                </a>

                <button class="item-card__button model-card-add-to-list">
                    Add to List
                </button>

            </div>
        `;

        modelsList.appendChild(modelCard);

        // Display model rating
        modelCard.querySelector(".model-card-rating").textContent =
            getModelRating(model.name);

        // Saved Items Button
        const addToListButton = modelCard.querySelector(
            ".model-card-add-to-list"
        );

        addToListButton.textContent = isModelSaved(model)
            ? "Remove from List"
            : "Add to List";

        addToListButton.addEventListener("click", async (event) => {

            event.stopPropagation();

            addToListButton.disabled = true;

            const success = await toggleModelSaved(model);

            if (success) {
                updateModelSaveButtons(model);
            }

            addToListButton.disabled = false;

        });

        // Open model modal when clicking the card
        modelCard.addEventListener("click", (event) => {

            if (
                event.target.closest("a") ||
                event.target.closest("button")
            ) {
                return;
            }

            openModelModal(model);

        });

    });

    displayModelsPagination();
}

// ======================================================
// DISPLAY MODELS PAGINATION
// ======================================================

function displayModelsPagination() {

    modelsPagination.innerHTML = "";

    const totalPages = Math.ceil(
        filteredModels.length / MODELS_PER_PAGE
    );

    if (totalPages <= 1) {
        return;
    }

    modelsPagination.innerHTML = `
        <button
            class="pagination-btn"
            id="models-prev-page"
            ${currentModelPage === 1 ? "disabled" : ""}
        >
            Previous
        </button>

        <span class="pagination-info">
            Page ${currentModelPage} of ${totalPages}
        </span>

        <button
            class="pagination-btn"
            id="models-next-page"
            ${currentModelPage === totalPages ? "disabled" : ""}
        >
            Next
        </button>
    `;

    document.getElementById("models-prev-page")
        .addEventListener("click", () => {

            if (currentModelPage > 1) {

                currentModelPage--;

                displayModels(filteredModels);

            }

        });

    document.getElementById("models-next-page")
        .addEventListener("click", () => {

            if (currentModelPage < totalPages) {

                currentModelPage++;

                displayModels(filteredModels);

            }

        });

}

// ======================================================
// 4. LOAD SEARCH AND FILTERS
// ======================================================

async function loadSearchFilter() {

    const container = document.getElementById("searching-filtering-container");

    if (!container) return;

    try {
        const response = await fetch("../components/searching-filtering.html");

        if (!response.ok) {
            throw new Error("Failed to load search and filters");
        }

        container.innerHTML = await response.text();

        setupModelFilters();

    } catch (error) {
        console.error(error);
    }
}


function getAverageRating(modelName) {

    const allReviews = JSON.parse(localStorage.getItem("modelReviews")) || {};
    const reviews = allReviews[modelName] || [];

    const ratedReviews = reviews.filter(review => review.rating > 0);

    if (ratedReviews.length === 0) {
        return 0;
    }

    const total = ratedReviews.reduce((sum, review) => sum + review.rating, 0);

    return total / ratedReviews.length;
}


// ======================================================
// 5. SETUP MODEL FILTERS
// ======================================================

function setupModelFilters() {

    const searchInput = document.getElementById("searchInput");
    const categoryFilter = document.getElementById("categoryFilter");
    const sortFilter = document.getElementById("sortFilter");
    const ratingFilter = document.getElementById("ratingFilter");

    ratingFilter.innerHTML = `
        <option value="0">Any Rating</option>
        <option value="4">⭐ 4+</option>
        <option value="3">⭐ 3+</option>
            `;

    // Remove filters not supported by model data
    document.getElementById("typeFilter")
        ?.closest(".filter-group")
        ?.remove();


    // Add actual model categories
    const categories = [...new Set(models.map(model => model.category))];

    categoryFilter.innerHTML = `
        <option value="all">All Categories</option>
        ${categories.map(category => `
            <option value="${category}">${category}</option>
        `).join("")}
    `;

    // Keep only supported sorting options
    sortFilter.innerHTML = `
        <option value="default">Default</option>
        <option value="newest">Newest</option>
        <option value="highest-rated">Highest Rated</option>
    `;


    function filterModels() {

        const searchValue = searchInput.value.toLowerCase().trim();
        const selectedCategory = categoryFilter.value;
        const selectedSort = sortFilter.value;
        const selectedRating = Number(ratingFilter.value);

        // Search and Category Filter
        let filteredModels = models.filter(model => {

            const searchableText = `
                ${model.name}
                ${model.company}
                ${model.description}
                ${model.category}
            `.toLowerCase();

            const matchesSearch = searchableText.includes(searchValue);

            const matchesCategory =
                selectedCategory === "all" ||
                model.category === selectedCategory;

            return matchesSearch && matchesCategory;
        });

        // Rating Filter
        filteredModels = filteredModels.filter(model => {
            return selectedRating === 0 ||
                getAverageRating(model.name) >= selectedRating;
        });

        // Sorting
        if (selectedSort === "newest") {
            filteredModels.sort((a, b) => b.year - a.year);
        }

        if (selectedSort === "highest-rated" || selectedSort === "rating") {
            filteredModels.sort((a, b) => {
                return getAverageRating(b.name) - getAverageRating(a.name);
            });
        }

        if (selectedSort === "reviews") {
            filteredModels.sort((a, b) => {
                return getReviewCount(b.name) - getReviewCount(a.name);
            });
        }

        currentModelPage = 1;
        displayModels(filteredModels);
    }

    // Event Listeners
    searchInput.addEventListener("input", filterModels);
    categoryFilter.addEventListener("change", filterModels);
    sortFilter.addEventListener("change", filterModels);
    ratingFilter.addEventListener("change", filterModels);
}


// ======================================================
// 6. CREATE MODEL DETAILS MODAL
// ======================================================

function createModelModal() {

    const modal = document.createElement("div");

    modal.className = "model-modal";
    modal.id = "model-modal";

    modal.innerHTML = `
        <div class="model-modal__overlay"></div>

        <div class="model-modal__content">

            <button class="model-modal__close">
                &times;
            </button>

            <div class="model-modal__body">

                <h2 class="model-modal__title"></h2>

                <p class="model-modal__description"></p>

                <p class="model-modal__company"></p>

                <div class="model-modal__actions">

                    <a
                        class="item-card__button model-modal__link"
                        href="#"
                        target="_blank"
                        rel="noopener noreferrer"
                    >
                        View Model ↗
                    </a>

                    <button class="item-card__button model-add-to-list">
                        Add to List
                    </button>

                </div>

                <div class="model-modal__rating">
                    <h3>Rating & Reviews</h3>

                    <div class="model-rating-summary"></div>

                    <button class="model-add-review">
                        Add Review
                    </button>

                    <div class="model-reviews-list"></div>
                </div>

                <div class="model-modal__comments">
                    <h3>Comments</h3>

                    <div class="model-comments-list"></div>
                </div>

            </div>

        </div>
    `;

    document.body.appendChild(modal);
}


// ======================================================
// 7. SETUP MODEL SAVED ITEMS BUTTON IN MODAL
// ======================================================

function setupModelList() {

    const addToListButton = document.querySelector(".model-add-to-list");

    addToListButton.addEventListener("click", async () => {

        if (!currentModel) return;

        addToListButton.disabled = true;

        const success = await toggleModelSaved(currentModel);

        if (success) {
            updateModelSaveButtons(currentModel);
        }

        addToListButton.disabled = false;

    });
}


// ======================================================
// 8. REVIEW FORM
// ======================================================

function createModelReviewForm() {

    const ratingSection = document.querySelector(".model-modal__rating");

    const reviewForm = document.createElement("div");

    reviewForm.className = "model-review-form";

    reviewForm.innerHTML = `
        <div class="model-review-stars">
            ${[1, 2, 3, 4, 5].map(rating => `
                <button type="button" class="model-review-star" data-rating="${rating}">
                    ★
                </button>
            `).join("")}
        </div>

        <textarea
            class="model-review-input"
            placeholder="Write your review..."
        ></textarea>

        <button type="button" class="model-submit-review">
            Submit Review
        </button>
    `;

    ratingSection.appendChild(reviewForm);

    reviewForm.style.display = "none";

    ratingSection.querySelector(".model-add-review").addEventListener("click", () => {
        reviewForm.style.display =
            reviewForm.style.display === "none" ? "block" : "none";
    });

    let selectedRating = 0;

    reviewForm.querySelectorAll(".model-review-star").forEach(star => {

        star.addEventListener("click", () => {

            selectedRating = Number(star.dataset.rating);

            reviewForm.querySelectorAll(".model-review-star").forEach(item => {
                item.classList.toggle(
                    "active",
                    Number(item.dataset.rating) <= selectedRating
                );
            });

        });

    });

    reviewForm.querySelector(".model-submit-review").addEventListener("click", () => {

        const comment = reviewForm.querySelector(".model-review-input").value.trim();

        if (selectedRating === 0 && comment === "") {
            alert("Please add a rating or a comment.");
            return;
        }

        const allReviews = JSON.parse(localStorage.getItem("modelReviews")) || {};

        if (!allReviews[currentModel.name]) {
            allReviews[currentModel.name] = [];
        }

        allReviews[currentModel.name].push({
            rating: selectedRating,
            comment: comment,
            date: new Date().toLocaleDateString()
        });

        localStorage.setItem("modelReviews", JSON.stringify(allReviews));

        displayModelReviews(currentModel);

        reviewForm.querySelector(".model-review-input").value = "";
        selectedRating = 0;

        reviewForm.querySelectorAll(".model-review-star").forEach(star => {
            star.classList.remove("active");
        });

        reviewForm.style.display = "none";

    });

}


// ======================================================
// 9. DISPLAY MODEL REVIEWS
// ======================================================

function displayModelReviews(model) {

    const allReviews = JSON.parse(localStorage.getItem("modelReviews")) || {};
    const reviews = allReviews[model.name] || [];

    const summary = document.querySelector(".model-rating-summary");
    const reviewsList = document.querySelector(".model-reviews-list");
    const commentsList = document.querySelector(".model-comments-list");

    const ratedReviews = reviews.filter(review => review.rating > 0);

    const averageRating = ratedReviews.length
        ? (ratedReviews.reduce((sum, review) => sum + review.rating, 0) / ratedReviews.length).toFixed(1)
        : "No ratings yet";

    summary.textContent = ratedReviews.length
        ? `⭐ ${averageRating} / 5 (${ratedReviews.length} Ratings)`
        : "No ratings yet";

    reviewsList.innerHTML = "";
    commentsList.innerHTML = "";

    reviews.forEach((review, index) => {

        if (review.rating > 0) {

            const reviewItem = document.createElement("div");

            reviewItem.innerHTML = `
                <p>⭐ ${review.rating} / 5 — ${review.date}</p>
                <button class="model-delete-review" data-index="${index}">
                    Delete
                </button>
            `;

            reviewsList.appendChild(reviewItem);
        }

        if (review.comment) {

            const commentItem = document.createElement("div");

            commentItem.innerHTML = `
                <p>${review.comment} — ${review.date}</p>
                <button class="model-delete-review" data-index="${index}">
                    Delete
                </button>
            `;

            commentsList.appendChild(commentItem);
        }

    });

    document.querySelectorAll(".model-delete-review").forEach(button => {

        button.addEventListener("click", () => {

            const index = Number(button.dataset.index);

            const confirmDelete = confirm("Are you sure you want to delete this review?");

            if (!confirmDelete) return;

            const allReviews = JSON.parse(localStorage.getItem("modelReviews")) || {};

            allReviews[model.name].splice(index, 1);

            localStorage.setItem("modelReviews", JSON.stringify(allReviews));

            displayModelReviews(model);

        });

    });

    if (reviews.length === 0) {
        reviewsList.textContent = "No reviews yet.";
        commentsList.textContent = "No comments yet.";

        displayModels(models);
    }
}


// ======================================================
// 10. OPEN MODEL DETAILS
// ======================================================

function openModelModal(model) {

    currentModel = model;

    // Set saved button state from backend data
    document.querySelector(".model-add-to-list").textContent =
        isModelSaved(model) ? "Remove from List" : "Add to List";

    const modal = document.getElementById("model-modal");

    modal.querySelector(".model-modal__title").textContent = model.name;

    modal.querySelector(".model-modal__description").textContent = model.description;

    modal.querySelector(".model-modal__company").textContent =
        `Developed by ${model.company} | ${model.year} | ${model.category}`;

    modal.querySelector(".model-modal__link").href = model.url;

    displayModelReviews(model);

    modal.classList.add("active");

    document.body.classList.add("modal-open");
}


// ======================================================
// 11. CLOSE MODEL DETAILS
// ======================================================

function closeModelModal() {

    const modal = document.getElementById("model-modal");

    modal.classList.remove("active");

    document.body.classList.remove("modal-open");
}


// ======================================================
// 12. MODAL EVENTS
// ======================================================

function setupModelModalEvents() {

    const modal = document.getElementById("model-modal");

    modal.querySelector(".model-modal__close").addEventListener("click", closeModelModal);

    modal.querySelector(".model-modal__overlay").addEventListener("click", closeModelModal);

}


// ======================================================
// 13. INITIALIZE MODEL PAGE
// ======================================================

createModelModal();
setupModelList();
createModelReviewForm();
setupModelModalEvents();

async function initializeModelsPage() {

    // Load saved items before displaying models
    await fetchSavedItems();

    await fetchModels();

    await loadSearchFilter();
}

initializeModelsPage();