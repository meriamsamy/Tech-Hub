
const API_BASE_URL = "http://localhost:5000/api";

const MY_LISTS_ENDPOINT = `${API_BASE_URL}/profile/lists`;
const MY_PROFILE_ENDPOINT = `${API_BASE_URL}/profile/me`;

let userLists = [];
let currentProfile = null;

// ==========================================
// Authentication & API Helpers
// ==========================================

function getAuthToken() {
  return (
    localStorage.getItem("token") ||
    localStorage.getItem("authToken") ||
    localStorage.getItem("accessToken")
  );
}

function getAuthHeaders() {
  const token = getAuthToken();

  const headers = {
    Accept: "application/json",
    "Content-Type": "application/json",
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  return headers;
}

async function apiRequest(url, options = {}) {
  const token = getAuthToken();

  if (!token) {
    window.location.href = "../login.html";
    throw new Error("You must login first.");
  }

  const response = await fetch(url, {
    ...options,
    headers: {
      ...getAuthHeaders(),
      ...options.headers,
    },
    credentials: "include",
  });

  let result = {};

  try {
    result = await response.json();
  } catch {
    // Response is not JSON.
  }

  if (response.status === 401 || response.status === 403) {
    throw new Error("Your session has expired. Please login again.");
  }

  if (!response.ok || result.success === false) {
    throw new Error(
      result.message ||
      result.error?.message ||
      `Request failed (${response.status})`
    );
  }

  return result;
}

// ==========================================
// Load Current User Profile
// ==========================================

function normalizeProfileResponse(result) {
  return result?.data?.user ||
         result?.data?.account ||
         result?.data ||
         result?.user ||
         result;
}

async function loadProfile() {
  try {
    const result = await apiRequest(MY_PROFILE_ENDPOINT);

    currentProfile = normalizeProfileResponse(result);

    if (!currentProfile || typeof currentProfile !== "object") {
      throw new Error("Invalid profile response.");
    }

    displayProfile();

  } catch (error) {
    console.error("Profile loading error:", error);

    const nameElement = document.getElementById("user-name");

    if (nameElement) {
      nameElement.textContent = "Unable to load profile";
    }

    const bioElement = document.querySelector(".bio");

    if (bioElement) {
      bioElement.textContent = error.message;
    }
  }
}

// ==========================================
// Components: Navbar & Footer
// ==========================================

async function loadComponent(container, path, name) {
  if (!container) {
    console.error(`${name} container not found.`);
    return false;
  }

  try {
    const response = await fetch(path);

    if (!response.ok) {
      throw new Error(`HTTP Error: ${response.status}`);
    }

    container.innerHTML = await response.text();

    fixComponentPaths(container);

    console.log(`${name} loaded successfully.`);
    return true;

  } catch (error) {
    console.error(`Error loading ${name}:`, error);
    return false;
  }
}

function fixComponentPaths(container) {
  container.querySelectorAll("a").forEach((link) => {
    const href = link.getAttribute("href");

    if (!href) return;

    if (href === "index.html") {
      link.setAttribute("href", "index.html");
    } else if (href.startsWith("pages/")) {
      link.setAttribute("href", "../" + href);
    }
  });

  container.querySelectorAll("img").forEach((img) => {
    ["src", "data-dark-src", "data-light-src"].forEach((attribute) => {
      const value = img.getAttribute(attribute);

      if (
        value &&
        !/^(https?:|data:|\/|\.\.\/|\.\/)/i.test(value)
      ) {
        img.setAttribute(attribute, "../" + value);
      }
    });
  });
}

async function loadPageComponents() {
  const pageShell = document.querySelector(".page-shell");

  let headerContainer = document.getElementById("header");
  let footerContainer = document.getElementById("footer-container");

  if (!headerContainer && pageShell) {
    headerContainer = document.createElement("div");
    headerContainer.id = "header";
    pageShell.prepend(headerContainer);
  }

  if (!footerContainer && pageShell) {
    footerContainer = document.createElement("div");
    footerContainer.id = "footer-container";
    pageShell.appendChild(footerContainer);
  }

  await Promise.all([
    loadComponent(headerContainer, "../components/navbar.html", "Navbar"),
    loadComponent(footerContainer, "../components/footer.html", "Footer"),
  ]);

  const savedTheme = localStorage.getItem("theme") || "dark";

  applyTheme(savedTheme);
  updateThemeIcons(savedTheme);
}

// ==========================================
// Display Current User Profile
// ==========================================

function displayProfile() {
  if (!currentProfile) return;

  const nameElement = document.getElementById("user-name");
  const metaElement = document.querySelector(".user-meta");
  const bioElement = document.querySelector(".bio");
  const skillsContainer = document.querySelector(".skill-list");

  const name =
    currentProfile.name ||
    currentProfile.fullName ||
    currentProfile.username ||
    "User";

  const role = currentProfile.role || "";
  const location = currentProfile.location || "";
  const bio = currentProfile.bio || "No bio added yet.";

  if (nameElement) {
    nameElement.textContent = name;
  }

  if (metaElement) {
    metaElement.textContent = [role, location]
      .filter(Boolean)
      .join(" • ") || "No additional information";
  }

  if (bioElement) {
    bioElement.textContent = bio;
  }

  if (skillsContainer) {
    skillsContainer.innerHTML = "";

    const skills = Array.isArray(currentProfile.skills)
      ? currentProfile.skills
      : [];

    if (skills.length === 0) {
      skillsContainer.textContent = "No skills added yet.";
      return;
    }

    skills.forEach((skill) => {
      const skillTag = document.createElement("span");

      skillTag.className = "skill-tag";
      skillTag.textContent = skill;

      skillsContainer.appendChild(skillTag);
    });
  }
}

// ==========================================
// Modal
// ==========================================

function createModal() {
  if (document.getElementById("profile-modal")) return;

  const modal = document.createElement("div");

  modal.id = "profile-modal";
  modal.className = "profile-modal";

  modal.innerHTML = `
    <div class="profile-modal__overlay"></div>

    <div class="profile-modal__panel">

      <button
        class="profile-modal__close"
        type="button"
        aria-label="Close modal">
        &times;
      </button>

      <div id="profile-modal-content"></div>

    </div>
  `;

  document.body.appendChild(modal);

  modal
    .querySelector(".profile-modal__close")
    .addEventListener("click", closeModal);

  modal
    .querySelector(".profile-modal__overlay")
    .addEventListener("click", closeModal);
}

function openModal(content) {
  createModal();

  const modal = document.getElementById("profile-modal");

  document.getElementById("profile-modal-content").innerHTML = content;

  modal.classList.add("active");

  document.body.classList.add("profile-modal-open");
}

function closeModal() {
  document.getElementById("profile-modal")?.classList.remove("active");

  document.body.classList.remove("profile-modal-open");
}

function escapeHTML(value) {
  return String(value ?? "").replace(
    /[&<>"']/g,
    (char) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;",
      })[char]
  );
}

// ==========================================
// Edit Profile
// ==========================================

function editProfile() {
  if (!currentProfile) {
    alert("Profile information is not available.");
    return;
  }

  const skillsValue = Array.isArray(currentProfile.skills)
    ? currentProfile.skills.join(", ")
    : "";

  openModal(`
    <p class="small-label">PERSONAL INFORMATION</p>

    <h2 class="profile-modal__title">Edit Profile</h2>

    <p class="profile-modal__intro">
      Update your personal information.
    </p>

    <form id="edit-profile-form" class="profile-form">

      <div class="profile-form__field">
        <label for="edit-name">Full Name</label>
        <input
          type="text"
          id="edit-name"
          name="name"
          value="${escapeHTML(currentProfile.name || currentProfile.fullName || currentProfile.username || "")}"
          required
        >
      </div>

      <div class="profile-form__row">

        <div class="profile-form__field">
          <label for="edit-role">Current Role</label>
          <input
            type="text"
            id="edit-role"
            name="role"
            value="${escapeHTML(currentProfile.role || "")}"
          >
        </div>

        <div class="profile-form__field">
          <label for="edit-location">Location</label>
          <input
            type="text"
            id="edit-location"
            name="location"
            value="${escapeHTML(currentProfile.location || "")}"
          >
        </div>

      </div>

      <div class="profile-form__field">
        <label for="edit-bio">About Me</label>
        <textarea
          id="edit-bio"
          name="bio"
          rows="4"
        >${escapeHTML(currentProfile.bio || "")}</textarea>
      </div>

      <div class="profile-form__field">
        <label for="edit-skills">Skills</label>
        <input
          type="text"
          id="edit-skills"
          name="skills"
          value="${escapeHTML(skillsValue)}"
        >
        <small>Separate skills using commas.</small>
      </div>

      <div class="profile-form__actions">

        <button
          type="button"
          class="button button-outline"
          id="cancel-edit">
          Cancel
        </button>

        <button
          type="submit"
          class="button button-dark"
          id="save-profile">
          Save Changes
        </button>

      </div>

    </form>
  `);

  document.getElementById("cancel-edit")
    .addEventListener("click", closeModal);

  document
    .getElementById("edit-profile-form")
    .addEventListener("submit", async (event) => {

      event.preventDefault();

      const saveButton = document.getElementById("save-profile");

      const formData = new FormData(event.currentTarget);

      const updatedProfile = {
        name: formData.get("name").trim(),
        role: formData.get("role").trim(),
        location: formData.get("location").trim(),
        bio: formData.get("bio").trim(),

        skills: formData
          .get("skills")
          .split(",")
          .map((skill) => skill.trim())
          .filter(Boolean),
      };

      if (!updatedProfile.name) {
        alert("Please enter your name.");
        return;
      }

      try {
        saveButton.disabled = true;
        saveButton.textContent = "Saving...";

        const result = await apiRequest(MY_PROFILE_ENDPOINT, {
          method: "PUT",
          body: JSON.stringify(updatedProfile),
        });

        currentProfile = normalizeProfileResponse(result);

        // If the backend returns no updated profile,
        // reload the latest data from the server.
        if (!currentProfile || typeof currentProfile !== "object") {
          await loadProfile();
        } else {
          displayProfile();
        }

        closeModal();

      } catch (error) {
        console.error("Profile update error:", error);
        alert(error.message || "Could not update profile.");

        saveButton.disabled = false;
        saveButton.textContent = "Save Changes";
      }
    });
}

// ==========================================
// Settings
// ==========================================

function openSettings() {
  openModal(`
    <p class="small-label">ACCOUNT PREFERENCES</p>

    <h2 class="profile-modal__title">Settings</h2>

    <p class="profile-modal__intro">
      Manage your profile preferences.
    </p>

    <div class="settings-info">

      <div>
        <strong>Profile Information</strong>
        <p>Your profile information is managed through your account.</p>
      </div>

      <div>
        <strong>Saved Collections</strong>
        <p>Your papers and models are stored in their respective lists.</p>
      </div>

      <div>
        <strong>Account Security</strong>
        <p>Account authentication is managed by the backend.</p>
      </div>

    </div>
  `);
}

// ==========================================
// List Helpers
// ==========================================

function getListItemName(item) {
  const source = item.paper || item.model || item;

  return (
    source.title ||
    source.name ||
    source.model_name ||
    item.name ||
    item.title ||
    "Untitled item"
  );
}

function getListItemDescription(item) {
  const source = item.paper || item.model || item;

  return source.description ||
    item.description ||
    "No description available.";
}

function getListItemUrl(item) {
  const source = item.paper || item.model || item;

  const candidate =
    source.url ||
    source.link ||
    source.model_url ||
    item.url ||
    item.link ||
    "";

  if (!candidate) return "";

  try {
    const parsed = new URL(candidate, window.location.origin);

    return ["http:", "https:"].includes(parsed.protocol)
      ? parsed.href
      : "";

  } catch {
    return "";
  }
}

function normalizeListResponse(payload) {
  const data = payload?.data ?? payload?.lists ?? payload;

  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.lists)) return data.lists;

  return [];
}

// ==========================================
// Lists Loading & Rendering
// ==========================================

function renderListsLoading() {
  const container = document.getElementById("user-lists");

  if (container) {
    container.innerHTML =
      '<p class="profile-empty">Loading your lists...</p>';
  }
}

function renderListsError(message) {
  const container = document.getElementById("user-lists");

  if (!container) return;

  container.innerHTML = `
    <div class="profile-error">
      <p>${escapeHTML(message)}</p>

      <button
        type="button"
        class="text-link collection-card__view"
        id="retry-load-lists">
        Try again ↻
      </button>
    </div>
  `;

  document
    .getElementById("retry-load-lists")
    ?.addEventListener("click", loadMyLists);
}

function renderMyLists() {
  const container = document.getElementById("user-lists");
  const count = document.getElementById("lists-count");

  if (!container) return;

  if (count) {
    count.textContent =
      `${userLists.length} ${userLists.length === 1 ? "LIST" : "LISTS"}`;
  }

  if (userLists.length === 0) {
    container.innerHTML = `
      <div class="profile-empty">
        <h3>No lists yet</h3>
        <p>Your saved papers and AI models will appear here once you create your first list.</p>
      </div>
    `;

    return;
  }

  container.innerHTML = userLists.map((list, index) => {
    const id = list._id || list.id || "";
    const title = list.title || "Untitled list";
    const description = list.description || "No description added.";
    const category = list.category || "Mixed";

    const visibility = String(
      list.visibility || (list.isPublic ? "public" : "private")
    ).toLowerCase();

    const isPublic = visibility === "public";

    const items = Array.isArray(list.items) ? list.items : [];

    return `
      <article class="collection-card" data-list-id="${escapeHTML(id)}">

        <div class="collection-card__main">

          <div class="collection-card__content">

            <div class="collection-card__meta">

              <span class="collection-card__badge ${
                isPublic
                  ? "collection-card__badge--public"
                  : "collection-card__badge--private"
              }">
                ${isPublic ? "● Public" : "🔒 Private"}
              </span>

              <span class="collection-card__category">
                ${escapeHTML(category)}
              </span>

              <span class="collection-number">
                ${String(index + 1).padStart(2, "0")} / LIST
              </span>

            </div>

            <h3>${escapeHTML(title)}</h3>

            <p class="collection-description">
              ${escapeHTML(description)}
            </p>

          </div>

        </div>

        <div class="collection-card__footer">

          <span class="collection-card__count">
            ${items.length} ${items.length === 1 ? "Item" : "Items"}
          </span>

          <button
            type="button"
            class="text-link collection-card__view"
            data-action="view-list"
            data-list-id="${escapeHTML(id)}">
            View List <span aria-hidden="true">↗</span>
          </button>

        </div>

      </article>
    `;
  }).join("");

  container
    .querySelectorAll('[data-action="view-list"]')
    .forEach((button) => {

      button.addEventListener("click", () => {

        const selectedList = userLists.find(
          (list) =>
            String(list._id || list.id) === button.dataset.listId
        );

        if (selectedList) {
          displayListDetails(selectedList);
        }
      });
    });
}

async function loadMyLists() {
  renderListsLoading();

  try {
    const result = await apiRequest(MY_LISTS_ENDPOINT);

    userLists = normalizeListResponse(result);

    renderMyLists();

  } catch (error) {
    console.error("Failed to load profile lists:", error);

    renderListsError(
      error.message ||
      "Unable to connect to the server. Make sure the backend is running."
    );
  }
}

// ==========================================
// List Details
// ==========================================

function displayListDetails(list) {
  const items = Array.isArray(list.items) ? list.items : [];

  const itemCards = items.map((item) => {

    const name = getListItemName(item);
    const description = getListItemDescription(item);

    const itemType =
      item.itemType ||
      item.type ||
      item.category ||
      "Saved item";

    const url = getListItemUrl(item);

    return `
      <article class="saved-item">

        <span class="saved-item__type">
          ${escapeHTML(itemType)}
        </span>

        <h3>${escapeHTML(name)}</h3>

        <p>${escapeHTML(description)}</p>

        ${
          url
            ? `<a
                href="${escapeHTML(url)}"
                target="_blank"
                rel="noopener noreferrer"
                class="text-link saved-item__link">
                Open item ↗
              </a>`
            : ""
        }

      </article>
    `;
  }).join("");

  const visibility = String(
    list.visibility || (list.isPublic ? "public" : "private")
  ).toLowerCase();

  openModal(`
    <p class="small-label">
      YOUR COLLECTION · ${visibility === "public" ? "PUBLIC" : "PRIVATE"}
    </p>

    <h2 class="profile-modal__title">
      ${escapeHTML(list.title || "Untitled list")}
    </h2>

    <p class="profile-modal__intro">
      ${escapeHTML(list.description || "No description added.")}
    </p>

    <div class="collection-items-heading">

      <h3>Saved Items</h3>

      <span class="item-count">
        ${items.length} ${items.length === 1 ? "Item" : "Items"}
      </span>

    </div>

    <div class="saved-items-list">

      ${
        items.length
          ? itemCards
          : '<p class="profile-empty">This list is empty. Add papers or models to see them here.</p>'
      }

    </div>
  `);
}

// ==========================================
// Mobile Menu
// ==========================================

function setupMobileMenu() {
  const header = document.getElementById("header");

  if (!header) return;

  const menuButton = header.querySelector(".mobile-menu");
  const navLinks = header.querySelector(".nav-links");

  if (!menuButton || !navLinks) return;

  menuButton.addEventListener("click", () => {

    const isOpen = navLinks.classList.toggle("active");

    menuButton.setAttribute("aria-expanded", String(isOpen));
  });

  navLinks.querySelectorAll("a").forEach((link) => {

    link.addEventListener("click", () => {

      navLinks.classList.remove("active");

      menuButton.setAttribute("aria-expanded", "false");
    });
  });

  document.addEventListener("click", (event) => {

    if (!header.contains(event.target)) {

      navLinks.classList.remove("active");

      menuButton.setAttribute("aria-expanded", "false");
    }
  });
}

// ==========================================
// Profile Buttons
// ==========================================

function setupProfileButtons() {
  const settingsButton = document.querySelector(
    ".profile-actions .button-outline"
  );

  const editButton = document.querySelector(
    ".profile-actions .button-dark"
  );

  settingsButton?.addEventListener("click", (event) => {
    event.preventDefault();
    openSettings();
  });

  editButton?.addEventListener("click", (event) => {
    event.preventDefault();
    editProfile();
  });
}

// ==========================================
// Initialize Profile Page
// ==========================================

async function initializeProfilePage() {

  // Check authentication first.
  if (!getAuthToken()) {
    window.location.href = "../login.html";
    return;
  }

  await loadPageComponents();

  createModal();

  // Load the logged-in user's information.
  await loadProfile();

  // Load only the logged-in user's lists.
  await loadMyLists();

  setupProfileButtons();

  setupMobileMenu();

  console.log("Tech Hub Profile Page Initialized Successfully");
}

document.addEventListener(
  "DOMContentLoaded",
  initializeProfilePage
);
