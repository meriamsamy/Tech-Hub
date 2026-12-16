const container = document.getElementById("users_container");
const status_text = document.getElementById("users_status");

function createUserBox(user) {
    const box = document.createElement("div");
    box.className = "user_box";

    const name = document.createElement("h3");
    name.className = "user_name";
    name.textContent = user.username;
    box.append(name);

    if (user.bio) {
        const bio = document.createElement("p");
        bio.className = "user_bio";
        bio.textContent = user.bio;
        box.append(bio);
    }

    return box;
}

async function loadUsers() {
    try {
        const API_BASE_URL = window.location.port === "5500"
        ? "http://localhost:5000"
        : window.location.origin;

    const res = await fetch(`${API_BASE_URL}/api/users`);
        if (!res.ok) throw new Error(`Request failed: ${res.status}`);

        const users = await res.json();
        status_text.textContent = users.length ? "" : "No users yet";
        container.replaceChildren(...users.map(createUserBox));
    } catch (err) {
        console.error(err);
        status_text.textContent = "Couldn't load the users, try again later";
    }
}

loadUsers();
