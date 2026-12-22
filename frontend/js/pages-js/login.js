const email_input = document.getElementById("user_email");
const pass_input = document.getElementById("user_password");
const form = document.getElementById("login_forum");
const mismatch_error = document.getElementById("mismatch_error");

form.addEventListener("submit", async (event) => {
    event.preventDefault();

    const email = email_input.value.trim();
    const pass = pass_input.value;

    mismatch_error.textContent = "";

    try {
        const res = await fetch((window.TECHHUB_CONFIG ? window.TECHHUB_CONFIG.API_BASE_URL : "http://localhost:5000/api") + "/users/login", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                email,
                password: pass
            }),
        });

        const data = await res.json();

        if (!res.ok) {
            mismatch_error.textContent = data.error || data.message || "Invalid email or password.";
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
        console.error("Login error:", err);
        mismatch_error.textContent = "Couldn't reach the server, try again.";
    }
});

// Clear error when email changes
email_input.addEventListener("input", () => {
    mismatch_error.textContent = "";
});

// Clear error when password changes
pass_input.addEventListener("input", () => {
    mismatch_error.textContent = "";
});