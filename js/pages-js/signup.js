const email_input = document.getElementById("user_email");
const password_input = document.getElementById("user_password");
const username_input = document.getElementById("username");
const form = document.getElementById("signup_forum");
const email_exists = document.getElementById("email_exists");

form.addEventListener("submit", (event) => {
    event.preventDefault();

    const email = email_input.value.trim();
    const username = username_input.value.trim();
    const pass = password_input.value;

    // still need backend here later for checks to see if acc exists, if no then make the account and redirect to profile
    // if the email exists adjust the error msg

    sessionStorage.setItem("user_email", email);
    sessionStorage.setItem("username", username);
    window.location.href = "profile.html";
});

email_input.addEventListener("input", () => email_exists.textContent = "");