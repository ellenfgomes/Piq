(function () {
  const APP_URL = new URL("./", window.location.href).href;
  const host = document.getElementById("clerkSignIn");
  const error = document.getElementById("loginError");
  const hostedButton = document.getElementById("clerkHostedSignIn");

  function showError(message) {
    if (!error) return;
    error.textContent = message;
    error.hidden = false;
  }

  function showHostedLogin(message) {
    if (host) {
      host.innerHTML =
        `<p style="text-align:center;color:#6c7d87;font-size:13px">${message || "Use o login seguro do Clerk para continuar."}</p>`;
    }
    if (hostedButton) hostedButton.hidden = false;
  }

  if (hostedButton) {
    hostedButton.hidden = false;
    hostedButton.onclick = () => {
      if (window.Clerk?.redirectToSignIn)
        window.Clerk.redirectToSignIn({ redirectUrl: APP_URL });
      else showError("O Clerk não foi carregado. Atualize a página.");
    };
  }

  async function init() {
    if (!window.Clerk) {
      showHostedLogin("Não foi possível carregar o login embutido.");
      showError("O SDK do Clerk não foi carregado.");
      return;
    }

    try {
      await window.Clerk.load();
      window.Clerk.addListener((resources) => {
        if (resources.user) window.location.replace(APP_URL);
      });
      if (window.Clerk.user) {
        window.location.replace(APP_URL);
        return;
      }

      if (typeof window.Clerk.mountSignIn === "function") {
        host.innerHTML = "";
        try {
          window.Clerk.mountSignIn(host, {
            routing: "hash",
            signInFallbackRedirectUrl: APP_URL,
            signInForceRedirectUrl: APP_URL,
            signUpFallbackRedirectUrl: APP_URL,
            signUpForceRedirectUrl: APP_URL,
          });
          if (hostedButton) hostedButton.hidden = true;
        } catch (mountError) {
          console.error("Clerk mountSignIn failed", mountError);
          showHostedLogin(
            "Os componentes visuais do Clerk não estão disponíveis nesta origem.",
          );
        }
      } else {
        showHostedLogin(
          "Os componentes visuais do Clerk não estão disponíveis nesta origem.",
        );
      }
    } catch (e) {
      console.error("Clerk login failed", e);
      showHostedLogin(
        "Não foi possível iniciar o login embutido. Use o login seguro do Clerk.",
      );
      showError(
        "Não foi possível iniciar o login. Confira o domínio autorizado no Clerk e tente novamente.",
      );
    }
  }

  init();
})();
