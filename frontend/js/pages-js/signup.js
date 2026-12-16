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
        const res = await fetch("/api/users", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ username, email, password: pass }),
        });
        const data = await res.json();
        if (!res.ok) {
            email_exists.textContent = data.error;
            return;
        }
 
        sessionStorage.setItem("user_email", data.email);
        sessionStorage.setItem("username", data.username);
        window.location.href = "profile.html";
    } catch (err) {
        email_exists.textContent = "Couldn't reach the server, try again";
    }
});

email_input.addEventListener("input", () => email_exists.textContent = "");