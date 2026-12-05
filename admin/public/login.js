const form = document.querySelector("#login-form");
const result = document.querySelector("#login-result");

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = form.querySelector("button");
  button.disabled = true;
  result.textContent = "";
  try {
    const password = new FormData(form).get("password");
    const response = await fetch("/api/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    });
    if (response.ok) {
      location.replace("/");
      return;
    }
    result.textContent = (await response.json()).message;
  } catch {
    result.textContent = "Panele bağlanılamadı. Yeniden deneyin.";
  } finally {
    button.disabled = false;
  }
});
