const password_input = document.getElementById("user_pass");
const password_input_confirmation = document.getElementById("user_pass_confirm");
const form = document.getElementById("reset_forum");
const error = document.getElementById("pass_error");

form.addEventListener("submit", (event) => {
    event.preventDefault();

    const pass = password_input.value;
    const pass_confirm = password_input_confirmation.value;
    if(pass !== pass_confirm){
        error.textContent = "Passwords do not match!";
        return;
    }

    // still need backend here later to send the new pass and change the old one

    window.location.href = "login.html";
});

form.addEventListener("input", () => {
    error.textContent = "";
});