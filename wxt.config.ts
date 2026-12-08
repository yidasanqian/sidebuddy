import { defineConfig } from "wxt";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  modules: ["@wxt-dev/module-react"],
  vite: () => ({
    plugins: [tailwindcss()],
  }),
  manifest: {
    name: "__MSG_extName__",
    description: "__MSG_extDescription__",
    default_locale: "en",
    minimum_chrome_version: "114",
    permissions: ["sidePanel", "storage", "contextMenus"],
    optional_host_permissions: [
      "https://*/*",
      "http://localhost/*",
      "http://127.0.0.1/*",
    ],
    action: {
      default_title: "__MSG_actionTitle__",
    },
    options_ui: {
      open_in_tab: true,
    },
    commands: {
      "open-sidebar": {
        suggested_key: {
          default: "Ctrl+Shift+Y",
        },
        description: "Open the SideBuddy sidebar",
      },
    },
  },
});

