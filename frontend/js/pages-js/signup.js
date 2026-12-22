const email_input = document.getElementById("user_email");
const password_input = document.getElementById("user_password");
const username_input = document.getElementById("username");
const form = document.getElementById("signup_forum");
const email_exists = document.getElementById("email_exists");

form.addEventListener("submit", async (event) => {
    event.preventDefault();

    const email = email_input.value.trim();
    const username = username_input.value.trim();
    const pass = password_input.value;

    email_exists.textContent = "";

    try {
        const res = await fetch((window.TECHHUB_CONFIG ? window.TECHHUB_CONFIG.API_BASE_URL : "http://localhost:5000/api") + "/users", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                username,
                email,
                password: pass
            }),
        });

        const data = await res.json();

        if (!res.ok) {
            email_exists.textContent = data.error || "Signup failed. Please try again.";
            return;
        }

        // Save authentication token
        localStorage.setItem("token", data.token);

        // Save user information
        localStorage.setItem("user_email", data.user.email);
        localStorage.setItem("username", data.user.username);
        if (data.user.id !== undefined && data.user.id !== null) {
            localStorage.setItem("userId", String(data.user.id));
        }

        // Update Navbar immediately (no manual refresh needed on next page)
        if (window.TechHubNavbar && typeof window.TechHubNavbar.authChanged === "function") {
            window.TechHubNavbar.authChanged();
        }

        // Redirect to profile page
        window.location.href = "profile.html";

    } catch (err) {
        console.error("Signup error:", err);
        email_exists.textContent = "Couldn't reach the server, try again.";
    }
});

// Clear error when email changes
email_input.addEventListener("input", () => {
    email_exists.textContent = "";
});