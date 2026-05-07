const express = require("express");
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const multer = require("multer");
require("dotenv").config();
const { db, initDatabase } = require("./db");

const app = express();
const PORT = process.env.PORT || 3000;
const HOST = process.env.HOST || "0.0.0.0";
const LOGIN_USER = process.env.LOGIN_USER || "admin";
const LOGIN_PASSWORD = process.env.LOGIN_PASSWORD || "123456";
const AUTH_COOKIE_NAME = "inv_session";
const AUTH_COOKIE_VALUE = process.env.AUTH_COOKIE_VALUE || crypto.randomUUID();
const uploadDirectory = path.resolve(__dirname, "..", "uploads", "playlist");

fs.mkdirSync(uploadDirectory, { recursive: true });

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, uploadDirectory),
    filename: (_req, file, cb) => {
      const safeName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, "_");
      cb(null, `${Date.now()}-${safeName}`);
    },
  }),
  limits: { fileSize: 250 * 1024 * 1024 },
});

app.use(express.json());
app.use(express.urlencoded({ extended: false }));

initDatabase();

function readCookie(req, name) {
  const cookieHeader = req.headers.cookie;
  if (!cookieHeader) return null;

  const cookies = cookieHeader.split(";").map((cookie) => cookie.trim());
  const matched = cookies.find((cookie) => cookie.startsWith(`${name}=`));
  if (!matched) return null;
  return decodeURIComponent(matched.split("=")[1]);
}

function isAuthenticated(req) {
  return readCookie(req, AUTH_COOKIE_NAME) === AUTH_COOKIE_VALUE;
}

function requireAuth(req, res, next) {
  if (!isAuthenticated(req)) {
    return res.status(401).json({ error: "Não autenticado." });
  }
  next();
}

function handleLogin(req, res) {
  const { username, password } = req.body;
  if (username !== LOGIN_USER || password !== LOGIN_PASSWORD) {
    return res.status(401).json({ error: "Usuário ou senha inválidos." });
  }

  res.setHeader(
    "Set-Cookie",
    `${AUTH_COOKIE_NAME}=${encodeURIComponent(
      AUTH_COOKIE_VALUE
    )}; HttpOnly; Path=/; SameSite=Lax`
  );
  return res.json({ message: "Login realizado com sucesso." });
}

function handleLogout(_req, res) {
  res.setHeader(
    "Set-Cookie",
    `${AUTH_COOKIE_NAME}=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0`
  );
  return res.status(204).send();
}

app.post("/api/auth/login", handleLogin);
app.post("/login", handleLogin);

app.post("/api/auth/logout", handleLogout);
app.post("/logout", handleLogout);

app.get("/api/auth/me", (req, res) => {
  return res.json({ authenticated: isAuthenticated(req) });
});

function parseMeetingDateTime(date, time) {
  return new Date(`${date}T${time}:00`);
}

app.get("/api/meetings", requireAuth, (_req, res) => {
  db.all("SELECT * FROM meetings ORDER BY id DESC", [], (err, rows) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    const meetings = rows.map((row) => ({
      ...row,
      end_date: row.end_date || row.date,
      end_time: row.end_time || row.time,
      participants: JSON.parse(row.participants),
    }));
    res.json(meetings);
  });
});

app.get("/api/reception/welcome", (_req, res) => {
  db.all("SELECT * FROM meetings", [], (err, rows) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }

    const now = new Date();
    const welcomeWindowMs = 5 * 60 * 1000;

    const activeMeetings = rows
      .map((row) => ({
        ...row,
        end_date: row.end_date || row.date,
        end_time: row.end_time || row.time,
        participants: JSON.parse(row.participants),
      }))
      .map((meeting) => {
        const startAt = parseMeetingDateTime(meeting.date, meeting.time);
        const endAt = parseMeetingDateTime(meeting.end_date, meeting.end_time);
        const showFrom = new Date(startAt.getTime() - welcomeWindowMs);
        const clients = meeting.participants
          .filter((participant) => participant.isClient)
          .map((participant) => participant.name);

        return {
          id: meeting.id,
          start_at: startAt.toISOString(),
          end_at: endAt.toISOString(),
          clients,
          active: now >= showFrom && now <= endAt,
        };
      })
      .filter((meeting) => meeting.active && meeting.clients.length > 0);

    const clientNames = [...new Set(activeMeetings.flatMap((meeting) => meeting.clients))];

    db.get(
      "SELECT idle_media_url, idle_social_urls FROM panel_settings WHERE id = 1",
      [],
      (settingsErr, settings) => {
      if (settingsErr) {
        return res.status(500).json({ error: settingsErr.message });
      }

      let socialUrls = [];
      try {
        socialUrls = JSON.parse(settings?.idle_social_urls || "[]");
      } catch (_error) {
        socialUrls = [];
      }

      return res.json({
        now: now.toISOString(),
        active: activeMeetings.length > 0,
        client_names: clientNames,
        meetings: activeMeetings,
        idle_media_url: settings?.idle_media_url || "",
        idle_social_urls: Array.isArray(socialUrls) ? socialUrls : [],
      });
      }
    );
  });
});

app.get("/api/panel/settings", requireAuth, (_req, res) => {
  db.get("SELECT idle_media_url, idle_social_urls FROM panel_settings WHERE id = 1", [], (err, row) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    let socialUrls = [];
    try {
      socialUrls = JSON.parse(row?.idle_social_urls || "[]");
    } catch (_error) {
      socialUrls = [];
    }
    return res.json({
      idle_media_url: row?.idle_media_url || "",
      idle_social_urls: Array.isArray(socialUrls) ? socialUrls : [],
    });
  });
});

app.put("/api/panel/settings", requireAuth, (req, res) => {
  const idleMediaUrl = typeof req.body.idle_media_url === "string" ? req.body.idle_media_url.trim() : "";
  const idleSocialUrls = Array.isArray(req.body.idle_social_urls)
    ? req.body.idle_social_urls.map((url) => String(url || "").trim()).filter(Boolean)
    : [];

  db.run(
    "UPDATE panel_settings SET idle_media_url = ?, idle_social_urls = ? WHERE id = 1",
    [idleMediaUrl, JSON.stringify(idleSocialUrls)],
    function onUpdate(err) {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      return res.json({ idle_media_url: idleMediaUrl, idle_social_urls: idleSocialUrls });
    }
  );
});

app.get("/api/playlist/videos", requireAuth, (_req, res) => {
  db.all("SELECT * FROM playlist_videos ORDER BY created_at ASC", [], (err, rows) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    return res.json(
      rows.map((row) => ({
        id: row.id,
        original_name: row.original_name,
        mime_type: row.mime_type,
        created_at: row.created_at,
        public_url: `/api/playlist/videos/${row.id}/file`,
      }))
    );
  });
});

app.post("/api/playlist/videos", requireAuth, upload.single("video"), (req, res) => {
  const file = req.file;
  if (!file) {
    return res.status(400).json({ error: "Arquivo de vídeo é obrigatório." });
  }

  if (!file.mimetype.startsWith("video/")) {
    fs.unlink(file.path, () => {});
    return res.status(400).json({ error: "Envie um arquivo de vídeo válido." });
  }

  const createdAt = new Date().toISOString();
  db.run(
    "INSERT INTO playlist_videos (original_name, stored_name, mime_type, created_at) VALUES (?, ?, ?, ?)",
    [file.originalname, file.filename, file.mimetype, createdAt],
    function onInsert(err) {
      if (err) {
        fs.unlink(file.path, () => {});
        return res.status(500).json({ error: err.message });
      }
      return res.status(201).json({
        id: this.lastID,
        original_name: file.originalname,
        mime_type: file.mimetype,
        created_at: createdAt,
        public_url: `/api/playlist/videos/${this.lastID}/file`,
      });
    }
  );
});

app.delete("/api/playlist/videos/:id", requireAuth, (req, res) => {
  const { id } = req.params;

  db.get("SELECT stored_name FROM playlist_videos WHERE id = ?", [id], (selectErr, row) => {
    if (selectErr) {
      return res.status(500).json({ error: selectErr.message });
    }
    if (!row) {
      return res.status(404).json({ error: "Vídeo não encontrado." });
    }

    db.run("DELETE FROM playlist_videos WHERE id = ?", [id], function onDelete(err) {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      const filePath = path.join(uploadDirectory, row.stored_name);
      fs.unlink(filePath, () => {});
      return res.status(204).send();
    });
  });
});

app.get("/api/playlist/videos/:id/file", (req, res) => {
  const { id } = req.params;
  db.get("SELECT stored_name, mime_type FROM playlist_videos WHERE id = ?", [id], (err, row) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    if (!row) {
      return res.status(404).json({ error: "Arquivo não encontrado." });
    }
    const filePath = path.join(uploadDirectory, row.stored_name);
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ error: "Arquivo não encontrado no disco." });
    }
    res.type(row.mime_type);
    return res.sendFile(filePath);
  });
});

app.get("/api/reception/playlist", (_req, res) => {
  db.all("SELECT id, original_name, created_at FROM playlist_videos ORDER BY created_at ASC", [], (err, rows) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    return res.json({
      videos: rows.map((row) => ({
        id: row.id,
        original_name: row.original_name,
        created_at: row.created_at,
        public_url: `/api/playlist/videos/${row.id}/file`,
      })),
    });
  });
});

app.post("/api/meetings", requireAuth, (req, res) => {
  const { date, time, end_date, end_time, participants } = req.body;

  if (!date || !time || !end_date || !end_time) {
    return res.status(400).json({ error: "Data/horário de início e fim são obrigatórios." });
  }

  if (!Array.isArray(participants) || participants.length === 0) {
    return res.status(400).json({ error: "Adicione ao menos 1 participante." });
  }

  const cleanParticipants = participants
    .map((participant) => ({
      name: participant.name?.trim(),
      isClient: Boolean(participant.isClient),
    }))
    .filter((participant) => participant.name);

  if (cleanParticipants.length === 0) {
    return res.status(400).json({ error: "Participantes inválidos." });
  }

  db.run(
    "INSERT INTO meetings (date, time, end_date, end_time, participants) VALUES (?, ?, ?, ?, ?)",
    [date, time, end_date, end_time, JSON.stringify(cleanParticipants)],
    function onInsert(err) {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      res.status(201).json({
        id: this.lastID,
        date,
        time,
        end_date,
        end_time,
        participants: cleanParticipants,
      });
    }
  );
});

app.put("/api/meetings/:id", requireAuth, (req, res) => {
  const { id } = req.params;
  const { date, time, end_date, end_time, participants } = req.body;

  if (!date || !time || !end_date || !end_time) {
    return res.status(400).json({ error: "Data/horário de início e fim são obrigatórios." });
  }

  if (!Array.isArray(participants) || participants.length === 0) {
    return res.status(400).json({ error: "Adicione ao menos 1 participante." });
  }

  const cleanParticipants = participants
    .map((participant) => ({
      name: participant.name?.trim(),
      isClient: Boolean(participant.isClient),
    }))
    .filter((participant) => participant.name);

  if (cleanParticipants.length === 0) {
    return res.status(400).json({ error: "Participantes inválidos." });
  }

  db.run(
    "UPDATE meetings SET date = ?, time = ?, end_date = ?, end_time = ?, participants = ? WHERE id = ?",
    [date, time, end_date, end_time, JSON.stringify(cleanParticipants), id],
    function onUpdate(err) {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      if (this.changes === 0) {
        return res.status(404).json({ error: "Reunião não encontrada." });
      }
      res.json({ id: Number(id), date, time, end_date, end_time, participants: cleanParticipants });
    }
  );
});

app.delete("/api/meetings/:id", requireAuth, (req, res) => {
  const { id } = req.params;

  db.run("DELETE FROM meetings WHERE id = ?", [id], function onDelete(err) {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    if (this.changes === 0) {
      return res.status(404).json({ error: "Reunião não encontrada." });
    }
    res.status(204).send();
  });
});

app.listen(PORT, HOST, () => {
  console.log(`Servidor rodando em http://${HOST}:${PORT}`);
});
