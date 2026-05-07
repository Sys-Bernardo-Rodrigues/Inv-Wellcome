const { defineConfig } = require("vite");

module.exports = defineConfig({
  server: {
    host: "0.0.0.0",
    port: 4667,
    proxy: {
      "/api": "http://localhost:4666",
    },
  },
});
