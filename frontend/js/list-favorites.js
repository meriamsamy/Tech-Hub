/* =========================================
   COMMUNITY LIST FAVORITES
   - Reuses the existing profile saved-items API
   - Community Lists are saved with itemType "List"
   - Favorites are always scoped to the authenticated user on the backend
======================================== */

(function (global) {
    "use strict";

    const API_BASE = window.TECHHUB_CONFIG ? window.TECHHUB_CONFIG.API_BASE_URL : "http://localhost:5000/api";
    const SAVED_ITEMS_URL = `${API_BASE}/profile/saved-items`;

    function getToken() {
        return (
            localStorage.getItem("token") ||
            localStorage.getItem("authToken") ||
            localStorage.getItem("accessToken")
        );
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

    function createAuthError() {
        const error = new Error("Please log in to manage your favorites.");
        error.authRequired = true;
        return error;
    }

    async function fetchSavedItems() {
        if (!getToken()) return [];

        const response = await fetch(SAVED_ITEMS_URL, {
            method: "GET",
            headers: getAuthHeaders(false),
        });

        const payload = await readJson(response);

        // An expired/invalid token should simply show the logged-out state.
        if (response.status === 401) return [];

        if (!response.ok || payload.success === false) {
            throw new Error(
                getErrorMessage(payload, "Failed to load saved items.")
            );
        }

        const data = payload.data || payload.savedItems || payload;
        return Array.isArray(data) ? data : [];
    }

    function getSavedListIds(items) {
        return new Set(
            (Array.isArray(items) ? items : [])
                .filter(
                    (item) =>
                        item &&
                        item.itemType === "List" &&
                        item.externalId !== undefined &&
                        item.externalId !== null
                )
                .map((item) => String(item.externalId))
        );
    }

    function isListSaved(items, listId) {
        return getSavedListIds(items).has(String(listId));
    }

    async function addFavorite(listId) {
        if (!getToken()) throw createAuthError();

        const response = await fetch(SAVED_ITEMS_URL, {
            method: "POST",
            headers: getAuthHeaders(true),
            body: JSON.stringify({
                itemType: "List",
                externalId: String(listId),
            }),
        });

        const payload = await readJson(response);

        if (response.status === 401) throw createAuthError();

        if (!response.ok || payload.success === false) {
            throw new Error(
                getErrorMessage(payload, "Failed to add list to favorites.")
            );
        }

        return payload;
    }

    async function removeFavorite(listId) {
        if (!getToken()) throw createAuthError();

        const params = new URLSearchParams({
            itemType: "List",
            externalId: String(listId),
        });

        const response = await fetch(
            `${SAVED_ITEMS_URL}?${params.toString()}`,
            {
                method: "DELETE",
                headers: getAuthHeaders(false),
            }
        );

        const payload = await readJson(response);

        if (response.status === 401) throw createAuthError();

        if (!response.ok || payload.success === false) {
            throw new Error(
                getErrorMessage(
                    payload,
                    "Failed to remove list from favorites."
                )
            );
        }

        return payload;
    }

    async function toggleFavorite(listId, currentlySaved) {
        if (currentlySaved) {
            return removeFavorite(listId);
        }

        return addFavorite(listId);
    }

    function updateFavoriteButton(button, isSaved, { disabled = false } = {}) {
        if (!button) return;

        button.textContent = isSaved
            ? "Remove from Favorites"
            : "Add to Favorites";
        button.setAttribute("aria-pressed", isSaved ? "true" : "false");
        button.classList.toggle("is-favorite", Boolean(isSaved));
        button.disabled = Boolean(disabled);
    }

    global.TechHubFavorites = {
        getToken,
        fetchSavedItems,
        getSavedListIds,
        isListSaved,
        addFavorite,
        removeFavorite,
        toggleFavorite,
        updateFavoriteButton,
    };
})(window);
