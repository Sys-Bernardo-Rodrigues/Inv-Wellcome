const form = document.getElementById("login-form");
const errorLabel = document.getElementById("error");

async function redirectIfAuthenticated() {
  try {
    const response = await fetch("/api/auth/me", { credentials: "include" });
    if (!response.ok) return;
    const data = await response.json();
    if (data.authenticated) {
      window.location.href = "/";
    }
  } catch (_error) {
    // Se a API estiver indisponível, mantém na tela de login.
  }
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  errorLabel.textContent = "";

  const payload = {
    username: document.getElementById("username").value.trim(),
    password: document.getElementById("password").value,
  };

  const response = await fetch("/api/auth/login", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    let message = "Falha ao autenticar.";
    try {
      const data = await response.json();
      message = data.error || message;
    } catch (_error) {
      // Mantém mensagem padrão se o retorno não vier em JSON.
    }
    errorLabel.textContent = message;
    return;
  }

  window.location.href = "/";
});

redirectIfAuthenticated();
