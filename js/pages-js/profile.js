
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

        document.getElementById("footer-container").innerHTML =
            await footerResponse.text();

        // Fix relative paths
        document.querySelectorAll("#header a, #footer-container a").forEach(link => {
            const href = link.getAttribute("href");

            if (href && !href.startsWith("http") &&
                !href.startsWith("mailto:") &&
                !href.startsWith("#")) {
                link.setAttribute("href", "../" + href);
            }
        });

        document.querySelectorAll("#header img, #footer-container img").forEach(img => {
            const src = img.getAttribute("src");

            if (src && !src.startsWith("http") && !src.startsWith("data:")) {
                img.setAttribute("src", "../" + src);
            }
        });

    } catch (error) {
        console.error("Error loading Navbar/Footer:", error);
    }
}


/* GET SAVED PAPERS */

function getSavedPapers() {
    return JSON.parse(localStorage.getItem("myPapers")) || [];
}


/* DISPLAY SAVED PAPERS */

function displaySavedPapers() {
    const savedPapersList = document.getElementById("saved-papers-list");

    const savedPapers = getSavedPapers();

    savedPapersList.innerHTML = "";

    if (savedPapers.length === 0) {
        savedPapersList.innerHTML = `
            <p class="profile-empty">
                You haven't saved any research papers yet.
                Explore the Papers page and add papers to your list!
            </p>
        `;
        return;
    }

    savedPapers.forEach(paper => {
        const paperCard = document.createElement("article");

        paperCard.className = "content-card item-card item-card--paper";

        paperCard.innerHTML = `
            <div class="item-card__header">
                <span class="item-card__tag">${paper.category}</span>
                <span class="item-card__meta">${paper.source} · ${paper.year}</span>
            </div>

            <h3 class="item-card__title">${paper.title}</h3>

            <p class="item-card__authors">${paper.authors}</p>

            <p class="item-card__description">${paper.description}</p>

            <div class="item-card__footer">
                <span class="item-card__meta">Saved Paper</span>

                <div>
                    <a href="${paper.url}" target="_blank"
                       rel="noopener noreferrer"
                       class="item-card__button">
                        Read Paper ↗
                    </a>

                    <button class="item-card__button remove-paper-btn">
                        Remove
                    </button>
                </div>
            </div>
        `;

        // Remove paper from My List
        paperCard.querySelector(".remove-paper-btn")
            .addEventListener("click", () => {
                const updatedPapers = getSavedPapers().filter(
                    savedPaper => savedPaper.url !== paper.url
                );

                localStorage.setItem(
                    "myPapers",
                    JSON.stringify(updatedPapers)
                );

                displaySavedPapers();
            });

        savedPapersList.appendChild(paperCard);
    });
}


/* INITIALIZE PROFILE PAGE */

async function initializeProfilePage() {
    await loadPageComponents();
    displaySavedPapers();
}

document.addEventListener("DOMContentLoaded", initializeProfilePage);
