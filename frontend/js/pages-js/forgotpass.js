const email_input = document.getElementById("user_email");
const form = document.getElementById("pass_forum");
const message = document.getElementById("email_received");
const email_error = document.getElementById("email_doesnt_exist");

form.addEventListener("submit", async (event) => {
    event.preventDefault();
 
    const email = email_input.value.trim();
 
    message.textContent = "";
    email_error.textContent = "";
    try {
        const res = await fetch("http://localhost:5000/api/users/forgotpass", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email }),
        });
        const data = await res.json();
        if (!res.ok) {
            email_error.textContent = data.error;
            return;
        }
 
        message.textContent = "An email has been sent to you to reset your password";
    } catch (err) {
        email_error.textContent = "Couldn't reach the server, try again";
    }
});