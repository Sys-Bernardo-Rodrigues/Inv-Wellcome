const uploadForm = document.getElementById("upload-form");
const videoFileInput = document.getElementById("video-file");
const playlistList = document.getElementById("playlist-list");

async function ensureAuth() {
  try {
    const response = await fetch("/api/auth/me", { credentials: "include" });
    if (!response.ok) {
      window.location.href = "/login.html";
      return false;
    }
    const data = await response.json();
    if (!data.authenticated) {
      window.location.href = "/login.html";
      return false;
    }
    document.body.style.display = "block";
    return true;
  } catch (_error) {
    window.location.href = "/login.html";
    return false;
  }
}

function formatDate(isoString) {
  return new Date(isoString).toLocaleString("pt-BR");
}

async function loadPlaylist() {
  const response = await fetch("/api/playlist/videos", { credentials: "include" });
  if (!response.ok) {
    playlistList.innerHTML = "<li class='empty'>Erro ao carregar playlist.</li>";
    return;
  }
  const videos = await response.json();
  playlistList.innerHTML = "";
  if (videos.length === 0) {
    playlistList.innerHTML = "<li class='empty'>Nenhum vídeo enviado ainda.</li>";
    return;
  }

  videos.forEach((video) => {
    const li = document.createElement("li");
    li.innerHTML = `
      <div>
        <strong>${video.original_name}</strong>
        <div class="meta">Enviado em ${formatDate(video.created_at)}</div>
      </div>
      <div class="actions">
        <a href="${video.public_url}" target="_blank" rel="noopener noreferrer">Abrir</a>
        <button type="button" class="btn-danger">Excluir</button>
      </div>
    `;
    li.querySelector("button").addEventListener("click", async () => {
      const deleteResponse = await fetch(`/api/playlist/videos/${video.id}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!deleteResponse.ok) {
        alert("Não foi possível excluir o vídeo.");
        return;
      }
      await loadPlaylist();
    });
    playlistList.appendChild(li);
  });
}

uploadForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const file = videoFileInput.files?.[0];
  if (!file) {
    alert("Selecione um arquivo de vídeo.");
    return;
  }
  const formData = new FormData();
  formData.append("video", file);

  const response = await fetch("/api/playlist/videos", {
    method: "POST",
    credentials: "include",
    body: formData,
  });
  if (!response.ok) {
    const error = await response.json();
    alert(error.error || "Falha no upload do vídeo.");
    return;
  }
  uploadForm.reset();
  await loadPlaylist();
});

if (await ensureAuth()) {
  loadPlaylist();
}
