(function () {
  const APP_URL = new URL("./", window.location.href).href;
  const host = document.getElementById("clerkSignIn");
  const error = document.getElementById("loginError");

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

      host.innerHTML =
        '<button id="clerkHostedSignIn" type="button" style="width:100%;min-height:44px;border:0;border-radius:8px;background:#287887;color:#fff;font-weight:700;cursor:pointer">Continuar para entrar</button>';
      document
        .getElementById("clerkHostedSignIn")
        .addEventListener("click", () =>
          window.Clerk.redirectToSignIn({ redirectUrl: APP_URL }),
        );
      window.Clerk.redirectToSignIn({ redirectUrl: APP_URL });
    } catch (e) {
      console.error("Clerk login failed", e);
      showError(
        "Não foi possível iniciar o login. Confira o domínio autorizado no Clerk e tente novamente.",
      );
    }
  }

  init();
})();
