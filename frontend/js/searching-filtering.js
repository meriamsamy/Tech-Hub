function initializeSearchFiltering() {

    const searchInput =
        document.getElementById("searchInput");

    const typeFilter =
        document.getElementById("typeFilter");

    const categoryFilter =
        document.getElementById("categoryFilter");

    const ratingFilter =
        document.getElementById("ratingFilter");

    const sortFilter =
        document.getElementById("sortFilter");


    function filterItems() {

        const searchValue =
            searchInput.value.toLowerCase();

        const type =
            typeFilter.value;

        const category =
            categoryFilter.value;

        const rating =
            Number(ratingFilter.value);

        const cards =
            document.querySelectorAll(".content-card");


        cards.forEach(card => {

            const name =
                card.dataset.name?.toLowerCase() || "";

            const author =
                card.dataset.author?.toLowerCase() || "";

            const tags =
                card.dataset.tags?.toLowerCase() || "";

            const cardType =
                card.dataset.type;

            const cardCategory =
                card.dataset.category;

            const cardRating =
                Number(card.dataset.rating);


            // Search
            const matchesSearch =
                name.includes(searchValue) ||
                author.includes(searchValue) ||
                tags.includes(searchValue);


            // Type
            const matchesType =
                type === "all" ||
                cardType === type;


            // Category
            const matchesCategory =
                category === "all" ||
                cardCategory === category;


            // Rating
            const matchesRating =
                cardRating >= rating;


            if (
                matchesSearch &&
                matchesType &&
                matchesCategory &&
                matchesRating
            ) {
                card.style.display = "block";
            } else {
                card.style.display = "none";
            }

        });

    }


    searchInput.addEventListener("input", filterItems);
    typeFilter.addEventListener("change", filterItems);
    categoryFilter.addEventListener("change", filterItems);
    ratingFilter.addEventListener("change", filterItems);

}


// Run after the component is loaded
initializeSearchFiltering();