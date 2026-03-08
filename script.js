const body = document.body;
const inviteUrl = (body.dataset.invite || "").trim();
const fallbackOnline = Number(body.dataset.fallbackOnline || 8);
const fallbackMembers = Number(body.dataset.fallbackMembers || 25);
const forcedMembers = Number(body.dataset.forceMembers || 0);

const joinLinks = document.querySelectorAll(".join-link");
const copyButton = document.getElementById("copyLinkBtn");
const memberOnlineEl = document.getElementById("memberOnline");
const memberTotalEl = document.getElementById("memberTotal");
const apiStatusEl = document.getElementById("apiStatus");
const widgetFrame = document.getElementById("discordWidget");
const widgetFallback = document.getElementById("widgetFallback");

const observer = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("visible");
        observer.unobserve(entry.target);
      }
    });
  },
  { threshold: 0.15 }
);

document.querySelectorAll(".reveal").forEach((el) => observer.observe(el));

function attachImageFallback(img) {
  const fallbackSrc = img.dataset.fallbackSrc;

  const setMissing = () => {
    img.classList.add("is-missing");
  };

  const tryFallback = () => {
    if (!fallbackSrc || img.dataset.fallbackApplied === "1") {
      setMissing();
      return;
    }

    img.dataset.fallbackApplied = "1";
    img.src = fallbackSrc;
  };

  img.addEventListener("error", tryFallback);

  if (img.complete && img.naturalWidth === 0) {
    tryFallback();
  }
}

document.querySelectorAll(".logo-image").forEach(attachImageFallback);

function formatCount(value) {
  return Number(value).toLocaleString("fr-CA");
}

function setStats(online, members, statusText) {
  if (memberOnlineEl) {
    memberOnlineEl.textContent = formatCount(online);
  }

  if (memberTotalEl) {
    memberTotalEl.textContent = formatCount(members);
  }

  if (apiStatusEl) {
    apiStatusEl.textContent = statusText;
  }
}

function isValidDiscordInvite(urlString) {
  try {
    const url = new URL(urlString);
    const validHost = ["discord.gg", "discord.com", "www.discord.com"].includes(url.hostname);
    const validPath = url.hostname === "discord.gg" || url.pathname.startsWith("/invite/");
    return url.protocol === "https:" && validHost && validPath;
  } catch {
    return false;
  }
}

function getInviteCode(urlString) {
  try {
    const url = new URL(urlString);

    if (url.hostname === "discord.gg") {
      return url.pathname.replace("/", "").trim();
    }

    if (url.pathname.startsWith("/invite/")) {
      return url.pathname.replace("/invite/", "").split("/")[0].trim();
    }

    return "";
  } catch {
    return "";
  }
}

function setWidget(guildId) {
  if (!widgetFrame || !guildId) {
    if (widgetFallback) {
      widgetFallback.classList.remove("is-hidden");
    }
    return;
  }

  widgetFrame.src = `https://discord.com/widget?id=${encodeURIComponent(guildId)}&theme=dark`;

  widgetFrame.addEventListener(
    "load",
    () => {
      if (widgetFallback) {
        widgetFallback.classList.add("is-hidden");
      }
    },
    { once: true }
  );
}

async function loadLiveDiscordStats() {
  const memberTarget = forcedMembers > 0 ? forcedMembers : fallbackMembers;

  if (!isValidDiscordInvite(inviteUrl)) {
    setStats(fallbackOnline, memberTarget, "Lien invalide");
    return;
  }

  joinLinks.forEach((link) => {
    link.href = inviteUrl;
  });

  const inviteCode = getInviteCode(inviteUrl);

  if (!inviteCode) {
    setStats(fallbackOnline, memberTarget, "Code invite manquant");
    return;
  }

  try {
    setStats(fallbackOnline, memberTarget, "Chargement live...");

    const response = await fetch(
      `https://discord.com/api/v10/invites/${encodeURIComponent(inviteCode)}?with_counts=true&with_expiration=true`,
      {
        method: "GET",
        headers: {
          Accept: "application/json"
        }
      }
    );

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const data = await response.json();
    const online = data.approximate_presence_count || fallbackOnline;
    const membersFromApi = data.approximate_member_count || fallbackMembers;
    const members = forcedMembers > 0 ? forcedMembers : membersFromApi;
    const guildId = data.guild && data.guild.id ? data.guild.id : "";

    setStats(online, members, "Stats en direct");
    setWidget(guildId);
  } catch {
    setStats(fallbackOnline, memberTarget, "Mode local");
    if (widgetFallback) {
      widgetFallback.classList.remove("is-hidden");
    }
  }
}

if (copyButton) {
  copyButton.addEventListener("click", async () => {
    const originalText = copyButton.textContent;

    try {
      await navigator.clipboard.writeText(inviteUrl);
      copyButton.textContent = "Lien copie";
    } catch {
      copyButton.textContent = "Copie manuelle";
      window.prompt("Copie ton lien Discord:", inviteUrl);
    }

    setTimeout(() => {
      copyButton.textContent = originalText;
    }, 1800);
  });
}

loadLiveDiscordStats();
