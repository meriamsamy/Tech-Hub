const API_BASE_URL = window.TECHHUB_CONFIG ? window.TECHHUB_CONFIG.API_BASE_URL : "http://localhost:5000/api";

const PROFILE_ENDPOINT = `${API_BASE_URL}/profile`;
const MY_LISTS_ENDPOINT = `${API_BASE_URL}/profile/lists`;
const SAVED_ITEMS_ENDPOINT = `${API_BASE_URL}/profile/saved-items`;
const PUBLIC_USER_ENDPOINT = `${API_BASE_URL}/users`;

const DEFAULT_AVATAR = new URL(
  "../assets/img/coolglassesedited.jpeg",
  document.baseURI
).href;

let isOwnProfile = false;
let savedItems = [];
let savedItemsFilter = "All";
let currentProfile = null;
let userLists = [];
let isFollowingProfile = false;

// ==========================================
// Authentication
// ==========================================

async function checkProfileOwnership() {
  if (!getAuthToken() || !currentProfile) return false;

  try {
    const response = await fetch(PROFILE_ENDPOINT, {
      headers: getAuthHeaders(),
    });

    if (!response.ok) return false;

    const payload = await parseResponse(response);
    const myProfile = payload.data || payload.user || payload;

    const myId = myProfile.id || myProfile._id;
    const displayedId = currentProfile.id || currentProfile._id;

    if (!myId || !displayedId) return false;

    return String(myId) === String(displayedId);

  } catch (error) {
    console.error("Profile ownership check failed:", error);
    return false;
  }
}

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

function clearAuthTokens() {
  localStorage.removeItem("token");
  localStorage.removeItem("authToken");
  localStorage.removeItem("accessToken");
}

async function parseResponse(response) {
  if (response.status === 204) return {};

  try {
    return await response.json();
  } catch {
    throw new Error("Invalid server response.");
  }
}

function getErrorMessage(payload, fallback) {
  return (
    payload?.message ||
    payload?.error?.message ||
    payload?.error ||
    fallback
  );
}

function handleUnauthorized() {
  clearAuthTokens();

  currentProfile = null;
  userLists = [];
  savedItems = [];

  closeModal();
  renderAuthRequired();
}

// ==========================================
// Avatar Helpers
// ==========================================

function getAvatarURL(avatar) {
  if (!avatar || typeof avatar !== "string" || !avatar.trim()) {
    return DEFAULT_AVATAR;
  }

  const avatarPath = avatar.trim();

  // Absolute URLs or image data
  if (/^(https?:|data:|blob:)/i.test(avatarPath)) {
    return avatarPath;
  }

  // Server-root paths, such as /assets/... or /uploads/...
  if (avatarPath.startsWith("/")) {
    return new URL(avatarPath, window.location.origin).href;
  }

  // Relative paths
  return new URL(
    avatarPath.replace(/^(\.\.\/|\.\/)+/, ""),
    window.location.origin + "/"
  ).href;
}

function setProfileAvatar(avatar) {
  const avatarElement = document.getElementById("profile-picture");

  if (!avatarElement) return;

  avatarElement.onerror = function () {
    this.onerror = null;
    this.src = DEFAULT_AVATAR;
  };

  avatarElement.src = getAvatarURL(avatar);
}


// ==========================================
// Profile Picture Upload Visibility
// ==========================================

function toggleProfilePictureUpload() {
  const uploadButton = document.querySelector(".avatar-upload");

  const profilePictureInput = document.getElementById(
    "profile-picture-input"
  );

  if (uploadButton) {
    uploadButton.style.display = isOwnProfile ? "" : "none";

    uploadButton.setAttribute(
      "aria-hidden",
      String(!isOwnProfile)
    );

    uploadButton.style.pointerEvents = isOwnProfile ? "" : "none";
  }

  if (profilePictureInput) {
    profilePictureInput.disabled = !isOwnProfile;
  }
}
// ==========================================
// Public and Private Profile API
// ==========================================

async function loadPublicProfileData(userId) {
  const response = await fetch(
    `${PUBLIC_USER_ENDPOINT}/${encodeURIComponent(userId)}`,
    {
      headers: {
        Accept: "application/json",
      },
    }
  );

  const payload = await parseResponse(response);

  if (!response.ok || payload.success === false) {
    throw new Error(
      getErrorMessage(payload, "Failed to load user profile.")
    );
  }

  currentProfile = payload.data || payload.user || payload;

  return currentProfile;
}

async function loadProfileData() {
  if (!getAuthToken()) {
    const error = new Error("AUTH_REQUIRED");
    error.authRequired = true;
    throw error;
  }

  const response = await fetch(PROFILE_ENDPOINT, {
    method: "GET",
    headers: getAuthHeaders(),
  });

  const payload = await parseResponse(response);

  if (response.status === 401) {
    const error = new Error("AUTH_REQUIRED");
    error.authRequired = true;
    throw error;
  }

  if (!response.ok || payload.success === false) {
    throw new Error(
      getErrorMessage(payload, "Failed to load profile.")
    );
  }

  currentProfile = payload.data || payload.user || payload;

  return currentProfile;
}

// ==========================================
// Load Navbar and Footer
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

// ==========================================
// Load Footer Component
// Navbar is handled by navbar.js
// ==========================================

async function loadPageComponents() {
    const footerContainer = document.getElementById("footer-container");

    if (footerContainer) {
        await loadComponent(
            footerContainer,
            "../components/footer.html",
            "Footer"
        );
    }

    const savedTheme = localStorage.getItem("theme") || "dark";

    if (typeof applyTheme === "function") {
        applyTheme(savedTheme);
    }

    if (typeof updateThemeIcons === "function") {
        updateThemeIcons(savedTheme);
    }
}

// ==========================================
// Follow System (modal, reuses Model Details modal pattern)
// ==========================================

let followModalType = 'followers'; // 'followers' | 'following'
let followModalPage = 1;
let followModalHasMore = false;
let followModalLoading = false;
let followModalTotal = 0;

function updateFollowStatsUI() {
  const followersEl = document.getElementById('followers-count');
  const followingEl = document.getElementById('following-count');
  if (followersEl) followersEl.textContent = String(currentProfile?.followersCount ?? 0);
  if (followingEl) followingEl.textContent = String(currentProfile?.followingCount ?? 0);
}

function updateFollowButtonUI() {
  const btn = document.getElementById('follow-profile-btn');
  if (!btn) return;
  const shouldShow = !isOwnProfile && Boolean(currentProfile?.id || currentProfile?._id);
  btn.style.display = shouldShow ? '' : 'none';
  btn.textContent = isFollowingProfile ? 'Following' : 'Follow';
  btn.classList.toggle('is-following', isFollowingProfile);
  btn.setAttribute('aria-pressed', String(isFollowingProfile));
  btn.title = (!getAuthToken() && shouldShow) ? 'Log in to follow users' : '';
}

async function loadFollowStatusForProfile() {
  isFollowingProfile = false;
  if (!currentProfile) return;
  const userId = currentProfile.id || currentProfile._id;
  if (!userId) return;

  if (getAuthToken()) {
    try {
      const res = await fetch(`${API_BASE_URL}/users/${encodeURIComponent(userId)}/follow-status`, { headers: getAuthHeaders() });
      const payload = await parseResponse(res);
      if (res.ok && payload.success !== false) {
        const data = payload.data || {};
        isFollowingProfile = Boolean(data.isFollowing);
        if (typeof data.followersCount === 'number') currentProfile.followersCount = data.followersCount;
        if (typeof data.followingCount === 'number') currentProfile.followingCount = data.followingCount;
      }
    } catch (err) {
      console.warn('Follow status load failed:', err);
    }
  }

  updateFollowStatsUI();
  updateFollowButtonUI();
}

async function toggleProfileFollow() {
  if (!currentProfile) return;
  const userId = currentProfile.id || currentProfile._id;
  if (!userId) return;
  if (!getAuthToken()) { window.location.href = 'login.html'; return; }
  if (isOwnProfile) return;

  const btn = document.getElementById('follow-profile-btn');
  if (btn) btn.disabled = true;
  const wasFollowing = isFollowingProfile;
  try {
    const res = await fetch(`${API_BASE_URL}/users/${encodeURIComponent(userId)}/follow`, {
      method: wasFollowing ? 'DELETE' : 'POST',
      headers: getAuthHeaders(),
    });
    const payload = await parseResponse(res);
    if (res.status === 401) { handleUnauthorized(); return; }
    if (!res.ok || payload.success === false) throw new Error(getErrorMessage(payload, 'Failed to update follow'));
    const data = payload.data || {};
    isFollowingProfile = Boolean(data.isFollowing);
    if (typeof data.followersCount === 'number') currentProfile.followersCount = data.followersCount;
    updateFollowStatsUI();
    updateFollowButtonUI();
  } catch (err) {
    console.error('Toggle follow error:', err);
    alert(err.message || 'Could not update follow. Please try again.');
  } finally {
    if (btn) btn.disabled = false;
  }
}

function getDisplayedProfileUserId() {
  return currentProfile?.id || currentProfile?._id || null;
}

/* ---- Follow modal (same open/close pattern as Models modal) ---- */
function getFollowModalEls() {
  return {
    modal: document.getElementById('follow-modal'),
    overlay: document.getElementById('follow-modal-overlay'),
    closeBtn: document.getElementById('follow-modal-close'),
    title: document.getElementById('follow-modal-title'),
    subtitle: document.getElementById('follow-modal-subtitle'),
    status: document.getElementById('follow-modal-status'),
    list: document.getElementById('follow-modal-list'),
    loadMore: document.getElementById('follow-modal-load-more'),
  };
}

function openFollowModal(type) {
  const { modal, title, subtitle, status, list, loadMore } = getFollowModalEls();
  if (!modal) return;
  const userId = getDisplayedProfileUserId();
  if (!userId) return;

  followModalType = type;
  followModalPage = 1;
  followModalHasMore = false;
  followModalTotal = 0;

  const name = currentProfile?.username || 'this user';
  const isFollowers = type === 'followers';
  if (title) title.textContent = isFollowers ? 'Followers' : 'Following';
  if (subtitle) subtitle.textContent = isFollowers ? `People who follow ${name}.` : `People ${name} follows.`;
  if (status) status.textContent = 'Loading...';
  if (list) list.innerHTML = '';
  if (loadMore) { loadMore.style.display = 'none'; loadMore.disabled = false; loadMore.textContent = 'Load more'; }

  modal.classList.add('active');
  modal.setAttribute('aria-hidden', 'false');
  document.body.classList.add('modal-open');

  loadFollowModalPage(1, false);
}

function closeFollowModal() {
  const { modal } = getFollowModalEls();
  if (!modal) return;
  modal.classList.remove('active');
  modal.setAttribute('aria-hidden', 'true');
  if (!document.querySelector('.model-modal.active')) {
    document.body.classList.remove('modal-open');
  }
}

function setFollowModalStatus(message) {
  const { status } = getFollowModalEls();
  if (status) status.textContent = message;
}

async function toggleFollowFromModal(user, button) {
  if (!getAuthToken()) { window.location.href = 'login.html'; return; }
  const userId = user.id || user._id;
  if (!userId) return;
  button.disabled = true;
  const wasFollowing = Boolean(user.isFollowing);
  try {
    const res = await fetch(`${API_BASE_URL}/users/${encodeURIComponent(userId)}/follow`, {
      method: wasFollowing ? 'DELETE' : 'POST',
      headers: getAuthHeaders(),
    });
    const payload = await parseResponse(res);
    if (res.status === 401) { handleUnauthorized(); return; }
    if (!res.ok || payload.success === false) throw new Error(getErrorMessage(payload, 'Could not update follow.'));
    user.isFollowing = Boolean(payload.data?.isFollowing);
    button.textContent = user.isFollowing ? 'Following' : 'Follow';
    button.classList.toggle('is-following', user.isFollowing);
    button.setAttribute('aria-pressed', String(user.isFollowing));

    const displayedId = getDisplayedProfileUserId();
    const meId = getCurrentUserIdFromToken();
    if (isOwnProfile && displayedId && meId && String(displayedId) === String(meId) && followModalType === 'following') {
      const delta = user.isFollowing ? 1 : -1;
      if (typeof currentProfile.followingCount === 'number') {
        currentProfile.followingCount = Math.max(0, currentProfile.followingCount + delta);
        updateFollowStatsUI();
      }
    }
  } catch (err) {
    console.error('Follow toggle (modal) error:', err);
    alert(err.message || 'Could not update follow. Please try again.');
    button.textContent = wasFollowing ? 'Following' : 'Follow';
  } finally {
    button.disabled = false;
  }
}

function getCurrentUserIdFromToken() {
  const token = getAuthToken();
  if (!token) return null;
  try {
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    return payload.userId ? String(payload.userId) : null;
  } catch (_) { return null; }
}

function createFollowModalUserRow(user) {
  const row = document.createElement('div');
  row.className = 'follow-user-row';

  const link = document.createElement('a');
  link.className = 'follow-user-row__link';
  link.href = `profile.html?id=${encodeURIComponent(user.id || user._id)}`;

  const avatar = document.createElement('img');
  avatar.className = 'follow-user-row__avatar';
  avatar.src = getAvatarURL(user.avatar);
  avatar.alt = `${user.username || 'User'}'s avatar`;
  avatar.onerror = function () { this.onerror = null; this.src = DEFAULT_AVATAR; };

  const meta = document.createElement('div');
  meta.className = 'follow-user-row__meta';

  const name = document.createElement('p');
  name.className = 'follow-user-row__name';
  name.textContent = user.username || 'User';

  const username = document.createElement('p');
  username.className = 'follow-user-row__username';
  username.textContent = '@' + (user.username || 'user').toLowerCase().replace(/\s+/g, '');

  meta.append(name, username);

  if (user.bio) {
    const bio = document.createElement('p');
    bio.className = 'follow-user-row__bio';
    bio.textContent = user.bio;
    meta.appendChild(bio);
  }

  link.append(avatar, meta);
  row.appendChild(link);

  const action = document.createElement('div');
  action.className = 'follow-user-row__action';
  const currentUserId = getCurrentUserIdFromToken();
  const userId = String(user.id || user._id || '');
  const isSelf = Boolean(user.isSelf) || (currentUserId && currentUserId === userId);

  if (isSelf) {
    const tag = document.createElement('span');
    tag.className = 'follow-you-tag';
    tag.textContent = 'You';
    action.appendChild(tag);
  } else {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'follow-btn' + (user.isFollowing ? ' is-following' : '');
    btn.textContent = user.isFollowing ? 'Following' : 'Follow';
    btn.setAttribute('aria-pressed', String(Boolean(user.isFollowing)));
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      toggleFollowFromModal(user, btn);
    });
    action.appendChild(btn);
  }

  row.appendChild(action);
  return row;
}

async function loadFollowModalPage(pageNum, append) {
  const userId = getDisplayedProfileUserId();
  const { list, loadMore } = getFollowModalEls();
  if (!userId || followModalLoading) return;
  followModalLoading = true;
  if (loadMore) { loadMore.disabled = true; loadMore.textContent = 'Loading...'; }
  if (!append) {
    setFollowModalStatus('Loading...');
    if (list) list.innerHTML = '';
  }

  try {
    const endpoint = followModalType === 'followers' ? 'followers' : 'following';
    const res = await fetch(`${API_BASE_URL}/users/${encodeURIComponent(userId)}/${endpoint}?page=${pageNum}&limit=20`, {
      headers: getAuthHeaders(),
    });
    const payload = await parseResponse(res);
    if (!res.ok || payload.success === false) throw new Error(getErrorMessage(payload, 'Failed to load list.'));

    const users = Array.isArray(payload.data) ? payload.data : [];
    followModalTotal = typeof payload.count === 'number' ? payload.count : users.length;
    followModalHasMore = Boolean(payload.hasMore);
    followModalPage = pageNum;

    if (!append && users.length === 0) {
      setFollowModalStatus(followModalType === 'followers' ? 'No followers yet.' : 'Not following anyone yet.');
      if (loadMore) loadMore.style.display = 'none';
      return;
    }

    const label = followModalType === 'followers' ? 'Followers' : 'Following';
    setFollowModalStatus(`${label} (${followModalTotal})`);
    users.forEach(u => list.appendChild(createFollowModalUserRow(u)));
    if (loadMore) {
      loadMore.style.display = followModalHasMore ? 'inline-flex' : 'none';
      loadMore.disabled = false;
      loadMore.textContent = 'Load more';
    }
  } catch (err) {
    console.error('Follow modal load error:', err);
    if (!append) {
      setFollowModalStatus(err.message || 'Could not load this list. Please try again.');
      if (list) list.innerHTML = '';
    } else {
      alert(err.message || 'Could not load more users.');
    }
    if (loadMore) { loadMore.style.display = 'none'; loadMore.disabled = false; loadMore.textContent = 'Load more'; }
  } finally {
    followModalLoading = false;
    if (loadMore && followModalHasMore) { loadMore.disabled = false; loadMore.textContent = 'Load more'; }
  }
}

function setupFollowUI() {
  const followProfileBtn = document.getElementById('follow-profile-btn');
  if (followProfileBtn) followProfileBtn.addEventListener('click', toggleProfileFollow);

  const followersBtn = document.getElementById('followers-btn');
  const followingBtn = document.getElementById('following-btn');
  if (followersBtn) followersBtn.addEventListener('click', () => openFollowModal('followers'));
  if (followingBtn) followingBtn.addEventListener('click', () => openFollowModal('following'));

  const { overlay, closeBtn, loadMore } = getFollowModalEls();
  if (closeBtn) closeBtn.addEventListener('click', closeFollowModal);
  if (overlay) overlay.addEventListener('click', closeFollowModal);
  if (loadMore) loadMore.addEventListener('click', () => loadFollowModalPage(followModalPage + 1, true));

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      const { modal } = getFollowModalEls();
      if (modal && modal.classList.contains('active')) closeFollowModal();
    }
  });
}


// ==========================================
// Display Profile
// ==========================================

function displayProfile() {
  if (!currentProfile) return;

  const nameElement = document.getElementById("user-name");
  const metaElement = document.querySelector(".user-meta");
  const bioElement = document.querySelector(".bio");

  if (nameElement) {
    nameElement.textContent = currentProfile.username || "User";
  }

  if (metaElement) {
    metaElement.textContent =
      currentProfile.role || "Tech Hub Member";
  }

  if (bioElement) {
    bioElement.textContent =
      currentProfile.bio || "No bio added yet.";
  }

  // Always display an image, even if the backend has no avatar.
  setProfileAvatar(currentProfile.avatar);

  // Own profile: show settings/edit, hide follow. Other profile: show follow only.
  const settingsBtn = document.getElementById("settings-button");
  const editBtn = document.getElementById("edit-profile-button");
  const followBtn = document.getElementById("follow-profile-btn");
  const actions = document.querySelector(".profile-actions");

  if (settingsBtn) settingsBtn.style.display = isOwnProfile ? "" : "none";
  if (editBtn) editBtn.style.display = isOwnProfile ? "" : "none";
  if (followBtn) followBtn.style.display = isOwnProfile ? "none" : "";

  if (actions) {
    // Show actions bar if owner (settings/edit) or viewer (follow button).
    actions.style.display = "";
  }

  toggleProfilePictureUpload();
  updateFollowStatsUI();
  updateFollowButtonUI();
}

// ==========================================
// Profile Picture Upload
// ==========================================

function ensureAvatarStatusElement() {
  let status = document.getElementById("profile-avatar-status");
  if (status) return status;

  const avatarContainer = document.querySelector(".avatar-container");
  if (!avatarContainer) return null;

  status = document.createElement("p");
  status.id = "profile-avatar-status";
  status.className = "small-label";
  status.setAttribute("aria-live", "polite");
  status.style.marginTop = "8px";
  status.style.minHeight = "1em";
  status.style.textAlign = "center";
  status.style.display = "none";
  avatarContainer.insertAdjacentElement("afterend", status);
  return status;
}

function showAvatarStatus(message, type) {
  const status = ensureAvatarStatusElement();
  if (!status) return;
  status.textContent = message || "";
  status.style.display = message ? "block" : "none";
  status.style.color = type === "error" ? "#c0392b" : (type === "success" ? "#2e7d6b" : "");
}

async function uploadProfilePicture(file) {
  const token = getAuthToken();
  if (!token) {
    throw new Error("You must be logged in to upload a profile picture.");
  }

  const formData = new FormData();
  formData.append("avatar", file);

  const response = await fetch(`${API_BASE_URL}/profile/avatar`, {
    method: "PUT",
    headers: {
      "Authorization": `Bearer ${token}`,
    },
    body: formData,
  });

  const result = await response.json().catch(() => ({}));
  if (!response.ok || !result.success) {
    throw new Error(result.message || "Failed to upload profile picture.");
  }

  return result.data;
}

function setupProfilePictureUpload() {
  const profilePictureInput = document.getElementById(
    "profile-picture-input"
  );

  const profilePicture = document.getElementById("profile-picture");

  if (!profilePictureInput || !profilePicture) return;

  // Only the profile owner can upload a picture.
  toggleProfilePictureUpload();

  if (!isOwnProfile) {
    profilePictureInput.value = "";
    return;
  }

  // Prevent duplicate event listeners.
  if (profilePictureInput.dataset.initialized === "true") return;

  profilePictureInput.dataset.initialized = "true";

  profilePictureInput.addEventListener("change", async function () {

    // Security check: prevent uploading to another user's profile.
    if (!isOwnProfile) {
      this.value = "";
      toggleProfilePictureUpload();
      return;
    }

    const file = this.files[0];

    if (!file) return;

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
    ];

    if (!allowedTypes.includes(file.type)) {
      showAvatarStatus("Please select a JPG, PNG, or WEBP image.", "error");
      this.value = "";
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      showAvatarStatus("Image size must be 5MB or less.", "error");
      this.value = "";
      return;
    }

    const previousSrc = profilePicture.src;
    const previousAvatar = currentProfile ? currentProfile.avatar : "";
    const previousAvatarPublicId = currentProfile ? currentProfile.avatarPublicId : "";

    showAvatarStatus("Uploading profile picture...", "loading");
    profilePictureInput.disabled = true;

    // Optional immediate local preview while uploading.
    const localPreviewUrl = URL.createObjectURL(file);
    profilePicture.onerror = null;
    profilePicture.src = localPreviewUrl;

    try {
      const updatedUser = await uploadProfilePicture(file);

      if (currentProfile) {
        currentProfile.avatar = updatedUser.avatar;
        if (updatedUser.avatarPublicId !== undefined) {
          currentProfile.avatarPublicId = updatedUser.avatarPublicId;
        }
      }

      setProfileAvatar(updatedUser.avatar);
      showAvatarStatus("Profile picture updated.", "success");
    } catch (error) {
      console.error("Profile picture upload failed:", error);
      if (currentProfile) {
        currentProfile.avatar = previousAvatar;
        currentProfile.avatarPublicId = previousAvatarPublicId;
      }
      profilePicture.onerror = null;
      profilePicture.src = previousSrc;
      showAvatarStatus(error.message || "Failed to upload profile picture.", "error");
    } finally {
      URL.revokeObjectURL(localPreviewUrl);
      profilePictureInput.disabled = false;
      profilePictureInput.value = "";
      toggleProfilePictureUpload();
    }
  });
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
        aria-label="Close modal"
      >
        &times;
      </button>

      <div id="profile-modal-content"></div>
    </div>
  `;

  document.body.appendChild(modal);

  modal.querySelector(".profile-modal__close")
    .addEventListener("click", closeModal);

  modal.querySelector(".profile-modal__overlay")
    .addEventListener("click", closeModal);
}

function openModal(content) {
  createModal();

  const modal = document.getElementById("profile-modal");

  document.getElementById("profile-modal-content").innerHTML =
    content;

  modal.classList.add("active");

  document.body.classList.add("profile-modal-open");
}

function closeModal() {
  document.getElementById("profile-modal")
    ?.classList.remove("active");

  document.body.classList.remove("profile-modal-open");
}

// ==========================================
// Escape HTML
// ==========================================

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
    alert("Please log in to edit your profile.");
    return;
  }

  openModal(`
    <p class="small-label">PERSONAL INFORMATION</p>

    <h2 class="profile-modal__title">Edit Profile</h2>

    <p class="profile-modal__intro">
      Update your personal information.
    </p>

    <form id="edit-profile-form" class="profile-form">

      <div class="profile-form__field">
        <label for="edit-name">Username</label>

        <input
          type="text"
          id="edit-name"
          name="username"
          value="${escapeHTML(currentProfile.username)}"
          required
        >
      </div>

      <div class="profile-form__field">
        <label for="edit-bio">About Me</label>

        <textarea
          id="edit-bio"
          name="bio"
          rows="4"
        >${escapeHTML(currentProfile.bio || "")}</textarea>
      </div>

      <div class="profile-form__actions">

        <button
          type="button"
          class="button button-outline"
          id="cancel-edit"
        >
          Cancel
        </button>

        <button
          type="submit"
          class="button button-dark"
        >
          Save Changes
        </button>

      </div>

    </form>
  `);

  document.getElementById("cancel-edit")
    .addEventListener("click", closeModal);

  document.getElementById("edit-profile-form")
    .addEventListener("submit", async (event) => {
      event.preventDefault();

      const formData = new FormData(event.currentTarget);

      const updatedProfile = {
        username: formData.get("username").trim(),
        bio: formData.get("bio").trim(),
      };

      if (!updatedProfile.username) {
        alert("Please enter your username.");
        return;
      }

      const submitButton = event.currentTarget.querySelector(
        'button[type="submit"]'
      );

      submitButton.disabled = true;
      submitButton.textContent = "Saving...";

      try {
        const response = await fetch(PROFILE_ENDPOINT, {
          method: "PUT",
          headers: getAuthHeaders(),
          body: JSON.stringify(updatedProfile),
        });

        const payload = await parseResponse(response);

        if (response.status === 401) {
          handleUnauthorized();
          return;
        }

        if (!response.ok || payload.success === false) {
          throw new Error(
            getErrorMessage(payload, "Failed to update profile.")
          );
        }

        currentProfile = payload.data || payload.user || payload;

        displayProfile();

        closeModal();

        alert("Profile updated successfully.");

      } catch (error) {
        console.error("Profile update error:", error);

        alert(error.message || "Unable to update profile.");

        submitButton.disabled = false;
        submitButton.textContent = "Save Changes";
      }
    });
}

// ==========================================
// Settings
// ==========================================

function openSettings() {
  if (!currentProfile) {
    alert("Please sign up or log in to access your account settings.");
    return;
  }

  openModal(`
    <p class="small-label">ACCOUNT PREFERENCES</p>

    <h2 class="profile-modal__title">Settings</h2>

    <div class="settings-info">
      <p>
        Account settings are coming soon!
      </p>
      <p>
        We're working on giving you more control over your profile
        and account preferences.
      </p>
    </div>
  `);
}

// ==========================================
// List Item Helpers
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

  return (
    source.description ||
    item.description ||
    "No description available."
  );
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
// List API Helper
// ==========================================

async function sendListRequest(url, method, body = null) {
  const options = {
    method,
    headers: getAuthHeaders(),
  };

  if (body !== null) {
    options.body = JSON.stringify(body);
  }

  const response = await fetch(url, options);

  const payload = await parseResponse(response);

  if (response.status === 401) {
    handleUnauthorized();

    throw new Error(
      "Your session has expired. Please log in again."
    );
  }

  if (!response.ok || payload.success === false) {
    throw new Error(
      getErrorMessage(payload, "Something went wrong.")
    );
  }

  return payload;
}

// ==========================================
// Saved Items Helpers
// ==========================================

function normalizeSavedItemsResponse(payload) {
  const data = payload?.data ?? payload?.savedItems ?? payload;

  if (Array.isArray(data)) return data;

  if (Array.isArray(data?.savedItems)) return data.savedItems;

  if (Array.isArray(data?.items)) return data.items;

  return [];
}

const SAVED_ITEM_FILTERS = [
  { key: "All", label: "All", singular: "saved item", plural: "saved items" },
  { key: "Model", label: "AI Models", singular: "AI model", plural: "AI models" },
  { key: "Paper", label: "Research Papers", singular: "research paper", plural: "research papers" },
  { key: "List", label: "Community Lists", singular: "community list", plural: "community lists" },
];

function normalizedSavedItemType(item) {
  const type = String(item?.itemType || "").trim().toLowerCase();

  if (type === "list") return "List";
  if (type === "model") return "Model";
  if (type === "paper") return "Paper";

  return "";
}

function isSavedListItem(item) {
  return normalizedSavedItemType(item) === "List";
}

function renderSavedItemsLoading() {
  const container = document.getElementById("saved-items");
  const filters = document.getElementById("saved-items-filters");

  if (filters) filters.innerHTML = "";

  if (container) {
    container.innerHTML =
      '<p class="profile-empty">Loading your saved items...</p>';
  }
}

function renderSavedItemsError(message) {
  const container = document.getElementById("saved-items");
  const filters = document.getElementById("saved-items-filters");

  if (filters) filters.innerHTML = "";

  if (!container) return;

  container.innerHTML = `
    <div class="profile-error">

      <p>${escapeHTML(message)}</p>

      <button
        type="button"
        class="text-link collection-card__view"
        id="retry-saved-items"
      >
        Try again â†»
      </button>

    </div>
  `;

  document.getElementById("retry-saved-items")
    ?.addEventListener("click", loadMySavedItems);
}

// ==========================================
// Load Saved Items from MongoDB
// ==========================================

async function loadMySavedItems() {
  if (!getAuthToken()) {
    savedItems = [];
    renderSavedItems();
    return;
  }

  renderSavedItemsLoading();

  try {
    const response = await fetch(SAVED_ITEMS_ENDPOINT, {
      method: "GET",
      headers: getAuthHeaders(),
    });

    const payload = await parseResponse(response);

    if (response.status === 401) {
      handleUnauthorized();
      return;
    }

    if (!response.ok || payload.success === false) {
      throw new Error(
        getErrorMessage(
          payload,
          `Could not load saved items (HTTP ${response.status}).`
        )
      );
    }

    savedItems = normalizeSavedItemsResponse(payload);

    renderSavedItems();

  } catch (error) {
    console.error("Failed to load saved items:", error);

    renderSavedItemsError(
      error.message ||
      "Unable to load your saved items. Please try again."
    );
  }
}

// ==========================================
// Render Saved Items
// ==========================================

function renderSavedItemsFilters() {
  const filterContainer = document.getElementById("saved-items-filters");

  if (!filterContainer) return;

  if (savedItems.length === 0) {
    filterContainer.innerHTML = "";
    return;
  }

  const counts = {
    All: savedItems.length,
    Model: 0,
    Paper: 0,
    List: 0,
  };

  savedItems.forEach((item) => {
    const type = normalizedSavedItemType(item);

    if (type && Object.prototype.hasOwnProperty.call(counts, type)) {
      counts[type] += 1;
    }
  });

  filterContainer.innerHTML = SAVED_ITEM_FILTERS.map((filter) => {
    const isActive = savedItemsFilter === filter.key;

    return `
      <button
        type="button"
        class="saved-items-filter ${isActive ? "is-active" : ""}"
        role="tab"
        aria-selected="${isActive ? "true" : "false"}"
        data-saved-filter="${filter.key}"
      >
        <span>${escapeHTML(filter.label)}</span>
        <span class="saved-items-filter__count">${counts[filter.key] || 0}</span>
      </button>
    `;
  }).join("");

  filterContainer
    .querySelectorAll("[data-saved-filter]")
    .forEach((button) => {
      button.addEventListener("click", () => {
        savedItemsFilter = button.dataset.savedFilter || "All";
        renderSavedItems();
      });
    });
}

function renderSavedListCard(item, index) {
  const listId = String(item.externalId || "");
  const title = getListItemName(item);
  const description = getListItemDescription(item);
  const category = item.category || "Mixed";
  const source = item.source || "Community";
  const numericCount = Number(item.itemCount);
  const itemCount = Number.isFinite(numericCount) ? numericCount : 0;
  const countLabel = `${itemCount} ${itemCount === 1 ? "item" : "items"}`;
  const unavailable = Boolean(item.unavailable) || !listId;
  const url =
    getListItemUrl(item) ||
    (listId
      ? new URL(
          `list-details.html?id=${encodeURIComponent(listId)}`,
          document.baseURI
        ).href
      : "");

  return `
    <article
      class="collection-card saved-item-card saved-item-card--list"
      data-item-type="List"
      data-list-id="${escapeHTML(listId)}"
    >
      <div class="collection-card__main">
        <div class="collection-card__content">
          <div class="collection-card__meta">
            <span class="collection-card__category">
              Community List
            </span>

            <span class="collection-number">
              ${escapeHTML(category)}
            </span>

            <span class="collection-number">
              ${escapeHTML(source)}
            </span>
          </div>

          <h3>
            ${
              url && !unavailable
                ? `<a
                    class="saved-list-card__title-link"
                    href="${escapeHTML(url)}"
                  >${escapeHTML(title)}</a>`
                : escapeHTML(title)
            }
          </h3>

          <p class="collection-description saved-list-card__description">
            ${escapeHTML(description)}
          </p>

          <p class="saved-list-card__meta">
            ${escapeHTML(countLabel)}
          </p>
        </div>
      </div>

      <div class="collection-card__footer">
        <span class="collection-card__count">
          ${
            unavailable
              ? "List unavailable"
              : `Saved List ${String(index + 1).padStart(2, "0")}`
          }
        </span>

        <div class="collection-card__actions">
          ${
            url && !unavailable
              ? `<a
                  href="${escapeHTML(url)}"
                  class="text-link collection-card__view"
                >View List &#8599;</a>`
              : `<span class="collection-card__view">No link available</span>`
          }

          <button
            type="button"
            class="text-link collection-card__view saved-item-card__remove"
            data-remove-list-favorite="${escapeHTML(listId)}"
          >
            Remove from Favorites
          </button>
        </div>
      </div>
    </article>
  `;
}

async function removeSavedListFromProfile(listId, button) {
  if (!listId) return;

  if (!getAuthToken()) {
    alert("Please log in to manage your favorites.");
    return;
  }

  const originalText = button ? button.textContent : "";

  if (button) {
    button.disabled = true;
    button.textContent = "Removing...";
  }

  try {
    const params = new URLSearchParams({
      itemType: "List",
      externalId: String(listId),
    });

    const response = await fetch(
      `${SAVED_ITEMS_ENDPOINT}?${params.toString()}`,
      {
        method: "DELETE",
        headers: getAuthHeaders(),
      }
    );

    const payload = await parseResponse(response);

    if (response.status === 401) {
      handleUnauthorized();
      return;
    }

    if (!response.ok || payload.success === false) {
      throw new Error(
        getErrorMessage(payload, "Failed to remove list from favorites.")
      );
    }

    savedItems = savedItems.filter(
      (item) =>
        !(
          isSavedListItem(item) &&
          String(item.externalId) === String(listId)
        )
    );

    renderSavedItems();
  } catch (error) {
    console.error("Failed to remove list from favorites:", error);
    alert(
      error.message || "Failed to remove list from favorites. Please try again."
    );

    if (button && button.isConnected) {
      button.disabled = false;
      button.textContent = originalText;
    }
  }
}

async function removeSavedItemFromProfile(item, button) {
  const itemType = String(item?.itemType || "");
  const externalId = String(item?.externalId || "");
  const source = String(item?.source || "");

  if (!itemType || !externalId || !source) return;

  if (!getAuthToken()) {
    alert("Please log in to manage your saved items.");
    return;
  }

  const originalText = button ? button.textContent : "";

  if (button) {
    button.disabled = true;
    button.textContent = "Removing...";
  }

  try {
    const params = new URLSearchParams({
      itemType,
      externalId,
      source,
    });

    const response = await fetch(
      `${SAVED_ITEMS_ENDPOINT}?${params.toString()}`,
      {
        method: "DELETE",
        headers: getAuthHeaders(),
      }
    );

    const payload = await parseResponse(response);

    if (response.status === 401) {
      handleUnauthorized();
      return;
    }

    if (!response.ok || payload.success === false) {
      throw new Error(
        getErrorMessage(payload, "Failed to remove saved item.")
      );
    }

    savedItems = savedItems.filter(
      (saved) =>
        !(
          String(saved.itemType) === itemType &&
          String(saved.externalId) === externalId &&
          String(saved.source) === source
        )
    );

    renderSavedItems();
  } catch (error) {
    console.error("Failed to remove saved item:", error);
    alert(error.message || "Failed to remove saved item. Please try again.");

    // Keep the item visible if removal fails.
    if (button && button.isConnected) {
      button.disabled = false;
      button.textContent = originalText || "Remove from Saved Items";
    }
  }
}

function renderSavedItems() {
  const container = document.getElementById("saved-items");

  const countElement = document.getElementById("saved-items-count");

  if (!container) return;

  renderSavedItemsFilters();

  if (countElement) {
    countElement.textContent =
      `${savedItems.length} ${
        savedItems.length === 1 ? "ITEM" : "ITEMS"
      }`;
  }

  if (savedItems.length === 0) {
    container.innerHTML = `
      <div class="profile-empty">

        <h3>No saved items yet</h3>

        <p>
          AI models, research papers, and community lists you bookmark
          will appear here.
        </p>

      </div>
    `;

    return;
  }

  const activeFilter =
    SAVED_ITEM_FILTERS.find((filter) => filter.key === savedItemsFilter) ||
    SAVED_ITEM_FILTERS[0];

  const filteredItems =
    savedItemsFilter === "All"
      ? savedItems
      : savedItems.filter(
          (item) => normalizedSavedItemType(item) === savedItemsFilter
        );

  if (filteredItems.length === 0) {
    container.innerHTML = `
      <div class="profile-empty">

        <h3>No saved ${escapeHTML(activeFilter.plural)} yet</h3>

        <p>
          Items you save in this category will appear here.
        </p>

      </div>
    `;

    return;
  }

  container.innerHTML = filteredItems.map((item, index) => {
    if (isSavedListItem(item)) {
      return renderSavedListCard(item, index);
    }

    const title = getListItemName(item);

    const type =
      item.itemType ||
      item.type ||
      item.category ||
      "Saved Item";

    const url = getListItemUrl(item);

    const source = item.source || "";

    return `
      <article class="collection-card saved-item-card">

        <div class="collection-card__main">

          <div class="collection-card__content">

            <div class="collection-card__meta">

              <span class="collection-card__category">
                ${escapeHTML(type)}
              </span>

              ${
                source
                  ? `<span class="collection-number">
                      ${escapeHTML(source)}
                    </span>`
                  : ""
              }

            </div>

            <h3>${escapeHTML(title)}</h3>

          </div>

        </div>

        <div class="collection-card__footer">

          <span class="collection-card__count">
            Saved Item ${String(index + 1).padStart(2, "0")}
          </span>

          <div class="collection-card__actions">

            ${
              url
                ? `<a
                    href="${escapeHTML(url)}"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="text-link collection-card__view"
                  >
                    Open Item &#8599;
                  </a>`
                : `<span class="collection-card__view">
                    No link available
                  </span>`
            }

            ${
              (normalizedSavedItemType(item) === "Model" || normalizedSavedItemType(item) === "Paper")
                ? `<button
                    type="button"
                    class="text-link collection-card__view saved-item-card__remove"
                    data-remove-saved-item="true"
                    data-item-type="${escapeHTML(normalizedSavedItemType(item))}"
                    data-external-id="${escapeHTML(String(item.externalId || ""))}"
                    data-source="${escapeHTML(String(item.source || ""))}"
                  >
                    Remove from Saved Items
                  </button>`
                : ""
            }

          </div>

        </div>

      </article>
    `;
  }).join("");

  container
    .querySelectorAll("[data-remove-list-favorite]")
    .forEach((button) => {
      button.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        removeSavedListFromProfile(
          button.dataset.removeListFavorite,
          button
        );
      });
    });

  container
    .querySelectorAll("[data-remove-saved-item]")
    .forEach((button) => {
      button.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        removeSavedItemFromProfile(
          {
            itemType: button.dataset.itemType || "",
            externalId: button.dataset.externalId || "",
            source: button.dataset.source || "",
          },
          button
        );
      });
    });
}

// ==========================================
// Lists Loading and Errors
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
        id="retry-load-lists"
      >
        Try again â†»
      </button>

    </div>
  `;

  document.getElementById("retry-load-lists")
    ?.addEventListener("click", loadMyLists);
}

// ==========================================
// Authentication Required State
// ==========================================

function renderAuthRequired() {
  currentProfile = null;

  userLists = [];
  savedItems = [];
  savedItemsFilter = "All";

  const nameElement = document.getElementById("user-name");

  const metaElement = document.querySelector(".user-meta");

  const bioElement = document.querySelector(".bio");

  const countElement = document.getElementById("lists-count");

  const savedItemsCount = document.getElementById("saved-items-count");

  const actions = document.querySelector(".profile-actions");

  const listsContainer = document.getElementById("user-lists");

  const savedItemsContainer = document.getElementById("saved-items");

  const savedItemsFilters = document.getElementById("saved-items-filters");

  if (savedItemsFilters) {
    savedItemsFilters.innerHTML = "";
  }

  if (nameElement) {
    nameElement.textContent = "Guest";
  }

  if (metaElement) {
    metaElement.textContent = "Not signed in";
  }

  if (bioElement) {
    bioElement.textContent =
      "Please sign up or log in to create your Tech Hub profile and connect with the community.";
  }

  if (countElement) {
    countElement.textContent = "0 LISTS";
  }

  if (savedItemsCount) {
    savedItemsCount.textContent = "0 ITEMS";
  }

  if (actions) {
    actions.style.display = "none";
  }

  const addButton = document.getElementById("add-list-button");

  if (addButton) {
    addButton.style.display = "none";
  }

  if (listsContainer) {
    listsContainer.innerHTML = `
      <div class="profile-empty">

        <h3>No lists available</h3>

        <p>
          You need to log in to create and manage
          your custom collections.
        </p>

      </div>
    `;
  }

  if (savedItemsContainer) {
    savedItemsContainer.innerHTML = `
      <div class="profile-empty">

        <h3>No saved items available</h3>

        <p>
          Please log in to view your saved AI models,
          research papers, and community lists.
        </p>

      </div>
    `;
  }

  // Display default avatar for guests.
  setProfileAvatar(null);
}

// ==========================================
// Add List Button
// ==========================================

function setupAddListButton() {
  const listsContainer = document.getElementById("user-lists");

  if (!listsContainer) return;

  let addButton = document.getElementById("add-list-button");

  if (!addButton) {
    addButton = document.createElement("button");

    addButton.id = "add-list-button";
    addButton.type = "button";
    addButton.className = "button button-dark";
    addButton.textContent = "+ Create New List";

    listsContainer.parentElement.insertBefore(
      addButton,
      listsContainer
    );
  }

  addButton.onclick = openCreateListForm;
}

// ==========================================
// List Form Items
// ==========================================

function addItemFormRow(item = {}) {
  const container = document.getElementById("list-items-fields");

  if (!container) return;

  const row = document.createElement("div");

  row.className = "list-item-form-row";

  row.innerHTML = `
    <div class="profile-form__field">

      <label>Item Name</label>

      <input
        type="text"
        name="item-name"
        placeholder="e.g. Attention Is All You Need"
        value="${escapeHTML(item.name || "")}"
      >

    </div>

    <div class="profile-form__field">

      <label>Item Type</label>

      <input
        type="text"
        name="item-type"
        placeholder="Paper, Model, Book..."
        value="${escapeHTML(item.type || "")}"
      >

    </div>

    <div class="profile-form__field">

      <label>Item Link</label>

      <input
        type="url"
        name="item-link"
        placeholder="https://example.com"
        value="${escapeHTML(item.link || item.url || "")}"
      >

    </div>

    <button
      type="button"
      class="button button-outline remove-list-item"
    >
      Remove Item
    </button>
  `;

  row.querySelector(".remove-list-item")
    .addEventListener("click", () => row.remove());

  container.appendChild(row);
}

function collectListItems() {
  const rows = document.querySelectorAll(
    "#list-items-fields .list-item-form-row"
  );

  const items = [];

  for (const row of rows) {
    const name = row
      .querySelector('[name="item-name"]')
      .value.trim();

    const type = row
      .querySelector('[name="item-type"]')
      .value.trim();

    const link = row
      .querySelector('[name="item-link"]')
      .value.trim();

    if (!name && !type && !link) continue;

    if (!name || !type || !link) {
      throw new Error(
        "Please complete the name, type, and link for every item."
      );
    }

    let parsedURL;

    try {
      parsedURL = new URL(link);

    } catch {
      throw new Error("Please enter a valid item link.");
    }

    if (!["http:", "https:"].includes(parsedURL.protocol)) {
      throw new Error("Item links must use HTTP or HTTPS.");
    }

    items.push({
      name,
      type,
      link,
    });
  }

  return items;
}

// ==========================================
// Create / Edit List Form
// ==========================================

function openListForm(list = null) {
  if (!currentProfile) {
    alert("Please log in to manage your lists.");
    return;
  }

  const isEditing = Boolean(list);

  const existingItems = Array.isArray(list?.items)
    ? list.items
    : [];

  const title = isEditing ? "Edit List" : "Create New List";

  openModal(`
    <p class="small-label">YOUR COLLECTIONS</p>

    <h2 class="profile-modal__title">${title}</h2>

    <p class="profile-modal__intro">
      ${
        isEditing
          ? "Update your collection information."
          : "Create a collection to organize your resources."
      }
    </p>

    <form id="list-form" class="profile-form">

      <div class="profile-form__field">

        <label for="list-title">List Title</label>

        <input
          type="text"
          id="list-title"
          name="title"
          maxlength="100"
          placeholder="e.g. Machine Learning Papers"
          value="${escapeHTML(list?.title || "")}"
          required
        >

      </div>

      <div class="profile-form__field">

        <label for="list-description">Description</label>

        <textarea
          id="list-description"
          name="description"
          rows="3"
          placeholder="Describe your collection..."
          required
        >${escapeHTML(list?.description || "")}</textarea>

      </div>

      <div class="profile-form__field">

        <label for="list-category">Category</label>

        <select id="list-category" name="category" required>

          <option
            value="Models"
            ${list?.category === "Models" ? "selected" : ""}
          >
            Models
          </option>

          <option
            value="Papers"
            ${list?.category === "Papers" ? "selected" : ""}
          >
            Papers
          </option>

          <option
            value="Mixed"
            ${!list?.category || list.category === "Mixed" ? "selected" : ""}
          >
            Mixed
          </option>

        </select>

      </div>

      <div class="profile-form__field">

        <label for="list-visibility">Visibility</label>

        <select id="list-visibility" name="visibility">

          <option
            value="public"
            ${list?.visibility === "public" ? "selected" : ""}
          >
            Public
          </option>

          <option
            value="private"
            ${!list || list.visibility !== "public" ? "selected" : ""}
          >
            Private
          </option>

        </select>

      </div>

      <div class="profile-form__field">

        <label>List Items</label>

        <p class="profile-modal__intro">
          Add papers, models, or other resources.
        </p>

        <div id="list-items-fields"></div>

        <button
          type="button"
          class="button button-outline"
          id="add-list-item"
        >
          + Add Item
        </button>

      </div>

      <div class="profile-form__actions">

        <button
          type="button"
          class="button button-outline"
          id="cancel-list-form"
        >
          Cancel
        </button>

        <button
          type="submit"
          class="button button-dark"
        >
          ${isEditing ? "Save Changes" : "Create List"}
        </button>

      </div>

    </form>
  `);

  existingItems.forEach((item) => {
    addItemFormRow({
      name: item.name || getListItemName(item),
      type: item.type || item.itemType || item.category || "",
      link: item.link || item.url || getListItemUrl(item),
    });
  });

  if (!isEditing || existingItems.length === 0) {
    addItemFormRow();
  }

  document.getElementById("add-list-item")
    .addEventListener("click", () => addItemFormRow());

  document.getElementById("cancel-list-form")
    .addEventListener("click", closeModal);

  document.getElementById("list-form")
    .addEventListener("submit", async (event) => {
      event.preventDefault();

      const form = event.currentTarget;

      const submitButton = form.querySelector(
        'button[type="submit"]'
      );

      try {
        const formData = new FormData(form);

        const listData = {
          title: formData.get("title").trim(),
          description: formData.get("description").trim(),
          category: formData.get("category"),
          visibility: formData.get("visibility"),
          items: collectListItems(),
        };

        if (!listData.title) {
          throw new Error("Please enter a list title.");
        }

        if (!listData.description) {
          throw new Error("Please enter a list description.");
        }

        if (!["Models", "Papers", "Mixed"].includes(listData.category)) {
          throw new Error("Please select a valid category.");
        }

        if (!["public", "private"].includes(listData.visibility)) {
          throw new Error("Please select a valid visibility.");
        }

        submitButton.disabled = true;
        submitButton.textContent = "Saving...";

        const listId = list?._id || list?.id;

        if (isEditing && !listId) {
          throw new Error("Cannot update this list: missing list ID.");
        }

        const endpoint = isEditing
          ? `${MY_LISTS_ENDPOINT}/${encodeURIComponent(listId)}`
          : MY_LISTS_ENDPOINT;

        await sendListRequest(
          endpoint,
          isEditing ? "PUT" : "POST",
          listData
        );

        closeModal();

        await loadMyLists();

        alert(
          isEditing
            ? "List updated successfully."
            : "List created successfully."
        );

      } catch (error) {
        console.error("List save error:", error);

        alert(error.message || "Unable to save list.");

        if (submitButton) {
          submitButton.disabled = false;

          submitButton.textContent = isEditing
            ? "Save Changes"
            : "Create List";
        }
      }
    });
}

function openCreateListForm() {
  openListForm();
}

function openEditListForm(list) {
  openListForm(list);
}

// ==========================================
// Delete List
// ==========================================

async function deleteMyList(listId) {
  if (!listId) {
    alert("Invalid list ID.");
    return;
  }

  if (!confirm(
    "Are you sure you want to delete this list? This action cannot be undone."
  )) {
    return;
  }

  try {
    await sendListRequest(
      `${MY_LISTS_ENDPOINT}/${encodeURIComponent(listId)}`,
      "DELETE"
    );

    await loadMyLists();

    alert("List deleted successfully.");

  } catch (error) {
    console.error("Delete list error:", error);

    alert(error.message || "Unable to delete this list.");
  }
}

// ==========================================
// Render My Lists
// ==========================================

function renderMyLists() {
  const container = document.getElementById("user-lists");

  const count = document.getElementById("lists-count");

  if (!container) return;

  if (count) {
    count.textContent =
      `${userLists.length} ${
        userLists.length === 1 ? "LIST" : "LISTS"
      }`;
  }

  const addButton = document.getElementById("add-list-button");

  if (addButton) {
    addButton.style.display = currentProfile ? "" : "none";
  }

  if (userLists.length === 0) {
    container.innerHTML = `
      <div class="profile-empty">

        <h3>No lists yet</h3>

        <p>
          You haven't created any custom lists yet.
          Create your first list to organize your resources.
        </p>

      </div>
    `;

    return;
  }

  container.innerHTML = userLists.map((list, index) => {
    const id = list._id || list.id || "";

    const title = list.title || "Untitled list";

    const description =
      list.description || "No description added.";

    const category = list.category || "Mixed";

    const visibility = String(
      list.visibility || (list.isPublic ? "public" : "private")
    ).toLowerCase();

    const isPublic = visibility === "public";

    const items = Array.isArray(list.items) ? list.items : [];

    return `
      <article
        class="collection-card"
        data-list-id="${escapeHTML(id)}"
      >

        <div class="collection-card__main">

          <div class="collection-card__content">

            <div class="collection-card__meta">

              <span class="collection-card__badge ${
                isPublic
                  ? "collection-card__badge--public"
                  : "collection-card__badge--private"
              }">

                ${isPublic ? "Public" : "🔒 Private"}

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

          <div class="collection-card__actions">

            <button
              type="button"
              class="text-link collection-card__view"
              data-action="view-list"
              data-list-id="${escapeHTML(id)}"
            >
              View List &#8599;
            </button>

            <button
              type="button"
              class="text-link collection-card__view"
              data-action="edit-list"
              data-list-id="${escapeHTML(id)}"
            >
              Edit
            </button>

            <button
              type="button"
              class="text-link collection-card__view"
              data-action="delete-list"
              data-list-id="${escapeHTML(id)}"
            >
              Delete
            </button>

          </div>

        </div>

      </article>
    `;
  }).join("");

  container.querySelectorAll("[data-action]").forEach((button) => {
    button.addEventListener("click", () => {
      const listId = button.dataset.listId;

      const selectedList = userLists.find(
        (list) => String(list._id || list.id) === listId
      );

      if (!selectedList) return;

      const action = button.dataset.action;

      if (action === "view-list") {
        displayListDetails(selectedList);
      }

      if (action === "edit-list") {
        openEditListForm(selectedList);
      }

      if (action === "delete-list") {
        deleteMyList(listId);
      }
    });
  });
}

// ==========================================
// Load My Lists from MongoDB
// ==========================================

async function loadMyLists() {
  if (!getAuthToken()) {
    isOwnProfile = false;
    toggleProfilePictureUpload();
    renderAuthRequired();
    return;
  }

  renderListsLoading();

  try {
    const response = await fetch(MY_LISTS_ENDPOINT, {
      method: "GET",
      headers: getAuthHeaders(),
    });

    const payload = await parseResponse(response);

    if (response.status === 401) {
      handleUnauthorized();
      return;
    }

    if (!response.ok || payload.success === false) {
      throw new Error(
        getErrorMessage(
          payload,
          `Could not load your lists (HTTP ${response.status}).`
        )
      );
    }

    userLists = normalizeListResponse(payload);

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
// Display List Details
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
                class="text-link saved-item__link"
              >
                Open item &#8599;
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
      YOUR COLLECTION Â·
      ${visibility === "public" ? "PUBLIC" : "PRIVATE"}
    </p>

    <h2 class="profile-modal__title">
      ${escapeHTML(list.title || "Untitled list")}
    </h2>

    <p class="profile-modal__intro">
      ${escapeHTML(list.description || "No description added.")}
    </p>

    <div class="collection-items-heading">

      <h3>List Items</h3>

      <span class="item-count">
        ${items.length} ${items.length === 1 ? "Item" : "Items"}
      </span>

    </div>

    <div class="saved-items-list">

      ${
        items.length
          ? itemCards
          : `<p class="profile-empty">
              This list is empty. Add papers or models to see them here.
            </p>`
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

  if (settingsButton && settingsButton.dataset.initialized !== "true") {
    settingsButton.dataset.initialized = "true";

    settingsButton.addEventListener("click", (event) => {
      event.preventDefault();
      openSettings();
    });
  }

  if (editButton && editButton.dataset.initialized !== "true") {
    editButton.dataset.initialized = "true";

    editButton.addEventListener("click", (event) => {
      event.preventDefault();
      editProfile();
    });
  }
}

// ==========================================
// Initialize Profile Page
// ==========================================

async function initializeProfilePage() {
  
  // Hide camera until profile ownership is verified.
  isOwnProfile = false;
  toggleProfilePictureUpload();

  await loadPageComponents();

  createModal();

  setupMobileMenu();

  const params = new URLSearchParams(window.location.search);

  const isPublicProfile = params.has("id");

  const userId = params.get("id")?.trim();

  // ========================================
  // Public Profile
  // ========================================

  if (isPublicProfile) {
    const savedSection = document.getElementById(
      "saved-items-section"
    );

    const listsSection = document.getElementById(
      "my-lists-section"
    );

    const actions = document.querySelector(".profile-actions");

    if (savedSection) {
      savedSection.style.display = "none";
    }

    if (listsSection) {
      listsSection.style.display = "none";
    }

    if (actions) {
      actions.style.display = "none";
    }

    if (!userId) {
      const nameElement = document.getElementById("user-name");

      const bioElement = document.querySelector(".bio");

      if (nameElement) {
        nameElement.textContent = "User not found";
      }

      if (bioElement) {
        bioElement.textContent =
          "This profile doesn't exist or is unavailable.";
      }

      setProfileAvatar(null);

      return;
    }

    try {
      await loadPublicProfileData(userId);

      // Check if the displayed profile belongs to the logged-in user.
      isOwnProfile = await checkProfileOwnership();

      displayProfile();
      setupFollowUI();
      await loadFollowStatusForProfile();

      if (isOwnProfile) {
        setupProfilePictureUpload();

        setupProfileButtons();

        setupAddListButton();

        if (savedSection) {
          savedSection.style.display = "";
        }

        if (listsSection) {
          listsSection.style.display = "";
        }

        await Promise.all([
          loadMySavedItems(),
          loadMyLists(),
        ]);

      } else {
        if (savedSection) {
          savedSection.style.display = "none";
        }

        if (listsSection) {
          listsSection.style.display = "none";
        }
      }

      document.title =
        `${currentProfile.username || "User"} | Tech Hub`;

    } catch (error) {
      console.error("Public profile error:", error);

      const nameElement = document.getElementById("user-name");

      const bioElement = document.querySelector(".bio");

      if (nameElement) {
        nameElement.textContent = "User not found";
      }

      if (bioElement) {
        bioElement.textContent =
          "This profile doesn't exist or is unavailable.";
      }

      setProfileAvatar(null);
    }

    return;
  }

  // ========================================
  // Private Profile
  // ========================================

  if (!getAuthToken()) {
    renderAuthRequired();
    return;
  }

  try {
    await loadProfileData();

    isOwnProfile = true;

    displayProfile();
    setupFollowUI();

    setupProfilePictureUpload();

    setupProfileButtons();

    setupAddListButton();

    await Promise.all([
      loadMySavedItems(),
      loadMyLists(),
    ]);

  } catch (error) {
    console.error("Profile initialization error:", error);

    if (error.authRequired) {
      clearAuthTokens();

      renderAuthRequired();

      return;
    }

    const nameElement = document.getElementById("user-name");

    if (nameElement) {
      nameElement.textContent = "Unable to load profile";
    }

    renderListsError(
      error.message || "Unable to load your profile."
    );
  }

  console.log("Tech Hub Profile Page Initialized.");
}

// ==========================================
// Run after the script is loaded
// ==========================================

initializeProfilePage();
