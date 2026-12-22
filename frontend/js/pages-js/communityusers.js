const container = document.getElementById("users_container");
const statusText = document.getElementById("users_status");
const searchInput = document.getElementById("users-search-input");

const USERS_PER_PAGE = 10;

let allUsers = [];
let currentPage = 1;

const API_BASE_URL = window.TECHHUB_CONFIG
    ? window.TECHHUB_CONFIG.API_ORIGIN
    : (window.location.port === "5500" ? "http://localhost:5000" : window.location.origin);

function getAuthToken() {
    return localStorage.getItem("token") || localStorage.getItem("authToken") || localStorage.getItem("accessToken");
}

function getAuthHeaders() {
    const token = getAuthToken();
    const headers = { "Content-Type": "application/json" };
    if (token) headers.Authorization = `Bearer ${token}`;
    return headers;
}

function getCurrentUserId() {
    // Best-effort: decode JWT payload (no verification; server is source of truth).
    const token = getAuthToken();
    if (!token) return null;
    try {
        const payload = JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
        return payload.userId ? String(payload.userId) : null;
    } catch (_) {
        return null;
    }
}


// ==========================================
// Create Pagination Container
// ==========================================

const paginationContainer = document.createElement("div");

paginationContainer.className = "users-pagination";
paginationContainer.id = "users-pagination";

container.insertAdjacentElement("afterend", paginationContainer);


// ==========================================
// Follow / Unfollow
// ==========================================

async function toggleFollow(user, button) {
    const token = getAuthToken();
    if (!token) {
        window.location.href = "login.html";
        return;
    }

    const userId = user._id || user.id;
    if (!userId) return;

    button.disabled = true;
    const wasFollowing = Boolean(user.isFollowing);

    try {
        const res = await fetch(`${API_BASE_URL}/api/users/${encodeURIComponent(userId)}/follow`, {
            method: wasFollowing ? "DELETE" : "POST",
            headers: getAuthHeaders(),
        });

        const payload = await res.json().catch(() => ({}));
        if (!res.ok || payload.success === false) {
            throw new Error(payload.message || payload.error || "Follow action failed");
        }

        // Update local state so search/pagination keeps correct state.
        user.isFollowing = Boolean(payload.data?.isFollowing);
        if (typeof payload.data?.followersCount === "number") {
            user.followersCount = payload.data.followersCount;
        }

        button.textContent = user.isFollowing ? "Following" : "Follow";
        button.classList.toggle("is-following", user.isFollowing);
        button.setAttribute("aria-pressed", String(user.isFollowing));
    } catch (error) {
        console.error("Follow toggle error:", error);
        button.textContent = wasFollowing ? "Following" : "Follow";
    } finally {
        button.disabled = false;
    }
}


// ==========================================
// Create User Card
// ==========================================

function createUserBox(user) {

    const userId = user._id || user.id;

    const box = document.createElement("div");
    box.className = "user_box";

    const profileLink = document.createElement("a");
    profileLink.className = "user_box__link";
    profileLink.href = `profile.html?id=${encodeURIComponent(userId)}`;

    const avatar = document.createElement("img");

    avatar.className = "user_avatar";
    avatar.src = user.avatar || "../assets/img/coolglassesedited.jpeg";
    avatar.alt = `${user.username}'s profile picture`;

    avatar.onerror = function () {
        this.src = "../assets/img/coolglassesedited.jpeg";
    };

    const info = document.createElement("div");
    info.className = "user_info";

    const name = document.createElement("h3");
    name.className = "user_name";
    name.textContent = user.username || "User";

    const role = document.createElement("p");
    role.className = "user_role";
    role.textContent = user.role || "Tech Hub Member";

    info.append(name, role);

    if (user.bio) {

        const bio = document.createElement("p");

        bio.className = "user_bio";
        bio.textContent = user.bio;

        info.append(bio);
    }

    const arrow = document.createElement("span");

    arrow.className = "user_arrow";
    arrow.textContent = "→";

    profileLink.append(avatar, info, arrow);
    box.append(profileLink);

    // Follow button (hide for own card)
    const me = getCurrentUserId();
    const isSelf = Boolean(user.isSelf) || (me && String(userId) === String(me));
    const loggedIn = Boolean(getAuthToken());

    if (!isSelf) {
        const followBtn = document.createElement("button");
        followBtn.type = "button";
        followBtn.className = "user-follow-btn" + (user.isFollowing ? " is-following" : "");
        followBtn.textContent = user.isFollowing ? "Following" : "Follow";
        followBtn.setAttribute("aria-pressed", String(Boolean(user.isFollowing)));
        followBtn.setAttribute("aria-label", `${user.isFollowing ? "Unfollow" : "Follow"} ${user.username || "user"}`);

        followBtn.addEventListener("click", (e) => {
            e.preventDefault();
            e.stopPropagation();
            toggleFollow(user, followBtn);
        });

        // If not logged in, still show button but it redirects to login.
        if (!loggedIn) {
            followBtn.title = "Log in to follow users";
        }

        box.append(followBtn);
    } else {
        const selfTag = document.createElement("span");
        selfTag.className = "user-self-tag";
        selfTag.textContent = "You";
        box.append(selfTag);
    }

    return box;
}


// ==========================================
// Display Users
// ==========================================

function displayUsers(users) {

    container.replaceChildren();
    paginationContainer.innerHTML = "";

    if (users.length === 0) {

        statusText.textContent = searchInput.value.trim()
            ? "No users match your search."
            : "No users yet.";

        return;
    }

    statusText.textContent = "";

    // Calculate total pages.
    const totalPages = Math.ceil(users.length / USERS_PER_PAGE);

    // Make sure current page is valid.
    if (currentPage > totalPages) {
        currentPage = totalPages;
    }

    // Calculate current page range.
    const startIndex = (currentPage - 1) * USERS_PER_PAGE;
    const endIndex = startIndex + USERS_PER_PAGE;

    // Get users for the current page.
    const currentUsers = users.slice(startIndex, endIndex);

    // Create and display user cards.
    const userCards = currentUsers.map(createUserBox);

    container.append(...userCards);

    displayPagination(totalPages);
}


// ==========================================
// Pagination
// ==========================================

function displayPagination(totalPages) {

    paginationContainer.innerHTML = "";

    // Hide pagination if there is only one page.
    if (totalPages <= 1) {
        return;
    }

    // Previous Button.
    const previousButton = document.createElement("button");

    previousButton.className = "pagination-btn";
    previousButton.textContent = "Previous";
    previousButton.type = "button";
    previousButton.disabled = currentPage === 1;

    previousButton.addEventListener("click", () => {

        if (currentPage > 1) {

            currentPage--;

            searchUsers();

            container.scrollIntoView({
                behavior: "smooth",
                block: "start"
            });
        }
    });


    // Current Page Information.
    const pageInfo = document.createElement("span");

    pageInfo.className = "pagination-info";
    pageInfo.textContent = `Page ${currentPage} of ${totalPages}`;


    // Next Button.
    const nextButton = document.createElement("button");

    nextButton.className = "pagination-btn";
    nextButton.textContent = "Next";
    nextButton.type = "button";
    nextButton.disabled = currentPage === totalPages;

    nextButton.addEventListener("click", () => {

        if (currentPage < totalPages) {

            currentPage++;

            searchUsers();

            container.scrollIntoView({
                behavior: "smooth",
                block: "start"
            });
        }
    });


    paginationContainer.append(
        previousButton,
        pageInfo,
        nextButton
    );
}


// ==========================================
// Search Users
// ==========================================

function searchUsers() {

    const searchValue = searchInput.value
        .trim()
        .toLowerCase();

    const filteredUsers = allUsers.filter(user =>
        (user.username || "")
            .toLowerCase()
            .includes(searchValue)
    );

    displayUsers(filteredUsers);
}


// ==========================================
// Load Users
// ==========================================

async function loadUsers() {

    try {

        statusText.textContent = "Loading users...";

        const response = await fetch(
            `${API_BASE_URL}/api/users`,
            { headers: getAuthHeaders() }
        );

        if (!response.ok) {
            throw new Error(`Request failed: ${response.status}`);
        }

        const payload = await response.json();

        allUsers = Array.isArray(payload)
            ? payload
            : payload.data || payload.users || [];

        currentPage = 1;

        searchUsers();

    } catch (error) {

        console.error("Error loading users:", error);

        allUsers = [];

        container.replaceChildren();
        paginationContainer.innerHTML = "";

        statusText.textContent =
            "Couldn't load the users. Please try again later.";
    }
}


// ==========================================
// Initialize
// ==========================================

searchInput.addEventListener("input", () => {

    // Return to the first page when searching.
    currentPage = 1;

    searchUsers();
});

loadUsers();
