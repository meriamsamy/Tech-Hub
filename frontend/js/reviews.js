/* =========================================
   SHARED REVIEWS & COMMENTS (Models + Papers + Lists)
   - Talks to /api/reviews for persistence
   - Shows Delete only for the authenticated owner
   - Displays the author's username from the backend User relationship
========================================= */

(function (global) {
    "use strict";

    const API_BASE = window.TECHHUB_CONFIG ? window.TECHHUB_CONFIG.API_BASE_URL : "http://localhost:5000/api";
    const API_ORIGIN = window.TECHHUB_CONFIG ? window.TECHHUB_CONFIG.API_ORIGIN : "http://localhost:5000";
    const REVIEWS_URL = `${API_BASE}/reviews`;
    const DEFAULT_AVATAR = "/assets/img/coolglassesedited.jpeg";

    const reviewsByType = {
        Model: null,
        Paper: null,
        List: null,
    };

    const loadingByType = {
        Model: null,
        Paper: null,
        List: null,
    };

    const currentUserCache = {
        token: null,
        promise: null,
        user: null,
    };


    /* ---------- Auth helpers ---------- */

    function getToken() {
        return localStorage.getItem("token");
    }

    function getAuthHeaders(includeJson = false) {
        const token = getToken();
        const headers = {
            Accept: "application/json",
        };

        if (includeJson) {
            headers["Content-Type"] = "application/json";
        }

        if (token) {
            headers.Authorization = `Bearer ${token}`;
        }

        return headers;
    }

    async function readJson(response) {
        try {
            return await response.json();
        } catch {
            return {};
        }
    }

    function getErrorMessage(payload, fallback) {
        if (!payload) return fallback;

        if (typeof payload.message === "string" && payload.message.trim()) {
            return payload.message;
        }

        if (
            payload.error &&
            typeof payload.error === "object" &&
            typeof payload.error.message === "string" &&
            payload.error.message.trim()
        ) {
            return payload.error.message;
        }

        if (typeof payload.error === "string" && payload.error.trim()) {
            return payload.error;
        }

        return fallback;
    }

    async function fetchCurrentUser() {
        const token = getToken();

        if (!token) return null;

        if (currentUserCache.token === token && currentUserCache.promise) {
            return currentUserCache.promise;
        }

        const promise = (async () => {
            try {
                const response = await fetch(`${API_BASE}/profile`, {
                    method: "GET",
                    headers: getAuthHeaders(false),
                });

                if (!response.ok) return null;

                const result = await readJson(response);
                const user = result.data || result.user || result;

                if (!user) return null;

                const userId = user.id ?? user._id;

                if (userId === undefined || userId === null) return null;

                return {
                    id: String(userId),
                    username: user.username || "",
                    avatar: user.avatar || null,
                };
            } catch (error) {
                console.error("Error fetching current user:", error);
                return null;
            }
        })();

        currentUserCache.token = token;
        currentUserCache.promise = promise;
        currentUserCache.user = null;

        promise.then((user) => {
            if (currentUserCache.token === token) {
                currentUserCache.user = user;
            }
        });

        return promise;
    }


    /* ---------- API helpers ---------- */

    async function fetchReviewsForType(targetType, { force = false } = {}) {
        if (!force && Array.isArray(reviewsByType[targetType])) {
            return reviewsByType[targetType];
        }

        if (!force && loadingByType[targetType]) {
            return loadingByType[targetType];
        }

        const request = (async () => {
            try {
                const params = new URLSearchParams({ targetType });
                const response = await fetch(`${REVIEWS_URL}?${params.toString()}`, {
                    method: "GET",
                    headers: getAuthHeaders(false),
                });

                const result = await readJson(response);

                if (!response.ok || !result.success || !Array.isArray(result.data)) {
                    throw new Error(
                        getErrorMessage(result, "Failed to load reviews.")
                    );
                }

                reviewsByType[targetType] = result.data;
                return result.data;
            } catch (error) {
                console.error(`Error fetching ${targetType} reviews:`, error);

                if (!Array.isArray(reviewsByType[targetType])) {
                    reviewsByType[targetType] = [];
                }

                return reviewsByType[targetType];
            } finally {
                loadingByType[targetType] = null;
            }
        })();

        loadingByType[targetType] = request;

        return request;
    }

    async function fetchTargetReviews(targetType, targetId) {
        const params = new URLSearchParams({
            targetType,
            targetId: String(targetId),
        });

        const response = await fetch(`${REVIEWS_URL}?${params.toString()}`, {
            method: "GET",
            headers: getAuthHeaders(false),
        });

        const result = await readJson(response);

        if (!response.ok) {
            throw new Error(
                getErrorMessage(result, "Failed to load reviews.")
            );
        }

        if (!result.success || !Array.isArray(result.data)) {
            throw new Error("Invalid reviews response.");
        }

        updateCacheForTarget(targetType, targetId, result.data);

        return result.data;
    }

    function updateCacheForTarget(targetType, targetId, reviews) {
        if (!Array.isArray(reviewsByType[targetType])) {
            reviewsByType[targetType] = [...reviews];
            return;
        }

        const otherReviews = reviewsByType[targetType].filter(
            (review) => String(review.targetId) !== String(targetId)
        );

        reviewsByType[targetType] = [...otherReviews, ...reviews];
    }

    function getTargetReviews(targetType, targetId) {
        const allReviews = Array.isArray(reviewsByType[targetType])
            ? reviewsByType[targetType]
            : [];

        return allReviews.filter(
            (review) => String(review.targetId) === String(targetId)
        );
    }

    function getAverageRating(targetType, targetId) {
        const ratedReviews = getTargetReviews(targetType, targetId).filter(
            (review) => Number(review.rating) > 0
        );

        if (ratedReviews.length === 0) return 0;

        const total = ratedReviews.reduce(
            (sum, review) => sum + Number(review.rating),
            0
        );

        return total / ratedReviews.length;
    }

    function getRatingDisplay(targetType, targetId) {
        const ratedReviews = getTargetReviews(targetType, targetId).filter(
            (review) => Number(review.rating) > 0
        );

        if (ratedReviews.length === 0) return "No ratings yet";

        const average = (
            ratedReviews.reduce(
                (sum, review) => sum + Number(review.rating),
                0
            ) / ratedReviews.length
        ).toFixed(1);

        return `⭐ ${average} / 5 (${ratedReviews.length} Ratings)`;
    }

    function getReviewCount(targetType, targetId) {
        return getTargetReviews(targetType, targetId).length;
    }


    /* ---------- Render helpers ---------- */

    function getUserId(user) {
        if (!user) return "";
        const id = user.id ?? user._id;
        return id === undefined || id === null ? "" : String(id);
    }

    function getReviewAuthorId(review) {
        if (!review || !review.author) return "";

        if (typeof review.author === "object") {
            const id = review.author.id ?? review.author._id;
            return id === undefined || id === null ? "" : String(id);
        }

        return String(review.author);
    }

    function getAuthorName(review) {
        if (review && review.author && typeof review.author === "object") {
            const username = review.author.username;

            if (typeof username === "string" && username.trim()) {
                return username.trim();
            }
        }

        if (review && typeof review.authorName === "string" && review.authorName.trim()) {
            return review.authorName.trim();
        }

        return "Unknown user";
    }

    function getReviewAuthorAvatar(review) {
        if (
            review &&
            review.author &&
            typeof review.author === "object" &&
            typeof review.author.avatar === "string" &&
            review.author.avatar.trim()
        ) {
            return review.author.avatar.trim();
        }

        return null;
    }

    function resolveAvatarUrl(avatar) {
        const value =
            typeof avatar === "string" && avatar.trim()
                ? avatar.trim()
                : DEFAULT_AVATAR;

        if (/^(https?:|data:|blob:)/i.test(value)) {
            return value;
        }

        try {
            return new URL(value.startsWith("/") ? value : `/${value}`, API_ORIGIN)
                .href;
        } catch {
            return DEFAULT_AVATAR;
        }
    }

    function formatDate(value) {
        if (!value) return "";

        const date = new Date(value);

        if (Number.isNaN(date.getTime())) {
            return typeof value === "string" ? value : "";
        }

        return date.toLocaleDateString();
    }

    function canDeleteReview(review, currentUser) {
        const currentUserId = getUserId(currentUser);

        if (!currentUserId) return false;

        return currentUserId === getReviewAuthorId(review);
    }


    /* ---------- Reusable feedback UI ---------- */

    function createFeedbackSection({ targetType, mount, onChange }) {
        if (!mount) {
            throw new Error("Feedback section needs a mount element.");
        }

        const wrapper = document.createElement("div");
        wrapper.className = "details-feedback";
        wrapper.dataset.targetType = targetType;

        wrapper.innerHTML = `
            <section class="details-rating" aria-label="Rating and reviews">
                <h3>Rating &amp; Reviews</h3>

                <div class="details-rating-summary">Loading ratings...</div>

                <button type="button" class="details-add-review">
                    Add Review
                </button>

                <form class="details-review-form" hidden>
                    <div
                        class="details-review-stars"
                        role="group"
                        aria-label="Select rating"
                    >
                        ${[1, 2, 3, 4, 5].map((rating) => `
                            <button
                                type="button"
                                class="details-review-star"
                                data-rating="${rating}"
                                aria-label="${rating} star${rating === 1 ? "" : "s"}"
                            >
                                ★
                            </button>
                        `).join("")}
                    </div>

                    <textarea
                        class="details-review-input"
                        rows="4"
                        maxlength="2000"
                        placeholder="Write your review..."
                    ></textarea>

                    <p class="details-form-error" role="alert" hidden></p>

                    <button type="submit" class="details-submit-review">
                        Submit Review
                    </button>
                </form>

                <div class="details-reviews-list"></div>
            </section>

            <section class="details-comments" aria-label="Comments">
                <h3>Comments</h3>

                <div class="details-comments-list"></div>
            </section>
        `;

        mount.appendChild(wrapper);

        const summaryElement = wrapper.querySelector(".details-rating-summary");
        const addReviewButton = wrapper.querySelector(".details-add-review");
        const reviewForm = wrapper.querySelector(".details-review-form");
        const starButtons = [...wrapper.querySelectorAll(".details-review-star")];
        const reviewInput = wrapper.querySelector(".details-review-input");
        const formError = wrapper.querySelector(".details-form-error");
        const submitButton = wrapper.querySelector(".details-submit-review");
        const reviewsList = wrapper.querySelector(".details-reviews-list");
        const commentsList = wrapper.querySelector(".details-comments-list");

        let activeTargetId = null;
        let currentUser = null;
        let selectedRating = 0;
        let isSubmitting = false;
        let loadSequence = 0;

        function showFormError(message) {
            formError.textContent = message;
            formError.hidden = !message;
        }

        function updateStars() {
            starButtons.forEach((star) => {
                star.classList.toggle(
                    "active",
                    Number(star.dataset.rating) <= selectedRating
                );
            });
        }

        function resetForm() {
            selectedRating = 0;
            reviewInput.value = "";
            updateStars();
            showFormError("");
            reviewForm.hidden = true;
        }

        function setLoadingState() {
            summaryElement.textContent = "Loading ratings...";
            reviewsList.innerHTML = `<p class="details-empty">Loading reviews...</p>`;
            commentsList.innerHTML = `<p class="details-empty">Loading comments...</p>`;
        }

        function setErrorState(message) {
            summaryElement.textContent = "Unable to load ratings.";
            reviewsList.innerHTML = `<p class="details-empty"></p>`;
            commentsList.innerHTML = `<p class="details-empty"></p>`;

            reviewsList.querySelector("p").textContent =
                message || "Unable to load reviews. Please try again.";
            commentsList.querySelector("p").textContent =
                "Unable to load comments. Please try again.";
        }

        function createDeleteButton(review, kind) {
            const button = document.createElement("button");
            button.type = "button";
            button.className = "details-delete-btn";
            button.textContent = "Delete";
            button.addEventListener("click", () =>
                handleDelete(review, button, kind)
            );
            return button;
        }

        function createItemHeader(review) {
            const header = document.createElement("div");
            header.className = "details-item__header";

            const author = document.createElement("span");
            author.className = "details-item__author";
            author.textContent = getAuthorName(review);

            const date = document.createElement("span");
            date.className = "details-item__date";
            date.textContent = formatDate(review.createdAt || review.date);

            header.append(author, date);
            return header;
        }

        function renderFeedback(reviews, user) {
            const ratedReviews = reviews.filter(
                (review) => Number(review.rating) > 0
            );
            const commentedReviews = reviews.filter(
                (review) =>
                    typeof review.comment === "string" &&
                    review.comment.trim().length > 0
            );

            const average = ratedReviews.length
                ? (
                    ratedReviews.reduce(
                        (sum, review) => sum + Number(review.rating),
                        0
                    ) / ratedReviews.length
                ).toFixed(1)
                : null;

            summaryElement.textContent = ratedReviews.length
                ? `⭐ ${average} / 5 (${ratedReviews.length} Ratings)`
                : "No ratings yet";

            reviewsList.innerHTML = "";
            commentsList.innerHTML = "";

            if (ratedReviews.length === 0) {
                reviewsList.innerHTML = `<p class="details-empty">No reviews yet.</p>`;
            } else {
                ratedReviews.forEach((review) => {
                    const item = document.createElement("div");
                    item.className = "details-item";
                    item.appendChild(createItemHeader(review));

                    const rating = document.createElement("p");
                    rating.className = "details-item__rating";
                    rating.textContent = `⭐ ${Number(review.rating)} / 5`;
                    item.appendChild(rating);

                    if (canDeleteReview(review, user)) {
                        item.appendChild(createDeleteButton(review, "review"));
                    }

                    reviewsList.appendChild(item);
                });
            }

            if (commentedReviews.length === 0) {
                commentsList.innerHTML = `<p class="details-empty">No comments yet.</p>`;
            } else {
                commentedReviews.forEach((review) => {
                    const item = document.createElement("div");
                    item.className = "details-item";
                    item.appendChild(createItemHeader(review));

                    const text = document.createElement("p");
                    text.className = "details-item__text";
                    text.textContent = review.comment;
                    item.appendChild(text);

                    if (canDeleteReview(review, user)) {
                        item.appendChild(createDeleteButton(review, "comment"));
                    }

                    commentsList.appendChild(item);
                });
            }
        }

        async function refreshCurrentTarget() {
            if (activeTargetId === null) return;

            const targetId = activeTargetId;
            const sequence = ++loadSequence;

            setLoadingState();

            try {
                const [reviews, user] = await Promise.all([
                    fetchTargetReviews(targetType, targetId),
                    fetchCurrentUser(),
                ]);

                if (sequence !== loadSequence) return;

                currentUser = user;
                renderFeedback(reviews, user);
            } catch (error) {
                if (sequence !== loadSequence) return;

                console.error("Error loading reviews:", error);
                setErrorState(error.message);
            }
        }

        async function setTarget(targetId) {
            activeTargetId =
                targetId === undefined || targetId === null || targetId === ""
                    ? null
                    : String(targetId);

            resetForm();

            if (activeTargetId === null) {
                summaryElement.textContent = "No ratings yet";
                reviewsList.innerHTML = `<p class="details-empty">No reviews yet.</p>`;
                commentsList.innerHTML = `<p class="details-empty">No comments yet.</p>`;
                return;
            }

            await refreshCurrentTarget();
        }

        async function handleDelete(review, button, kind) {
            if (!canDeleteReview(review, currentUser)) return;

            const reviewId = review.id || review._id;

            if (!reviewId) {
                alert("Unable to delete: the review ID is missing.");
                return;
            }

            const confirmed = confirm(
                `Are you sure you want to delete this ${kind}?`
            );

            if (!confirmed) return;

            const originalText = button.textContent;
            button.disabled = true;
            button.textContent = "Deleting...";

            try {
                const response = await fetch(
                    `${REVIEWS_URL}/${encodeURIComponent(reviewId)}`,
                    {
                        method: "DELETE",
                        headers: getAuthHeaders(false),
                    }
                );

                const result = await readJson(response);

                if (!response.ok) {
                    throw new Error(
                        getErrorMessage(
                            result,
                            "Failed to delete. Please try again."
                        )
                    );
                }

                await refreshCurrentTarget();

                if (typeof onChange === "function") {
                    onChange();
                }
            } catch (error) {
                console.error("Error deleting review:", error);
                alert(error.message || "Failed to delete. Please try again.");

                if (button.isConnected) {
                    button.disabled = false;
                    button.textContent = originalText;
                }
            }
        }

        addReviewButton.addEventListener("click", () => {
            reviewForm.hidden = !reviewForm.hidden;
            showFormError("");

            if (!reviewForm.hidden) {
                reviewInput.focus();
            }
        });

        starButtons.forEach((star) => {
            star.addEventListener("click", () => {
                selectedRating = Number(star.dataset.rating);
                updateStars();
                showFormError("");
            });
        });

        reviewForm.addEventListener("submit", async (event) => {
            event.preventDefault();

            if (isSubmitting) return;

            showFormError("");

            if (!getToken()) {
                showFormError("Please log in to submit a review or comment.");
                return;
            }

            const comment = reviewInput.value.trim();

            if (selectedRating === 0 && !comment) {
                showFormError("Please add a rating or a comment.");
                return;
            }

            if (activeTargetId === null) return;

            isSubmitting = true;
            submitButton.disabled = true;
            submitButton.textContent = "Submitting...";

            try {
                const response = await fetch(REVIEWS_URL, {
                    method: "POST",
                    headers: getAuthHeaders(true),
                    body: JSON.stringify({
                        targetType,
                        targetId: activeTargetId,
                        rating: selectedRating,
                        comment,
                    }),
                });

                const result = await readJson(response);

                if (!response.ok) {
                    throw new Error(
                        getErrorMessage(
                            result,
                            "Failed to submit review. Please try again."
                        )
                    );
                }

                resetForm();
                await refreshCurrentTarget();

                if (typeof onChange === "function") {
                    onChange();
                }
            } catch (error) {
                console.error("Error submitting review:", error);
                showFormError(
                    error.message || "Failed to submit review. Please try again."
                );
            } finally {
                isSubmitting = false;
                submitButton.disabled = false;
                submitButton.textContent = "Submit Review";
            }
        });

        return {
            wrapper,
            setTarget,
            reload: refreshCurrentTarget,
            clear: () => setTarget(null),
        };
    }

    /* ---------- List comments UI ---------- */

    function createCommentsSection({
        targetType = "List",
        targetId = null,
        mount,
        heading = "Comments",
        onChange,
    } = {}) {
        if (!mount) {
            throw new Error("Comments section needs a mount element.");
        }

        const wrapper = document.createElement("section");
        wrapper.className = "details-comments list-comments";
        wrapper.dataset.targetType = targetType;
        wrapper.setAttribute("aria-label", heading);

        const title = document.createElement("h3");
        title.textContent = heading;

        const composer = document.createElement("div");
        composer.className = "list-comments__composer";

        const commentsList = document.createElement("div");
        commentsList.className = "details-comments-list list-comments__list";

        wrapper.append(title, composer, commentsList);
        mount.appendChild(wrapper);

        let activeTargetId =
            targetId === undefined || targetId === null || targetId === ""
                ? null
                : String(targetId);
        let currentUser = null;
        let isSubmitting = false;
        let loadSequence = 0;

        function renderLoadError(message) {
            commentsList.innerHTML = "";
            const errorBox = document.createElement("div");
            errorBox.className = "list-comments__error";

            const text = document.createElement("p");
            text.className = "details-empty";
            text.textContent =
                message || "Unable to load comments. Please try again.";

            const retry = document.createElement("button");
            retry.type = "button";
            retry.className = "details-add-review list-comments__retry";
            retry.textContent = "Try Again";
            retry.addEventListener("click", () => refresh());

            errorBox.append(text, retry);
            commentsList.appendChild(errorBox);
        }

        function renderComposer(user) {
            if (!getToken() || !user) {
                if (composer.dataset.mode === "guest") return;

                composer.dataset.mode = "guest";
                composer.innerHTML = `
                    <p class="list-comments__login">
                        Please <a href="login.html">log in</a> to add a comment.
                    </p>
                `;
                return;
            }

            if (composer.dataset.mode === "form") return;

            composer.dataset.mode = "form";
            composer.innerHTML = `
                <form class="list-comments-form">
                    <textarea
                        class="details-review-input list-comments-form__input"
                        rows="3"
                        maxlength="2000"
                        placeholder="Write a comment..."
                        aria-label="Write a comment"
                    ></textarea>

                    <p class="details-form-error" role="alert" hidden></p>

                    <div class="list-comments-form__footer">
                        <span class="list-comments-form__hint">
                            Share something helpful about this list.
                        </span>
                        <button type="submit" class="details-submit-review">
                            Post Comment
                        </button>
                    </div>
                </form>
            `;

            const form = composer.querySelector("form");
            const textarea = composer.querySelector("textarea");
            const formError = composer.querySelector(".details-form-error");
            const submitButton = composer.querySelector(".details-submit-review");

            function showFormError(message) {
                formError.textContent = message;
                formError.hidden = !message;
            }

            textarea.addEventListener("input", () => {
                if (!formError.hidden) showFormError("");
            });

            form.addEventListener("submit", async (event) => {
                event.preventDefault();

                if (isSubmitting) return;

                showFormError("");

                if (!getToken()) {
                    renderComposer(null);
                    return;
                }

                const comment = textarea.value.trim();

                if (!comment) {
                    showFormError("Please write a comment before submitting.");
                    textarea.focus();
                    return;
                }

                if (comment.length > 2000) {
                    showFormError(
                        "Comment cannot be longer than 2000 characters."
                    );
                    return;
                }

                if (activeTargetId === null) return;

                isSubmitting = true;
                submitButton.disabled = true;
                submitButton.textContent = "Posting...";

                try {
                    const response = await fetch(REVIEWS_URL, {
                        method: "POST",
                        headers: getAuthHeaders(true),
                        body: JSON.stringify({
                            targetType,
                            targetId: activeTargetId,
                            rating: 0,
                            comment,
                        }),
                    });

                    const result = await readJson(response);

                    if (!response.ok) {
                        if (response.status === 401) {
                            currentUser = null;
                            renderComposer(null);
                            return;
                        }

                        throw new Error(
                            getErrorMessage(
                                result,
                                "Failed to post comment. Please try again."
                            )
                        );
                    }

                    textarea.value = "";
                    showFormError("");
                    await refresh({ silent: true });

                    if (typeof onChange === "function") {
                        onChange();
                    }
                } catch (error) {
                    console.error("Error posting comment:", error);
                    showFormError(
                        error.message ||
                            "Failed to post comment. Please try again."
                    );
                } finally {
                    isSubmitting = false;
                    if (submitButton.isConnected) {
                        submitButton.disabled = false;
                        submitButton.textContent = "Post Comment";
                    }
                }
            });
        }

        async function handleDelete(review, button) {
            if (!canDeleteReview(review, currentUser)) return;

            const reviewId = review.id || review._id;

            if (!reviewId) {
                alert("Unable to delete: the comment ID is missing.");
                return;
            }

            const confirmed = confirm(
                "Are you sure you want to delete this comment?"
            );

            if (!confirmed) return;

            const originalText = button.textContent;
            button.disabled = true;
            button.textContent = "Deleting...";

            try {
                const response = await fetch(
                    `${REVIEWS_URL}/${encodeURIComponent(reviewId)}`,
                    {
                        method: "DELETE",
                        headers: getAuthHeaders(false),
                    }
                );

                const result = await readJson(response);

                if (!response.ok) {
                    throw new Error(
                        getErrorMessage(
                            result,
                            "Failed to delete comment. Please try again."
                        )
                    );
                }

                await refresh({ silent: true });

                if (typeof onChange === "function") {
                    onChange();
                }
            } catch (error) {
                console.error("Error deleting comment:", error);
                alert(
                    error.message ||
                        "Failed to delete comment. Please try again."
                );

                if (button.isConnected) {
                    button.disabled = false;
                    button.textContent = originalText;
                }
            }
        }

        function createCommentElement(review, user) {
            const item = document.createElement("article");
            item.className = "details-item list-comment";

            const authorName = getAuthorName(review);
            const authorId = getReviewAuthorId(review);

            const avatar = document.createElement("img");
            avatar.className = "list-comment__avatar";
            avatar.alt = `${authorName} profile picture`;
            avatar.loading = "lazy";
            avatar.width = 42;
            avatar.height = 42;
            avatar.src = resolveAvatarUrl(getReviewAuthorAvatar(review));
            avatar.addEventListener("error", () => {
                const fallback = resolveAvatarUrl(DEFAULT_AVATAR);
                if (avatar.src !== fallback) avatar.src = fallback;
            });

            const content = document.createElement("div");
            content.className = "list-comment__content";

            const header = document.createElement("div");
            header.className = "details-item__header";

            if (authorId) {
                const authorLink = document.createElement("a");
                authorLink.className =
                    "details-item__author list-comment__author";
                authorLink.href = `profile.html?id=${encodeURIComponent(
                    authorId
                )}`;
                authorLink.textContent = authorName;
                header.appendChild(authorLink);
            } else {
                const author = document.createElement("span");
                author.className = "details-item__author";
                author.textContent = authorName;
                header.appendChild(author);
            }

            const dateText = formatDate(review.createdAt || review.date);

            if (dateText) {
                const date = document.createElement("time");
                date.className = "details-item__date";
                date.dateTime = review.createdAt || review.date || "";
                date.textContent = dateText;
                header.appendChild(date);
            }

            content.appendChild(header);

            const text = document.createElement("p");
            text.className = "details-item__text";
            text.textContent = review.comment;
            content.appendChild(text);

            if (canDeleteReview(review, user)) {
                const deleteButton = document.createElement("button");
                deleteButton.type = "button";
                deleteButton.className = "details-delete-btn";
                deleteButton.textContent = "Delete";
                deleteButton.addEventListener("click", () =>
                    handleDelete(review, deleteButton)
                );
                content.appendChild(deleteButton);
            }

            item.append(avatar, content);
            return item;
        }

        function renderComments(reviews, user) {
            const comments = (Array.isArray(reviews) ? reviews : []).filter(
                (review) =>
                    typeof review.comment === "string" &&
                    review.comment.trim().length > 0
            );

            commentsList.innerHTML = "";

            if (comments.length === 0) {
                const empty = document.createElement("p");
                empty.className = "details-empty";
                empty.textContent = getToken()
                    ? "No comments yet. Be the first to share your thoughts."
                    : "No comments yet.";
                commentsList.appendChild(empty);
                return;
            }

            comments.forEach((review) => {
                commentsList.appendChild(createCommentElement(review, user));
            });
        }

        async function refresh({ silent = false } = {}) {
            if (activeTargetId === null) {
                commentsList.innerHTML =
                    '<p class="details-empty">No comments yet.</p>';
                return;
            }

            const targetIdSnapshot = activeTargetId;
            const sequence = ++loadSequence;

            if (!silent) {
                commentsList.innerHTML =
                    '<p class="details-empty">Loading comments...</p>';
            }

            try {
                const [reviews, user] = await Promise.all([
                    fetchTargetReviews(targetType, targetIdSnapshot),
                    fetchCurrentUser(),
                ]);

                if (sequence !== loadSequence) return;

                currentUser = user;
                renderComposer(user);
                renderComments(reviews, user);
            } catch (error) {
                if (sequence !== loadSequence) return;

                console.error("Error loading comments:", error);
                renderComposer(currentUser);
                renderLoadError(error.message);
            }
        }

        // Initial load.
        refresh();

        return {
            wrapper,
            reload: () => refresh({ silent: true }),
            setTarget(newTargetId) {
                activeTargetId =
                    newTargetId === undefined ||
                    newTargetId === null ||
                    newTargetId === ""
                        ? null
                        : String(newTargetId);
                currentUser = null;
                composer.innerHTML = "";
                delete composer.dataset.mode;
                return refresh();
            },
        };
    }

    global.TechHubReviews = {
        fetchReviewsForType,
        fetchTargetReviews,
        fetchCurrentUser,
        getAverageRating,
        getRatingDisplay,
        getReviewCount,
        createFeedbackSection,
        createCommentsSection,
    };
})(window);
