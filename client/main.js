const form = document.getElementById("meeting-form");
const meetingIdInput = document.getElementById("meeting-id");
const dateInput = document.getElementById("date");
const timeInput = document.getElementById("time");
const endDateInput = document.getElementById("end-date");
const endTimeInput = document.getElementById("end-time");
const participantsContainer = document.getElementById("participants");
const meetingList = document.getElementById("meeting-list");
const addParticipantButton = document.getElementById("add-participant");
const logoutButton = document.getElementById("logout-btn");
const totalMeetingsLabel = document.getElementById("total-meetings");
const participantsTodayLabel = document.getElementById("participants-today");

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

function addParticipantRow(participant = { name: "", isClient: false }) {
  const wrapper = document.createElement("div");
  wrapper.className = "participant-item";
  wrapper.innerHTML = `
    <input type="text" placeholder="Nome do participante" value="${participant.name}" />
    <select>
      <option value="false" ${participant.isClient ? "" : "selected"}>Não cliente</option>
      <option value="true" ${participant.isClient ? "selected" : ""}>Cliente</option>
    </select>
    <button type="button" class="btn-danger">Remover</button>
  `;
  wrapper.querySelector("button").addEventListener("click", () => wrapper.remove());
  participantsContainer.appendChild(wrapper);
}

function collectParticipants() {
  return [...participantsContainer.querySelectorAll(".participant-item")]
    .map((item) => ({
      name: item.querySelector("input").value.trim(),
      isClient: item.querySelector("select").value === "true",
    }))
    .filter((participant) => participant.name);
}

function resetForm() {
  meetingIdInput.value = "";
  form.reset();
  participantsContainer.innerHTML = "";
  addParticipantRow();
}

async function loadMeetings() {
  const response = await fetch("/api/meetings", { credentials: "include" });
  if (response.status === 401) {
    window.location.href = "/login.html";
    return;
  }
  const meetings = await response.json();
  const today = new Date().toISOString().slice(0, 10);

  totalMeetingsLabel.textContent = String(meetings.length);
  participantsTodayLabel.textContent = String(
    meetings.filter((m) => m.date === today).reduce((acc, m) => acc + m.participants.length, 0)
  );

  meetingList.innerHTML = "";
  if (meetings.length === 0) {
    meetingList.innerHTML = "<li>Nenhuma reunião cadastrada.</li>";
    return;
  }

  meetings.forEach((meeting) => {
    const li = document.createElement("li");
    const participantsText = meeting.participants
      .map((p) => `${p.name} (${p.isClient ? "Cliente" : "Não cliente"})`)
      .join(", ");

    li.innerHTML = `
      <div class="meeting-header">
        <strong>${meeting.date} ${meeting.time} até ${meeting.end_date} ${meeting.end_time}</strong>
        <div class="actions">
          <button type="button" class="btn-secondary edit-btn">Editar</button>
          <button type="button" class="btn-danger delete-btn">Excluir</button>
        </div>
      </div>
      <p class="muted">${participantsText}</p>
    `;

    li.querySelector(".edit-btn").addEventListener("click", () => {
      meetingIdInput.value = meeting.id;
      dateInput.value = meeting.date;
      timeInput.value = meeting.time;
      endDateInput.value = meeting.end_date || meeting.date;
      endTimeInput.value = meeting.end_time || meeting.time;
      participantsContainer.innerHTML = "";
      meeting.participants.forEach((participant) => addParticipantRow(participant));
    });

    li.querySelector(".delete-btn").addEventListener("click", async () => {
      await fetch(`/api/meetings/${meeting.id}`, { method: "DELETE", credentials: "include" });
      await loadMeetings();
    });

    meetingList.appendChild(li);
  });
}

addParticipantButton.addEventListener("click", () => addParticipantRow());

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const participants = collectParticipants();
  if (participants.length === 0) {
    alert("Adicione ao menos 1 participante.");
    return;
  }

  const payload = {
    date: dateInput.value,
    time: timeInput.value,
    end_date: endDateInput.value,
    end_time: endTimeInput.value,
    participants,
  };
  const meetingId = meetingIdInput.value;
  const method = meetingId ? "PUT" : "POST";
  const endpoint = meetingId ? `/api/meetings/${meetingId}` : "/api/meetings";

  const response = await fetch(endpoint, {
    method,
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const error = await response.json();
    alert(error.error || "Erro ao salvar reunião.");
    return;
  }

  resetForm();
  await loadMeetings();
});

logoutButton.addEventListener("click", async () => {
  await fetch("/api/auth/logout", { method: "POST", credentials: "include" });
  window.location.href = "/login.html";
});

if (await ensureAuth()) {
  resetForm();
  await loadMeetings();
}
