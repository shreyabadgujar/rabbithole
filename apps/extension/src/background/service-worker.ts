import { DEFAULT_API_BASE_URL } from "@rabbithole/shared";

chrome.runtime.onInstalled.addListener(async () => {
  const existing = await chrome.storage.local.get([
    "apiBaseUrl",
    "ignorePinnedTabs",
  ]);

  const updates: Record<string, unknown> = {};
  if (!existing.apiBaseUrl) {
    updates.apiBaseUrl = DEFAULT_API_BASE_URL;
  }
  if (typeof existing.ignorePinnedTabs !== "boolean") {
    updates.ignorePinnedTabs = true;
  }

  if (Object.keys(updates).length > 0) {
    await chrome.storage.local.set(updates);
  }
});
