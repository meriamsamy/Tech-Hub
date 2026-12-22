// ======================================================
// LOAD NAVBAR AND FOOTER
// ======================================================

function escapeHtml(value) {
    return String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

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

const SAVED_ITEMS_API_URL = (window.TECHHUB_CONFIG ? window.TECHHUB_CONFIG.API_BASE_URL : "http://localhost:5000/api") + "/profile/saved-items";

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

let nextModelsCursor = null;

let isLoadingMoreModels = false;


function normalizeApiModel(apiModel) {
    const modelCardUrl = apiModel.modelCardUrl || `https://huggingface.co/${apiModel.id}`;
    const images = Array.isArray(apiModel.images) ? apiModel.images.filter(Boolean) : [];
    const image = apiModel.image || images[0] || "";

    return {
        id: apiModel.id,
        name: apiModel.name || (apiModel.id ? apiModel.id.split("/").pop() : "Unknown Model"),
        company: apiModel.author || "Unknown",
        year: apiModel.lastModified
            ? new Date(apiModel.lastModified).getFullYear()
            : "N/A",
        category: apiModel.task || "Other",
        description: typeof apiModel.description === "string" ? apiModel.description.trim() : "",
        url: modelCardUrl,
        modelCardUrl,
        image,
        images,
        downloads: apiModel.downloads || 0,
        likes: apiModel.likes || 0,
        lastModified: apiModel.lastModified || null,
        tags: Array.isArray(apiModel.tags) ? apiModel.tags : []
    };
}


// Fetch the first batch of models
async function fetchModels() {

    try {

        const params = new URLSearchParams({
            limit: "50"
        });

        const response = await fetch(
            `${window.TECHHUB_CONFIG ? window.TECHHUB_CONFIG.API_BASE_URL : "http://localhost:5000/api"}/models?${params.toString()}`
        );

        if (!response.ok) {
            throw new Error("Failed to fetch models");
        }

        const result = await response.json();

        models = (result.data || []).map(normalizeApiModel);

        nextModelsCursor = result.nextCursor || null;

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
// LOAD MORE MODELS
// ======================================================

async function loadMoreModels() {

    if (!nextModelsCursor || isLoadingMoreModels) {
        return;
    }

    isLoadingMoreModels = true;

    displayModelsPagination();

    try {

        const params = new URLSearchParams({
            limit: "50",
            cursor: nextModelsCursor
        });

        const response = await fetch(
            `${window.TECHHUB_CONFIG ? window.TECHHUB_CONFIG.API_BASE_URL : "http://localhost:5000/api"}/models?${params.toString()}`
        );

        if (!response.ok) {
            throw new Error("Failed to load more models");
        }

        const result = await response.json();

        const newModels = (result.data || [])
            .map(normalizeApiModel);

        // Prevent duplicate models
        const existingIds = new Set(
            models.map(model => model.id)
        );

        const uniqueModels = newModels.filter(
            model => !existingIds.has(model.id)
        );

        // Append new models without removing old ones
        models = [...models, ...uniqueModels];

        // Update cursor for the next request
        nextModelsCursor = result.nextCursor || null;

        // Reapply filters without resetting the current page
        if (typeof applyModelFilters === "function") {
            applyModelFilters(false);
        } else {
            displayModels(models);
        }

    } catch (error) {

        console.error("Load more models error:", error);

        alert("Failed to load more models. Please try again.");

    } finally {

        isLoadingMoreModels = false;

        displayModelsPagination();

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
let modelModalRequestToken = 0;

// Cache details to enrich cards and avoid refetching
const modelDetailsCache = new Map();
let modelCardsRenderToken = 0;


// ======================================================
// 3. DISPLAY MODELS
// ======================================================

function getModelRating(modelId) {

    if (!window.TechHubReviews) return "No ratings yet";

    return window.TechHubReviews.getRatingDisplay("Model", String(modelId));
}


async function enrichVisibleModelCards(modelsToRender, renderToken) {
    const missing = modelsToRender.filter((model) => {
        const cached = modelDetailsCache.get(model.id);
        if (cached) {
            // Merge cached details into the model object
            if (!model.image && cached.image) model.image = cached.image;
            if (!model.description && cached.description) model.description = cached.description;
            if ((!model.images || model.images.length === 0) && cached.images) model.images = cached.images;
            if (cached.company) model.company = cached.company;
            if (cached.category) model.category = cached.category;
            if (cached.modelCardUrl) { model.modelCardUrl = cached.modelCardUrl; model.url = cached.url || cached.modelCardUrl; }
        }
        return (!model.image || !model.description) && !modelDetailsCache.has(model.id);
    });

    if (missing.length === 0) return;

    await Promise.all(missing.map(async (model) => {
        try {
            const detailed = await fetchModelDetails(model.id);
            modelDetailsCache.set(model.id, detailed);
        } catch (err) {
            console.warn("Card enrichment failed for", model.id, err);
        }
    }));

    if (renderToken !== modelCardsRenderToken) return;

    modelsToRender.forEach((model) => {
        const cached = modelDetailsCache.get(model.id);
        if (!cached) return;

        const merged = {
            ...model,
            ...cached,
            id: model.id,
            url: cached.url || cached.modelCardUrl || model.url,
        };

        Object.assign(model, merged);
        const idx = models.findIndex((m) => m.id === model.id);
        if (idx !== -1) models[idx] = { ...models[idx], ...merged };

        const card = modelsList.querySelector('.item-card--model[data-model-id="' + CSS.escape(model.id) + '"]');
        if (!card) return;

        const media = card.querySelector(".model-card__media");
        if (media && merged.image) {
            media.classList.remove("model-card__media--placeholder");
            media.innerHTML = '<img class="model-card__image" src="' + escapeHtml(merged.image) + '" alt="' + escapeHtml(merged.name) + ' preview" loading="lazy">';
            const img = media.querySelector("img");
            if (img) {
                img.addEventListener("error", () => {
                    media.classList.add("model-card__media--placeholder");
                    media.innerHTML = '<div class="model-card__placeholder"><span class="model-card__placeholder-label">Hugging Face Model</span></div>';
                }, { once: true });
            }
        }

        const descEl = card.querySelector(".item-card__description");
        if (descEl && merged.description) {
            descEl.textContent = merged.description;
            descEl.title = merged.description;
        }

        const authorEl = card.querySelector(".item-card__authors");
        if (authorEl && merged.company) {
            authorEl.textContent = "Developed by " + merged.company;
        }

        const tagEl = card.querySelector(".item-card__tag");
        if (tagEl && merged.category) {
            tagEl.textContent = merged.category;
        }
    });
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

        displayModelsPagination();

        return;
    }

    // Get models for current page
    const startIndex = (currentModelPage - 1) * MODELS_PER_PAGE;

    const currentModels = filteredModels.slice(
        startIndex,
        startIndex + MODELS_PER_PAGE
    );

    // Apply any cached details before rendering (prevents placeholder flicker)
    currentModels.forEach((model) => {
        const cached = modelDetailsCache.get(model.id);
        if (!cached) return;
        if (!model.image && cached.image) model.image = cached.image;
        if (!model.description && cached.description) model.description = cached.description;
        if ((!model.images || model.images.length === 0) && cached.images) model.images = cached.images;
        if (!model.modelCardUrl && cached.modelCardUrl) model.modelCardUrl = cached.modelCardUrl;
        if (!model.url && cached.url) model.url = cached.url;
    });

    currentModels.forEach((model) => {

        const modelCard = document.createElement("article");

        modelCard.className = "content-card item-card item-card--model";

        modelCard.dataset.modelId = model.id;

        const descriptionText = model.description || "No description available.";
        const imageMarkup = model.image
            ? `
                <div class="model-card__media">
                    <img
                        class="model-card__image"
                        src="${escapeHtml(model.image)}"
                        alt="${escapeHtml(model.name)} preview"
                        loading="lazy"
                    >
                </div>
            `
            : `
                <div class="model-card__media model-card__media--placeholder" aria-hidden="true">
                    <div class="model-card__placeholder">
                        <span class="model-card__placeholder-label">Hugging Face Model</span>
                    </div>
                </div>
            `;

        modelCard.innerHTML = `
            <div class="item-card__header">

                <span class="item-card__tag">
                    ${escapeHtml(model.category)}
                </span>

                <span class="item-card__meta">
                    ${escapeHtml(String(model.year))}
                </span>

            </div>

            ${imageMarkup}

            <h3 class="item-card__title">
                ${escapeHtml(model.name)}
            </h3>

            <div class="model-card-rating" data-model="${escapeHtml(model.name)}">
            </div>

            <p class="item-card__authors">
                Developed by ${escapeHtml(model.company)}
            </p>

            <p class="item-card__description">
                ${escapeHtml(descriptionText)}
            </p>

            <div class="item-card__footer">

                <span class="item-card__meta">
                    AI Model
                </span>

                <a
                    href="${escapeHtml(model.url)}"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="item-card__button"
                >
                    View Model &#8599;
                </a>

                <button class="item-card__button model-card-add-to-list">
                    Add to List
                </button>

            </div>
        `;

        modelsList.appendChild(modelCard);

        // Prevent broken images from affecting layout
        const cardImg = modelCard.querySelector(".model-card__image");
        if (cardImg) {
            cardImg.addEventListener("error", () => {
                const media = cardImg.closest(".model-card__media");
                if (media) {
                    media.classList.add("model-card__media--placeholder");
                    media.innerHTML = `
                        <div class="model-card__placeholder">
                            <span class="model-card__placeholder-label">Hugging Face Model</span>
                        </div>
                    `;
                }
            }, { once: true });
        }

        // Display model rating
        modelCard.querySelector(".model-card-rating").textContent =
            getModelRating(model.id);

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

    // Enrich the visible page with real HF details (images/descriptions) when missing.
    const renderToken = ++modelCardsRenderToken;
    const needsEnrich = currentModels.some((m) => !m.image || !m.description);
    if (needsEnrich) {
        enrichVisibleModelCards(currentModels, renderToken);
    }
}


// ======================================================
// DISPLAY MODELS PAGINATION + LOAD MORE BUTTON
// ======================================================

function displayModelsPagination() {

    modelsPagination.innerHTML = "";

    const totalPages = Math.ceil(
        filteredModels.length / MODELS_PER_PAGE
    );

    if (totalPages === 0) {
        return;
    }

    // Previous and Next pagination
    if (totalPages > 1) {

        modelsPagination.innerHTML += `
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

    }

    // Load More button
    if (nextModelsCursor) {

        modelsPagination.innerHTML += `
            <button
                class="pagination-btn load-more-btn"
                id="load-more-models"
                ${isLoadingMoreModels ? "disabled" : ""}
            >
                ${isLoadingMoreModels ? "Loading..." : "Load More Models"}
            </button>
        `;

    }

    // Previous page
    const prevButton = document.getElementById("models-prev-page");

    if (prevButton) {

        prevButton.addEventListener("click", () => {

            if (currentModelPage > 1) {

                currentModelPage--;

                displayModels(filteredModels);

            }

        });

    }

    // Next page
    const nextButton = document.getElementById("models-next-page");

    if (nextButton) {

        nextButton.addEventListener("click", () => {

            if (currentModelPage < totalPages) {

                currentModelPage++;

                displayModels(filteredModels);

            }

        });

    }

    // Load more models
    const loadMoreButton = document.getElementById("load-more-models");

    if (loadMoreButton) {

        loadMoreButton.addEventListener("click", loadMoreModels);

    }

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


function getAverageRating(modelId) {

    if (!window.TechHubReviews) return 0;

    return window.TechHubReviews.getAverageRating("Model", String(modelId));
}


function getReviewCount(modelId) {

    if (!window.TechHubReviews) return 0;

    return window.TechHubReviews.getReviewCount("Model", String(modelId));
}


let applyModelFilters = null;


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
    const categories = [
        ...new Set(models.map(model => model.category))
    ];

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


    function filterModels(resetPage = true) {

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
                getAverageRating(model.id) >= selectedRating;

        });


        // Sorting
        if (selectedSort === "newest") {

            filteredModels.sort((a, b) => b.year - a.year);

        }

        if (selectedSort === "highest-rated" || selectedSort === "rating") {

            filteredModels.sort((a, b) => {
                return getAverageRating(b.id) - getAverageRating(a.id);
            });

        }

        if (selectedSort === "reviews") {

            filteredModels.sort((a, b) => {
                return getReviewCount(b.id) - getReviewCount(a.id);
            });

        }


        // Reset page only when the user changes filters
        if (resetPage) {
            currentModelPage = 1;
        }

        displayModels(filteredModels);

    }


    applyModelFilters = filterModels;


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

        <div class="model-modal__content model-modal__content--details">

            <button class="model-modal__close">
                &times;
            </button>

            <div class="model-modal__body">

                <div class="model-modal__media" id="model-modal-media"></div>

                <h2 class="model-modal__title"></h2>

                <p class="model-modal__meta"></p>

                <p class="model-modal__status" id="model-modal-status" aria-live="polite"></p>

                <p class="model-modal__description"></p>

                <div class="model-modal__gallery" id="model-modal-gallery"></div>

                <div class="model-modal__actions">

                    <a
                        class="item-card__button model-modal__link"
                        href="#"
                        target="_blank"
                        rel="noopener noreferrer"
                    >
                        View Model &#8599;
                    </a>

                    <button class="item-card__button model-add-to-list">
                        Add to List
                    </button>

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
// 8. SHARED REVIEWS & COMMENTS SECTION
// ======================================================

let modelFeedback = null;


function setupModelFeedback() {

    if (!window.TechHubReviews) {
        console.error("Shared reviews module is not loaded.");
        return;
    }

    modelFeedback = window.TechHubReviews.createFeedbackSection({

        targetType: "Model",

        mount: document.querySelector(".model-modal__body"),

        onChange: () => {

            if (typeof applyModelFilters === "function") {
                applyModelFilters();
            } else {
                displayModels(models);
            }

        },

    });

}


// ======================================================
// 9. OPEN MODEL DETAILS
// ======================================================

function renderModelModal(model, { loading = false, error = "" } = {}) {
    const modal = document.getElementById("model-modal");
    if (!modal || !model) return;

    const titleEl = modal.querySelector(".model-modal__title");
    const metaEl = modal.querySelector(".model-modal__meta");
    const descEl = modal.querySelector(".model-modal__description");
    const linkEl = modal.querySelector(".model-modal__link");
    const statusEl = modal.querySelector("#model-modal-status");
    const mediaEl = modal.querySelector("#model-modal-media");
    const galleryEl = modal.querySelector("#model-modal-gallery");
    const addToListBtn = modal.querySelector(".model-add-to-list");

    titleEl.textContent = model.name || "Unknown Model";

    const metaParts = [
        model.company ? `Developed by ${model.company}` : null,
        model.category || null,
        model.year && model.year !== "N/A" ? String(model.year) : null,
        typeof model.downloads === "number" ? `${model.downloads.toLocaleString()} downloads` : null,
        typeof model.likes === "number" ? `${model.likes.toLocaleString()} likes` : null,
    ].filter(Boolean);
    metaEl.textContent = metaParts.join(" | ");

    const description = (model.description || "").trim();
    descEl.textContent = description || (loading ? "Loading model details..." : "No description available.");

    linkEl.href = model.url || model.modelCardUrl || "#";

    if (addToListBtn) {
        addToListBtn.textContent = isModelSaved(model) ? "Remove from List" : "Add to List";
    }

    if (statusEl) {
        statusEl.textContent = error ? error : (loading ? "Loading details from Hugging Face..." : "");
        statusEl.style.display = statusEl.textContent ? "block" : "none";
    }

    // Main image
    const mainImage = model.image || (Array.isArray(model.images) ? model.images[0] : "");
    if (mainImage) {
        mediaEl.innerHTML = `
            <img
                class="model-modal__image"
                src="${escapeHtml(mainImage)}"
                alt="${escapeHtml(model.name || "Model")} preview"
                loading="lazy"
            >
        `;
        const img = mediaEl.querySelector("img");
        if (img) {
            img.addEventListener("error", () => {
                mediaEl.innerHTML = `
                    <div class="model-modal__image-fallback">
                        <span>No preview image available</span>
                    </div>
                `;
            }, { once: true });
        }
    } else {
        mediaEl.innerHTML = `
            <div class="model-modal__image-fallback">
                <span>No preview image available</span>
            </div>
        `;
    }

    // Gallery (additional images from README / thumbnail)
    const images = Array.isArray(model.images) ? model.images.filter(Boolean) : [];
    const galleryImages = images.filter((img, index) => images.indexOf(img) === index);
    if (galleryImages.length > 1) {
        galleryEl.innerHTML = `
            <h3 class="model-modal__gallery-title">Model images</h3>
            <div class="model-modal__gallery-grid">
                ${galleryImages.map((imgUrl, index) => `
                    <button type="button" class="model-modal__gallery-item" data-image-index="${index}" aria-label="Open image ${index + 1}">
                        <img src="${escapeHtml(imgUrl)}" alt="${escapeHtml(model.name || "Model")} image ${index + 1}" loading="lazy">
                    </button>
                `).join("")}
            </div>
        `;

        galleryEl.querySelectorAll(".model-modal__gallery-item").forEach((btn) => {
            btn.addEventListener("click", () => {
                const idx = Number(btn.dataset.imageIndex);
                const selected = galleryImages[idx];
                if (!selected) return;
                const modalImg = mediaEl.querySelector(".model-modal__image");
                if (modalImg) {
                    modalImg.src = selected;
                } else {
                    mediaEl.innerHTML = `<img class="model-modal__image" src="${escapeHtml(selected)}" alt="${escapeHtml(model.name || "Model")} preview" loading="lazy">`;
                }
            });
        });

        galleryEl.querySelectorAll("img").forEach((img) => {
            img.addEventListener("error", () => {
                const item = img.closest(".model-modal__gallery-item");
                if (item) item.remove();
                if (!galleryEl.querySelector(".model-modal__gallery-item")) {
                    galleryEl.innerHTML = "";
                }
            }, { once: true });
        });
    } else {
        galleryEl.innerHTML = "";
    }
}

async function fetchModelDetails(modelId) {
    const response = await fetch(`${window.TECHHUB_CONFIG ? window.TECHHUB_CONFIG.API_BASE_URL : "http://localhost:5000/api"}/models/details?modelId=${encodeURIComponent(modelId)}`);
    const result = await response.json().catch(() => ({}));
    if (!response.ok || result.success === false) {
        throw new Error(result.message || "Failed to load model details.");
    }
    return normalizeApiModel(result.data || {});
}

async function openModelModal(model) {
    currentModel = { ...model };

    const modal = document.getElementById("model-modal");
    renderModelModal(currentModel, { loading: true });
    modal.classList.add("active");
    document.body.classList.add("modal-open");

    if (modelFeedback) {
        modelFeedback.setTarget(String(model.id));
    }

    const requestToken = ++modelModalRequestToken;

    try {
        const detailedModel = await fetchModelDetails(model.id);

        // Prevent an older request from updating the modal after another model was opened.
        if (requestToken !== modelModalRequestToken) return;
        if (!currentModel || currentModel.id !== detailedModel.id) return;

        // Merge to preserve any local fields while preferring detailed HF data.
        currentModel = {
            ...currentModel,
            ...detailedModel,
            id: detailedModel.id || currentModel.id,
            url: detailedModel.url || detailedModel.modelCardUrl || currentModel.url,
        };

        renderModelModal(currentModel, { loading: false });
        updateModelSaveButtons(currentModel);
    } catch (error) {
        if (requestToken !== modelModalRequestToken) return;
        console.error("Model details loading error:", error);
        renderModelModal(currentModel, {
            loading: false,
            error: "Could not load full model details from Hugging Face. Showing available info.",
        });
    }
}


// ======================================================
// 10. CLOSE MODEL DETAILS
// ======================================================

function closeModelModal() {

    const modal = document.getElementById("model-modal");

    // Invalidate in-flight details response.
    modelModalRequestToken++;

    modal.classList.remove("active");

    document.body.classList.remove("modal-open");

}

// ======================================================
// 11. MODAL EVENTS
// ======================================================

function setupModelModalEvents() {

    const modal = document.getElementById("model-modal");

    modal.querySelector(".model-modal__close")
        .addEventListener("click", closeModelModal);

    modal.querySelector(".model-modal__overlay")
        .addEventListener("click", closeModelModal);

}


// ======================================================
// 12. INITIALIZE MODEL PAGE
// ======================================================

createModelModal();

setupModelList();

setupModelFeedback();

setupModelModalEvents();


async function initializeModelsPage() {

    // Load reviews before displaying model cards so ratings are accurate
    if (window.TechHubReviews) {

        await window.TechHubReviews.fetchReviewsForType("Model", {
            force: true,
        });

    }

    // Load saved items before displaying models
    await fetchSavedItems();

    // Load the first batch of models
    await fetchModels();

    // Load search and filters
    await loadSearchFilter();

}


initializeModelsPage();