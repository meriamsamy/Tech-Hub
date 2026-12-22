const password_input = document.getElementById("user_pass");
const password_input_confirmation = document.getElementById("user_pass_confirm");
const form = document.getElementById("reset_forum");
const error = document.getElementById("pass_error");

form.addEventListener("submit", async (event) => {
    event.preventDefault();
 
    const pass = password_input.value;
    const pass_confirm = password_input_confirmation.value;
    if(pass !== pass_confirm){
        error.textContent = "Passwords do not match!";
        return;
    }
 
    const token = new URLSearchParams(window.location.search).get("token");
    try {
        const res = await fetch("http://localhost:5000/api/users/resetpass", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ token, password: pass }),
        });
        const data = await res.json();
        if (!res.ok) {
            error.textContent = data.error;
            return;
        }
 
        window.location.href = "login.html";
    } catch (err) {
        error.textContent = "Couldn't reach the server, try again";
    }
});