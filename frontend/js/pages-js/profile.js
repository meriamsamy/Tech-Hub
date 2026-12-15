const PROFILE_KEY = "profileData";
const PAPERS_KEY = "myPapers";
const MODELS_KEY = "myModels";

const defaultProfile = {
  name: "User Name",
  role: "AI Engineer",
  location: "Alexandria, Egypt",
  bio: "Short bio and personal information goes here. Tell the community a little about your interests, experience, and what you are working on.",
  skills: [
    "AI",
    "Machine Learning",
    "Python",
    "Web Development",
    "Deep Learning",
  ],
};

function getStorage(key, defaultValue = []) {
  try {
    const data = localStorage.getItem(key);
    return data ? JSON.parse(data) : defaultValue;
  } catch (error) {
    console.error(`Error reading ${key}:`, error);
    return defaultValue;
  }
}

function saveStorage(key, data) {
  try {
    localStorage.setItem(key, JSON.stringify(data));
    return true;
  } catch (error) {
    console.error(`Error saving ${key}:`, error);
    alert("Unable to save your data.");
    return false;
  }
}

function loadProfileData() {
  let profile = getStorage(PROFILE_KEY, null);

  if (!profile || typeof profile !== "object" || Array.isArray(profile)) {
    profile = { ...defaultProfile };
    saveStorage(PROFILE_KEY, profile);
  }

  return {
    ...defaultProfile,
    ...profile,
    skills: Array.isArray(profile.skills)
      ? profile.skills
      : defaultProfile.skills,
  };
}

let currentProfile = loadProfileData();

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

    // Home is inside the same pages folder
    if (href === "index.html") {
      link.setAttribute("href", "index.html");
    }

    // Other pages are inside the root pages folder
    else if (href.startsWith("pages/")) {
      link.setAttribute("href", "../" + href);
    }
  });

  // Fix image paths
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

function displayProfile() {
  const nameElement = document.getElementById("user-name");
  const metaElement = document.querySelector(".user-meta");
  const bioElement = document.querySelector(".bio");
  const skillsContainer = document.querySelector(".skill-list");

  if (nameElement) {
    nameElement.textContent = currentProfile.name;
  }

  if (metaElement) {
    metaElement.textContent = `${currentProfile.role} • ${currentProfile.location}`;
  }

  if (bioElement) {
    bioElement.textContent = currentProfile.bio;
  }

  if (skillsContainer) {
    skillsContainer.innerHTML = "";

    if (currentProfile.skills.length === 0) {
      skillsContainer.textContent = "No skills added yet.";
      return;
    }

    currentProfile.skills.forEach((skill) => {
      const skillTag = document.createElement("span");

      skillTag.className = "skill-tag";
      skillTag.textContent = skill;

      skillsContainer.appendChild(skillTag);
    });
  }
}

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
      })[char],
  );
}

function editProfile() {
  const skillsValue = currentProfile.skills.join(", ");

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
          value="${escapeHTML(currentProfile.name)}"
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
            value="${escapeHTML(currentProfile.role)}"
          >
        </div>

        <div class="profile-form__field">
          <label for="edit-location">Location</label>
          <input
            type="text"
            id="edit-location"
            name="location"
            value="${escapeHTML(currentProfile.location)}"
          >
        </div>

      </div>

      <div class="profile-form__field">
        <label for="edit-bio">About Me</label>
        <textarea
          id="edit-bio"
          name="bio"
          rows="4"
        >${escapeHTML(currentProfile.bio)}</textarea>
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
          class="button button-dark">
          Save Changes
        </button>

      </div>

    </form>
  `);

  document.getElementById("cancel-edit").addEventListener("click", closeModal);

  document
    .getElementById("edit-profile-form")
    .addEventListener("submit", (event) => {
      event.preventDefault();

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
          .filter((skill) => skill !== ""),
      };

      if (!updatedProfile.name) {
        alert("Please enter your name.");
        return;
      }

      if (saveStorage(PROFILE_KEY, updatedProfile)) {
        currentProfile = updatedProfile;
        displayProfile();
        closeModal();
      }
    });
}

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
        <p>Your profile information is saved locally.</p>
      </div>

      <div>
        <strong>Saved Collections</strong>
        <p>Your papers and models are stored in their respective lists.</p>
      </div>

      <div>
        <strong>Account Security</strong>
        <p>Account authentication will be connected to the backend later.</p>
      </div>

    </div>
  `);
}

function getSavedPapers() {
  const papers = getStorage(PAPERS_KEY, []);
  return Array.isArray(papers) ? papers : [];
}

function getSavedModels() {
  const models = getStorage(MODELS_KEY, []);
  return Array.isArray(models) ? models : [];
}

function updateCollectionCounts() {
  const papers = getSavedPapers();
  const models = getSavedModels();

  const modelsCount = document.querySelector(".models-card .item-count");
  const papersCount = document.querySelector(".papers-card .item-count");

  if (modelsCount) {
    modelsCount.textContent = `${models.length} Models`;
  }

  if (papersCount) {
    papersCount.textContent = `${papers.length} Papers`;
  }
}

function displayCollection(type) {
  const isPapers = type === "papers";

  const items = isPapers ? getSavedPapers() : getSavedModels();

  const title = isPapers ? "My Papers" : "My Models";

  const emptyMessage = isPapers
    ? "You haven't added any papers yet."
    : "You haven't added any models yet.";

  let itemsHTML = "";

  items.forEach((item) => {
    const itemTitle = item.title || item.name || item.model_name || "Untitled";

    const description = item.description || "No description available.";

    const category =
      item.category || item.type || (isPapers ? "Research Paper" : "AI Model");

    const url = item.url || item.link || item.model_url || "";

    itemsHTML += `
      <article class="saved-item">

        <span class="saved-item__category">
          ${escapeHTML(category)}
        </span>

        <h3>${escapeHTML(itemTitle)}</h3>

        <p>${escapeHTML(description)}</p>

        ${
          url
            ? `
              <a
                href="${escapeHTML(url)}"
                target="_blank"
                rel="noopener noreferrer"
                class="text-link saved-item__link">
                ${isPapers ? "Read Paper" : "View Model"} ↗
              </a>
            `
            : ""
        }

      </article>
    `;
  });

  openModal(`
    <p class="small-label">YOUR COLLECTION</p>

    <h2 class="profile-modal__title">${title}</h2>

    <p class="profile-modal__intro">
      ${items.length} items in your collection.
    </p>

    <div class="saved-items-list">
      ${
        items.length > 0
          ? itemsHTML
          : `<p class="profile-empty">${emptyMessage}</p>`
      }
    </div>
  `);
}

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

function setupProfileButtons() {
  const settingsButton = document.querySelector(
    ".profile-actions .button-outline",
  );

  const editButton = document.querySelector(".profile-actions .button-dark");

  const modelsButton = document.querySelector(".models-card .text-link");

  const papersButton = document.querySelector(".papers-card .text-link");

  settingsButton?.addEventListener("click", (event) => {
    event.preventDefault();
    openSettings();
  });

  editButton?.addEventListener("click", (event) => {
    event.preventDefault();
    editProfile();
  });

  modelsButton?.addEventListener("click", (event) => {
    event.preventDefault();
    displayCollection("models");
  });

  papersButton?.addEventListener("click", (event) => {
    event.preventDefault();
    displayCollection("papers");
  });
}

function listenToStorageChanges() {
  window.addEventListener("storage", (event) => {
    if (event.key === PAPERS_KEY || event.key === MODELS_KEY) {
      updateCollectionCounts();
    }

    if (event.key === PROFILE_KEY) {
      currentProfile = loadProfileData();
      displayProfile();
    }
  });
}

async function initializeProfilePage() {
  await loadPageComponents();

  currentProfile = loadProfileData();

  displayProfile();

  updateCollectionCounts();

  createModal();

  setupProfileButtons();

  setupMobileMenu();

  listenToStorageChanges();

  console.log("Tech Hub Profile Page Initialized Successfully");
}

document.addEventListener("DOMContentLoaded", initializeProfilePage);
