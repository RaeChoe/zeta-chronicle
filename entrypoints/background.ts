import { browser } from "wxt/browser";

export default defineBackground(() => {
  browser.sidePanel
    .setPanelBehavior({
      openPanelOnActionClick: true,
    })
    .catch(console.error);

  browser.storage.local
    .setAccessLevel({
      accessLevel: "TRUSTED_CONTEXTS",
    })
    .catch(console.error);
});
