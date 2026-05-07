const clockEl = document.getElementById("clock");
const titleEl = document.getElementById("title");
const stripTextEl = document.getElementById("strip-text");
const welcomeSectionEl = document.getElementById("welcome-section");
const stripSectionEl = document.getElementById("strip-section");
const idleMediaEl = document.getElementById("idle-media");
const idleVideoEl = document.getElementById("idle-video");
const idleFallbackEl = document.getElementById("idle-fallback");
let playlistVideos = [];
let playlistIndex = 0;
let isIdleModeActive = null;

function playCurrentPlaylistVideo() {
  if (!idleVideoEl || playlistVideos.length === 0) return;
  const current = playlistVideos[playlistIndex];
  const currentSrcPath = idleVideoEl.getAttribute("src") || "";
  if (currentSrcPath !== current.public_url) {
    idleVideoEl.src = current.public_url;
  }
  idleVideoEl.classList.remove("hidden");
  idleFallbackEl?.classList.add("hidden");
  if (idleVideoEl.paused) {
    idleVideoEl.play().catch(() => {
      idleFallbackEl?.classList.remove("hidden");
    });
  }
}

function nextPlaylistVideo() {
  if (playlistVideos.length === 0) return;
  playlistIndex = (playlistIndex + 1) % playlistVideos.length;
  playCurrentPlaylistVideo();
}

async function refreshPlaylist() {
  try {
    const response = await fetch("/api/reception/playlist");
    if (!response.ok) return;
    const data = await response.json();
    playlistVideos = Array.isArray(data.videos) ? data.videos : [];
    if (playlistIndex >= playlistVideos.length) playlistIndex = 0;
  } catch (_error) {
    playlistVideos = [];
  }
}

function setIdleLayout(isIdle) {
  if (isIdleModeActive === isIdle) {
    if (isIdle && playlistVideos.length > 0) {
      playCurrentPlaylistVideo();
    }
    return;
  }
  isIdleModeActive = isIdle;

  welcomeSectionEl?.classList.toggle("hidden", isIdle);
  stripSectionEl?.classList.toggle("hidden", isIdle);
  idleMediaEl?.classList.toggle("hidden", !isIdle);

  if (!isIdle) {
    idleVideoEl?.pause();
    idleVideoEl?.removeAttribute("src");
    idleVideoEl?.load();
    idleFallbackEl?.classList.add("hidden");
    return;
  }

  if (playlistVideos.length > 0) {
    playCurrentPlaylistVideo();
  } else {
    idleVideoEl?.pause();
    idleVideoEl?.removeAttribute("src");
    idleVideoEl?.load();
    if (isIdle) {
      idleFallbackEl?.classList.remove("hidden");
    }
  }
}

function formatClock(date) {
  return date.toLocaleTimeString("pt-BR");
}

async function refreshPanel() {
  try {
    const response = await fetch("/api/reception/welcome");
    if (!response.ok) return;

    const data = await response.json();
    const names = data.client_names || [];
    await refreshPlaylist();

    if (data.active && names.length > 0) {
      setIdleLayout(false);
      titleEl.textContent = "Bem-vindo(a)!";
      stripTextEl.textContent = `Seja Bem-vindo(a), ${names.join(", ")}!`;
      stripTextEl.classList.add("moving");
    } else {
      setIdleLayout(true);
    }
  } catch (_error) {
    setIdleLayout(false);
    titleEl.textContent = "Painel indisponível";
    stripTextEl.textContent = "Falha ao atualizar o painel.";
    stripTextEl.classList.remove("moving");
  }
}

setInterval(() => {
  clockEl.textContent = formatClock(new Date());
}, 1000);

setInterval(refreshPanel, 30000);

clockEl.textContent = formatClock(new Date());
refreshPanel();
idleVideoEl?.addEventListener("ended", nextPlaylistVideo);
idleVideoEl?.addEventListener("error", nextPlaylistVideo);
