/* LOAD NAVBAR AND FOOTER */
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

            // Fix relative paths inside Navbar and Footer
document.querySelectorAll(
    "#header a, #footer-container a"
).forEach(link => {
    const href = link.getAttribute("href");

    if (href && !href.startsWith("http") &&
        !href.startsWith("mailto:") &&
        !href.startsWith("#")) {
        link.setAttribute("href", "../" + href);
    }
});

document.querySelectorAll(
    "#header img, #footer-container img"
).forEach(img => {
    const src = img.getAttribute("src");

    if (src && !src.startsWith("http") &&
        !src.startsWith("data:")) {
        img.setAttribute("src", "../" + src);
    }
});


    } catch (error) {
        console.error("Error loading Navbar/Footer:", error);
    }
}

/* LOAD SEARCH & FILTER COMPONENT */

async function loadSearchFilter() {
    const container = document.getElementById("papers-search-container");

    try {
        const response = await fetch("../components/searching-filtering.html");

        if (!response.ok) {
            throw new Error("Failed to load Search & Filter");
        }

        container.innerHTML = await response.text();

    } catch (error) {
        console.error(error);
    }
}
/* 1. RESEARCH PAPERS DATA */


const papers = [
    {
        title: "Attention Is All You Need",
        authors: "Ashish Vaswani, Noam Shazeer, Niki Parmar et al.",
        year: 2017,
        category: "Deep Learning",
        source: "arXiv",
        description:
            "This paper introduces the Transformer architecture, using attention mechanisms instead of recurrent neural networks for sequence modeling.",
        url: "https://arxiv.org/abs/1706.03762"
    },

    {
        title: "BERT: Pre-training of Deep Bidirectional Transformers for Language Understanding",
        authors: "Jacob Devlin, Ming-Wei Chang, Kenton Lee, Kristina Toutanova",
        year: 2018,
        category: "Natural Language Processing",
        source: "arXiv",
        description:
            "BERT presents a method for pre-training deep bidirectional representations from unlabeled text to improve language understanding tasks.",
        url: "https://arxiv.org/abs/1810.04805"
    },

    {
        title: "Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks",
        authors: "Patrick Lewis et al.",
        year: 2020,
        category: "Generative AI",
        source: "arXiv",
        description:
            "This research combines pre-trained language models with external retrieval systems to improve knowledge-intensive natural language tasks.",
        url: "https://arxiv.org/abs/2005.11401"
    },

    {
        title: "LoRA: Low-Rank Adaptation of Large Language Models",
        authors: "Edward J. Hu et al.",
        year: 2021,
        category: "Large Language Models",
        source: "arXiv",
        description:
            "LoRA introduces a parameter-efficient approach for adapting large language models by training low-rank matrices instead of all model parameters.",
        url: "https://arxiv.org/abs/2106.09685"
    },

{
    title: "ImageNet Classification with Deep Convolutional Neural Networks",
    authors: "Alex Krizhevsky, Ilya Sutskever, Geoffrey E. Hinton",
    year: 2012,
    category: "Computer Vision",
    source: "NeurIPS",
    description:
        "This paper introduces AlexNet, a deep convolutional neural network that achieved breakthrough results in large-scale image classification using ImageNet.",
    url: "https://proceedings.neurips.cc/paper_files/paper/2012/file/c399862d3b9d6b76c8436e924a68c45b-Paper.pdf"
}

];


/* 2. GET PAPERS CONTAINER */

const papersList = document.getElementById("papers-list");


/* 3. DISPLAY PAPERS */

function displayPapers(papersToDisplay) {

    // Clear previous cards
    papersList.innerHTML = "";

    // Check if there are no papers
    if (papersToDisplay.length === 0) {
        papersList.innerHTML = `
            <p class="papers-empty">
                No research papers found.
            </p>
        `;
        return;
    }

    // Loop through the papers array
    papersToDisplay.forEach((paper) => {
        // Get reviews for current paper
        const allReviews = JSON.parse(
            localStorage.getItem("paperReviews")
        ) || {};

        const paperReviews = allReviews[paper.url] || [];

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

        const paperCard = document.createElement("article");

        paperCard.className = "content-card item-card item-card--paper";

        const categorySlugs = {
            "Deep Learning": "deep-learning",
            "Natural Language Processing": "nlp",
            "Generative AI": "generative-ai",
            "Large Language Models": "generative-ai",
            "Computer Vision": "computer-vision"
        };

        paperCard.dataset.name = paper.title;
        paperCard.dataset.author = paper.authors;
        paperCard.dataset.tags = `${paper.category} ${paper.source} ${paper.description}`;
        paperCard.dataset.type = "paper";
        paperCard.dataset.category = categorySlugs[paper.category] || "all";
        paperCard.dataset.rating = averageRating || "0";
        paperCard.innerHTML = `
            <div class="item-card__header">

                <span class="item-card__tag">
                    ${paper.category}
                </span>

                <span class="item-card__meta">
                    ${paper.source} · ${paper.year}
                </span>

            </div>

            <h3 class="item-card__title">
                ${paper.title}
            </h3>

            <p class="item-card__authors">
                ${paper.authors}
            </p>

            <p class="item-card__description">
                ${paper.description}
            </p>

            <div class="paper-card__rating">
                ${ratingDisplay}
            </div>

            <div class="item-card__footer">

                <span class="item-card__meta">
                    Research Paper
                </span>

                <a
                    href="${paper.url}"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="item-card__button"
                >
                    Read Paper ↗
                </a>

            </div>
        `;

        papersList.appendChild(paperCard);
        // Open paper details modal
        paperCard.addEventListener("click", (event) => {

            // Don't open modal when clicking Read Paper
            if (event.target.closest(".item-card__button")) {
                return;
            }

    openPaperModal(paper);

});

    });

}

/* 4. PAPER DETAILS MODAL */

function createPaperModal() {
    const modal = document.createElement("div");

    modal.id = "paper-modal";
    modal.className = "paper-modal";

    modal.innerHTML = `
        <div class="paper-modal__overlay"></div>

        <div class="paper-modal__content">

            <button class="paper-modal__close" aria-label="Close modal">
                &times;
            </button>

            <div class="paper-modal__body">

                

                <h2 class="paper-modal__title"></h2>

                <p class="paper-modal__authors"></p>

                <p class="paper-modal__description"></p>

                <div class="paper-modal__actions">
                    <button class="item-card__button" id="add-to-list-btn">
                        Add to List
                    </button>

                    <button class="item-card__button" id="add-review-btn">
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
    // Add Paper to My List
modal.querySelector("#add-to-list-btn")
    .addEventListener("click", () => {
    const addToListButton = modal.querySelector("#add-to-list-btn");

        if (!currentPaper) return;

        let savedPapers = JSON.parse(
            localStorage.getItem("myPapers")
        ) || [];

        const paperExists = savedPapers.some(
            paper => paper.url === currentPaper.url
        );

        if (paperExists) {
            savedPapers = savedPapers.filter(
                paper => paper.url !== currentPaper.url
            );

            addToListButton.textContent = "Add to List";

            alert("Paper removed from your list!");

        } else {
            savedPapers.push(currentPaper);

            addToListButton.textContent = "Remove from List";

            alert("Paper added to your list!");
        }

        localStorage.setItem(
            "myPapers",
            JSON.stringify(savedPapers)
        );
    });


// Show Review Form
modal.querySelector("#add-review-btn")
    .addEventListener("click", () => {

        const formContainer = modal.querySelector("#review-form-container");

        formContainer.innerHTML = `
            <form class="review-form" id="paper-review-form">

                <h4 class="review-form__title">Write Your Review</h4>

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
                    <label for="review-text">Your Review</label>

                    <textarea
                        id="review-text"
                        placeholder="Share your thoughts about this paper..."
                        
                    ></textarea>
                </div>

                <button type="submit" class="review-form__submit">
                    Submit Review
                </button>

            </form>
        `;

        // Star Rating Interaction
        let selectedRating = 0;

        const stars = formContainer.querySelectorAll(".review-star");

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
    .addEventListener("submit", (event) => {

        event.preventDefault();

        const reviewText = formContainer.querySelector("#review-text").value.trim();

        if (selectedRating === 0 && !reviewText) {
            alert("Please add a rating or write a review!");
            return;
        }

        let allReviews = JSON.parse(
            localStorage.getItem("paperReviews")
        ) || {};

        const paperId = currentPaper.url;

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

    });


    });


}
let currentPaper = null;
function openPaperModal(paper) {
    currentPaper = paper;
    const savedPapers = JSON.parse(
        localStorage.getItem("myPapers")
    ) || [];

    const isSaved = savedPapers.some(
        savedPaper => savedPaper.url === paper.url
    );

        const addToListButton = document.getElementById("add-to-list-btn");

    addToListButton.textContent = isSaved
        ? "Remove from List"
        : "Add to List";
    displayReviews();
    const modal = document.getElementById("paper-modal");

    modal.querySelector(".paper-modal__title").textContent = paper.title;
    modal.querySelector(".paper-modal__authors").textContent = paper.authors;
    modal.querySelector(".paper-modal__description").textContent = paper.description;

    modal.classList.add("active");
    document.body.classList.add("modal-open");
}

function closePaperModal() {
    document.getElementById("paper-modal").classList.remove("active");
    document.body.classList.remove("modal-open");
}

/* DISPLAY PAPER REVIEWS */


/* DISPLAY PAPER REVIEWS */

function displayReviews() {
    const reviewsList = document.getElementById("reviews-list");

    const allReviews = JSON.parse(
        localStorage.getItem("paperReviews")
    ) || {};

    const paperReviews = allReviews[currentPaper.url] || [];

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
                <span class="review-card__stars">
                    ${review.rating
                        ? "★".repeat(review.rating) + "☆".repeat(5 - review.rating)
                        : ""}
                </span>

                <span class="review-card__date">
                    ${review.date}
                </span>
            </div>

            <p class="review-card__comment"></p>

            <button class="review-card__delete">
                Delete
            </button>
        `;

        // Display comment only if it exists
        const commentElement = reviewCard.querySelector(".review-card__comment");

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

                updatedReviews[currentPaper.url].splice(index, 1);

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



/* 4. INITIALIZE PAPERS PAGE */

async function initializePapersPage() {
    await loadPageComponents();

    await loadSearchFilter();
    createPaperModal();

    displayPapers(papers);

    const searchScript = document.createElement("script");
    searchScript.src = "../js/searching-filtering.js";
    document.body.appendChild(searchScript);
}

document.addEventListener("DOMContentLoaded", initializePapersPage);

