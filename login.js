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

  async function init() {
    if (!window.Clerk) {
      showError(
        "Não foi possível carregar a autenticação atualizada. Atualize a página, aguarde o carregamento do script e tente novamente.",
      );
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
        window.Clerk.mountSignIn(host, {
          routing: "hash",
          signInFallbackRedirectUrl: APP_URL,
          signInForceRedirectUrl: APP_URL,
          signUpFallbackRedirectUrl: APP_URL,
          signUpForceRedirectUrl: APP_URL,
        });
      } else {
        host.innerHTML =
          '<p style="text-align:center;color:#6c7d87;font-size:13px">Os componentes visuais do Clerk não estão disponíveis nesta origem.</p>';
        if (hostedButton) {
          hostedButton.hidden = false;
          hostedButton.onclick = () =>
            window.Clerk.redirectToSignIn({ redirectUrl: APP_URL });
        }
      }
    } catch (e) {
      console.error("Clerk login failed", e);
      showError(
        "Não foi possível iniciar o login. Confira o domínio autorizado no Clerk e tente novamente.",
      );
    }
  }

  init();
})();
