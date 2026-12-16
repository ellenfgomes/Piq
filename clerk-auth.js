 (function () {
  const gate = document.getElementById("authGate");
  const status = document.getElementById("authStatus");
  const signInNode = document.getElementById("clerkSignIn");
  const retryButton = document.getElementById("authRetry");
  const userButtonNode = document.getElementById("clerkUserButton");
  let signInMounted = false;
  let userButtonMounted = false;
  let lastIdentity = "";
  let clerkReady = false;

  function showError(error) {
    document.body.classList.add("piq-auth-pending");
    gate.hidden = false;
    status.textContent =
      "Não foi possível conectar ao Clerk. Verifique a conexão e tente novamente.";
    retryButton.hidden = false;
    console.error("Falha na autenticação Clerk:", error);
  }

  function mountSignIn() {
    if (userButtonMounted) {
      Clerk.unmountUserButton(userButtonNode);
      userButtonMounted = false;
    }
    if (!signInMounted) {
      const appUrl = new URL("./", window.location.href).href;
      Clerk.mountSignIn(signInNode, {
        fallbackRedirectUrl: appUrl,
        forceRedirectUrl: appUrl,
        signUpFallbackRedirectUrl: appUrl,
        signUpForceRedirectUrl: appUrl,
      });
      signInMounted = true;
    }
  }

  function renderSession(user) {
    if (user === undefined) return;

    if (!user) {
      document.body.classList.add("piq-auth-pending");
      gate.hidden = false;
      userButtonNode.hidden = true;
      status.textContent = "Entre ou crie sua conta Clerk para acessar o PIQ.";
      if (signInMounted) {
        Clerk.unmountSignIn(signInNode);
        signInMounted = false;
      }
      mountSignIn();
      return;
    }

    if (signInMounted) {
      Clerk.unmountSignIn(signInNode);
      signInMounted = false;
    }

    const metadata = user.publicMetadata || {};
    const profile = metadata.piqPerfil;
    const permittedProfiles = ["usuario", "assessor", "qualidade", "coord", "dir"];
    const effectiveProfile = permittedProfiles.includes(profile)
      ? profile
      : "usuario";
    const email =
      user.primaryEmailAddress && user.primaryEmailAddress.emailAddress;
    const name = user.fullName || user.username || email || user.id;
    const area = typeof metadata.piqArea === "string" ? metadata.piqArea : "";
    const identity = [user.id, name, effectiveProfile, area].join("|");

    try {
      if (!window.SGQ || typeof window.SGQ.setUsuario !== "function") {
        throw new Error("A interface PIQ ainda não está pronta.");
      }
      if (identity !== lastIdentity) {
        window.SGQ.setUsuario({
          perfil: effectiveProfile,
          nome: name,
          area,
        });
        lastIdentity = identity;
      }
    } catch (error) {
      showError(error);
      return;
    }

    gate.hidden = true;
    userButtonNode.hidden = false;
    document.body.classList.remove("piq-auth-pending");
    if (!userButtonMounted) {
      Clerk.mountUserButton(userButtonNode);
      userButtonMounted = true;
    }
  }

  async function initialize() {
    retryButton.hidden = true;
    status.textContent = "Conectando ao Clerk…";
    try {
      if (!window.Clerk) {
        throw new Error("O SDK do Clerk não foi carregado.");
      }
      if (!clerkReady) {
        await Clerk.load(
          window.__internal_ClerkUICtor
            ? { ui: { ClerkUI: window.__internal_ClerkUICtor } }
            : {},
        );
        clerkReady = true;
        Clerk.addListener(({ user }) => {
          try {
            renderSession(user);
          } catch (error) {
            showError(error);
          }
        });
      } else {
        renderSession(Clerk.user);
      }
    } catch (error) {
      showError(error);
    }
  }

  retryButton.addEventListener("click", initialize);
  window.addEventListener("load", initialize, { once: true });
})();
