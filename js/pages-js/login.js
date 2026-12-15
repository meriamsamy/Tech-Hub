const email_input = document.getElementById("user_email");
const pass_input = document.getElementById("user_password");
const form = document.getElementById("login_forum");
const mismatch_error = document.getElementById("mismatch_error"); // if the user enters a wrong pass

form.addEventListener("submit", (event) => {
    event.preventDefault();

    const email = email_input.value.trim();
    const pass = pass_input.value;

    // still need backend here later for checks for password and to see if account exists or not, if it doesnt change the error message
    // if the pass is incorrect change the mismatch error

    sessionStorage.setItem("user_email", email);
    window.location.href = "profile.html";
});

email_input.addEventListener("input", () => mismatch_error.textContent = "")
pass_input.addEventListener("input", () => mismatch_error.textContent = "")