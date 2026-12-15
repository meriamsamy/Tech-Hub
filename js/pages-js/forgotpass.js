const email_input = document.getElementById("user_email");
const form = document.getElementById("pass_forum");
const message = document.getElementById("email_received");
const email_error = document.getElementById("email_doesnt_exist");

form.addEventListener("submit", (event) => {
    event.preventDefault();

    const email = email_input.value.trim();

    // still need backend here later for checks to see if acc exists, if yes then send email to the user to reset

    message.textContent = "An email has been sent to you to reset your password";
});