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
        paperCard.dataset.rating = "0";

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

    });

}


/* 4. INITIALIZE PAPERS PAGE */

async function initializePapersPage() {
    await loadPageComponents();

    await loadSearchFilter();

    displayPapers(papers);

    const searchScript = document.createElement("script");
    searchScript.src = "../js/searching-filtering.js";
    document.body.appendChild(searchScript);
}

document.addEventListener("DOMContentLoaded", initializePapersPage);

