import { DEFAULT_API_BASE_URL } from "@rabbithole/shared";

chrome.runtime.onInstalled.addListener(async () => {
  const existing = await chrome.storage.local.get([
    "apiBaseUrl",
    "closeTabsOnSweep",
  ]);

  const updates: Record<string, unknown> = {};
  if (!existing.apiBaseUrl) {
    updates.apiBaseUrl = DEFAULT_API_BASE_URL;
  }
  if (typeof existing.closeTabsOnSweep !== "boolean") {
    updates.closeTabsOnSweep = true;
  }

  if (Object.keys(updates).length > 0) {
    await chrome.storage.local.set(updates);
  }
});
