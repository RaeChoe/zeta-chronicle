import { defineConfig } from "wxt";

export default defineConfig({
  modules: ["@wxt-dev/module-react"],

  manifest: {
    name: "Zeta Chronicle",
    description: "나만의 이야기를 기록하는 스토리 도감",

    permissions: ["webNavigation", "storage"],

    host_permissions: [
      "https://zeta-ai.io/*",
      "https://frame.pingpong.ai/*",
      "https://generativelanguage.googleapis.com/*",
    ],

    action: {
      default_title: "Zeta Chronicle",
    },
  },
});
