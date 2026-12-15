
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

// 1. AI MODELS DATA

const models = [
    {
    name: "Llama 3.3 70B",
    company: "Meta",
    year: 2024,
    category: "LLM",
    image: "../assets/img/LLAMA.png",
    description:
        "A multilingual large language model designed for dialogue, text generation, and complex language tasks.",
    url: "https://huggingface.co/meta-llama/Llama-3.3-70B-Instruct"
    },

    {
        name: "Gemma 3 4B",
        company: "Google",
        year: 2025,
        category: "Multimodal",
        image: "../assets/img/Gemma.png",
        description:
            "A lightweight open model that can understand text and images, making it useful for different AI applications.",
        url: "https://huggingface.co/google/gemma-3-4b-it"
    },

    {
        name: "Qwen3 14B",
        company: "Alibaba",
        year: 2025,
        category: "LLM",
        image: "../assets/img/Qwen.png",
        description:
            "A language model designed for reasoning, instruction following, coding, and multilingual tasks.",
        url: "https://huggingface.co/Qwen/Qwen3-14B"
    },

    {
        name: "DeepSeek-R1",
        company: "DeepSeek",
        year: 2025,
        category: "Reasoning",
        image: "../assets/img/Deepseek.png",
        description:
            "A reasoning-focused model designed to solve complex problems through step-by-step reasoning.",
        url: "https://huggingface.co/deepseek-ai/DeepSeek-R1"
    },

    {
        name: "Phi-4",
        company: "Microsoft",
        year: 2024,
        category: "LLM",
        image: "../assets/img/Phi4.png",
        description:
            "A compact language model developed for strong reasoning and performance in tasks such as mathematics and coding.",
        url: "https://huggingface.co/microsoft/phi-4"
    },

    {
        name: "gpt-oss-20b",
        company: "OpenAI",
        year: 2025,
        category: "Reasoning",
        image: "../assets/img/Gpt.png",
        description:
            "An open-weight reasoning model designed for efficient deployment and advanced text-based tasks.",
        url: "https://huggingface.co/openai/gpt-oss-20b"
    }
];


// 2. GET MODELS CONTAINER

const modelsList = document.getElementById("models-list");

// Current Selected Model
let currentModel = null;
// 3. DISPLAY MODELS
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

    modelsList.innerHTML = "";

    if (modelsToDisplay.length === 0) {
        modelsList.innerHTML = `
            <p class="models-empty">
                No AI models found.
            </p>
        `;
        return;
    }

    modelsToDisplay.forEach((model) => {

        const modelCard = document.createElement("article");

        modelCard.className = "content-card item-card item-card--model";

        modelCard.innerHTML = `
            <img
                src="${model.image}"
                alt="${model.name}"
                class="item-card__image"
            >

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

        modelCard.querySelector(".model-card-rating").textContent =
            getModelRating(model.name);

        const addToListButton = modelCard.querySelector(".model-card-add-to-list");

        const savedModels = JSON.parse(localStorage.getItem("myModels")) || [];

        const isSaved = savedModels.some(
            savedModel => savedModel.name === model.name
        );

        addToListButton.textContent =
            isSaved ? "Remove from List" : "Add to List";

        addToListButton.addEventListener("click", (event) => {

            event.stopPropagation();

            let savedModels = JSON.parse(localStorage.getItem("myModels")) || [];

            const modelExists = savedModels.some(
                savedModel => savedModel.name === model.name
            );

            if (modelExists) {

                savedModels = savedModels.filter(
                    savedModel => savedModel.name !== model.name
                );

                addToListButton.textContent = "Add to List";

            } else {

                savedModels.push(model);

                addToListButton.textContent = "Remove from List";
            }

            localStorage.setItem("myModels", JSON.stringify(savedModels));

            const modalButton = document.querySelector(".model-add-to-list");

            if (currentModel && currentModel.name === model.name) {
                modalButton.textContent = addToListButton.textContent;
            }

        });

        modelCard.addEventListener("click", (event) => {

            if (event.target.closest("a") || event.target.closest("button")) {
                return;
            }

            openModelModal(model);

        });

    });

}

// 4. LOAD SEARCH AND FILTERS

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

// 5. SETUP MODEL FILTERS

function setupModelFilters() {

    const searchInput = document.getElementById("searchInput");
    const categoryFilter = document.getElementById("categoryFilter");
    const sortFilter = document.getElementById("sortFilter");
const ratingFilter = document.getElementById("ratingFilter");
 ratingFilter.innerHTML = `
    <option value="0">Any Rating</option>
    <option value="1">⭐ 1+</option>
    <option value="2">⭐ 2+</option>
    <option value="3">⭐ 3+</option>
    <option value="4">⭐ 4+</option>
    <option value="5">⭐ 5</option>
`;
   // Remove filters not supported by model data
    ["typeFilter", "difficultyFilter"].forEach(id => {
    document.getElementById(id)?.closest(".filter-group")?.remove();
});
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

    displayModels(filteredModels);
}

// Event Listeners
searchInput.addEventListener("input", filterModels);
categoryFilter.addEventListener("change", filterModels);
sortFilter.addEventListener("change", filterModels);
ratingFilter.addEventListener("change", filterModels);
}




// 4. CREATE MODEL DETAILS MODAL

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
function setupModelList() {

    const addToListButton = document.querySelector(".model-add-to-list");

    addToListButton.addEventListener("click", () => {

        if (!currentModel) return;

        let savedModels = JSON.parse(localStorage.getItem("myModels")) || [];

        const modelExists = savedModels.some(
            model => model.name === currentModel.name
        );

        if (modelExists) {
            savedModels = savedModels.filter(
                model => model.name !== currentModel.name
            );

            addToListButton.textContent = "Add to List";

        } else {
            savedModels.push(currentModel);

            addToListButton.textContent = "Remove from List";
        }

        localStorage.setItem("myModels", JSON.stringify(savedModels));

    });
}
// REVIEW FORM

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

    });reviewForm.querySelector(".model-submit-review").addEventListener("click", () => {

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
// DISPLAY MODEL REVIEWS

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
    displayModels(models);}
}
// 5. OPEN MODEL DETAILS

function openModelModal(model) {

    currentModel = model;
const savedModels = JSON.parse(localStorage.getItem("myModels")) || [];

const isSaved = savedModels.some(
    savedModel => savedModel.name === model.name
);

document.querySelector(".model-add-to-list").textContent =
    isSaved ? "Remove from List" : "Add to List";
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
// 6. CLOSE MODEL DETAILS

function closeModelModal() {

    const modal = document.getElementById("model-modal");

    modal.classList.remove("active");

    document.body.classList.remove("modal-open");
}
// 7. MODAL EVENTS

function setupModelModalEvents() {

    const modal = document.getElementById("model-modal");

    modal.querySelector(".model-modal__close").addEventListener("click", closeModelModal);

    modal.querySelector(".model-modal__overlay").addEventListener("click", closeModelModal);

}
// 8. INITIALIZE MODEL MODAL

createModelModal();
setupModelList();
createModelReviewForm();
setupModelModalEvents();
displayModels(models);
loadSearchFilter();