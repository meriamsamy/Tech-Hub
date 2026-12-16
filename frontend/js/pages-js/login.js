const email_input = document.getElementById("user_email");
const pass_input = document.getElementById("user_password");
const form = document.getElementById("login_forum");
const mismatch_error = document.getElementById("mismatch_error"); // if the user enters a wrong pass

form.addEventListener("submit", async (event)=> {
    event.preventDefault();

    const email = email_input.value.trim();
    const pass = pass_input.value;

     mismatch_error.textContent = "";
    try {
        const res = await fetch("/api/users/login", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email, password: pass }),
        });
        const data = await res.json();
        if (!res.ok) {
            mismatch_error.textContent = data.error;
            return;
        }
 
        sessionStorage.setItem("user_email", data.email);
        sessionStorage.setItem("username", data.username);
        window.location.href = "profile.html";
    } catch (err) {
        mismatch_error.textContent = "Couldn't reach the server, try again";
    }
});

email_input.addEventListener("input", () => mismatch_error.textContent = "")
pass_input.addEventListener("input", () => mismatch_error.textContent = "")