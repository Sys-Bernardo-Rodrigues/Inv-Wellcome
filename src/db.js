const path = require("path");
const sqlite3 = require("sqlite3").verbose();

const dbPath = path.resolve(__dirname, "..", "database.sqlite");
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error("Erro ao abrir banco SQLite:", err.message);
    return;
  }
  console.log("Banco SQLite conectado em:", dbPath);
});

function initDatabase() {
  const query = `
    CREATE TABLE IF NOT EXISTS meetings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date TEXT NOT NULL,
      time TEXT NOT NULL,
      end_date TEXT,
      end_time TEXT,
      participants TEXT NOT NULL
    );
  `;

  db.run(query, (err) => {
    if (err) {
      console.error("Erro ao criar tabela meetings:", err.message);
      return;
    }
    db.all("PRAGMA table_info(meetings)", [], (pragmaErr, columns) => {
      if (pragmaErr) {
        console.error("Erro ao verificar colunas da tabela meetings:", pragmaErr.message);
        return;
      }

      const columnNames = columns.map((column) => column.name);

      if (!columnNames.includes("end_date")) {
        db.run("ALTER TABLE meetings ADD COLUMN end_date TEXT", (alterErr) => {
          if (alterErr) {
            console.error("Erro ao adicionar coluna end_date:", alterErr.message);
          }
        });
      }

      if (!columnNames.includes("end_time")) {
        db.run("ALTER TABLE meetings ADD COLUMN end_time TEXT", (alterErr) => {
          if (alterErr) {
            console.error("Erro ao adicionar coluna end_time:", alterErr.message);
          }
        });
      }
    });

    console.log("Tabela meetings pronta.");
  });

  const settingsQuery = `
    CREATE TABLE IF NOT EXISTS panel_settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      idle_media_url TEXT
    );
  `;

  db.run(settingsQuery, (settingsErr) => {
    if (settingsErr) {
      console.error("Erro ao criar tabela panel_settings:", settingsErr.message);
      return;
    }
    db.all("PRAGMA table_info(panel_settings)", [], (pragmaErr, columns) => {
      if (pragmaErr) {
        console.error("Erro ao verificar colunas da tabela panel_settings:", pragmaErr.message);
        return;
      }
      const columnNames = columns.map((column) => column.name);

      function ensureDefaultRow() {
        db.run(
          "INSERT OR IGNORE INTO panel_settings (id, idle_media_url) VALUES (1, '')",
          (insertErr) => {
            if (insertErr) {
              console.error("Erro ao garantir registro padrão em panel_settings:", insertErr.message);
              return;
            }

            if (columnNames.includes("idle_social_urls")) {
              db.run(
                "UPDATE panel_settings SET idle_social_urls = COALESCE(idle_social_urls, '[]') WHERE id = 1",
                (updateErr) => {
                  if (updateErr) {
                    console.error(
                      "Erro ao inicializar coluna idle_social_urls em panel_settings:",
                      updateErr.message
                    );
                  }
                }
              );
            }
          }
        );
      }

      if (!columnNames.includes("idle_social_urls")) {
        db.run("ALTER TABLE panel_settings ADD COLUMN idle_social_urls TEXT", (alterErr) => {
          if (alterErr) {
            console.error("Erro ao adicionar coluna idle_social_urls:", alterErr.message);
            return;
          }
          ensureDefaultRow();
        });
      } else {
        ensureDefaultRow();
      }
    });

    console.log("Tabela panel_settings pronta.");
  });

  const playlistQuery = `
    CREATE TABLE IF NOT EXISTS playlist_videos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      original_name TEXT NOT NULL,
      stored_name TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `;

  db.run(playlistQuery, (playlistErr) => {
    if (playlistErr) {
      console.error("Erro ao criar tabela playlist_videos:", playlistErr.message);
      return;
    }
    console.log("Tabela playlist_videos pronta.");
  });
}

module.exports = { db, initDatabase };
