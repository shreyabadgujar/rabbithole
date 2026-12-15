import {
  isSweepableUrl,
  type IngestSpiralRequest,
  type IngestSpiralResponse,
  type IngestTabInput,
} from "@rabbithole/shared";
import type { ExtractedPageContent } from "../content/extract-readability";
import {
  clearLastSweep,
  getLastSweep,
  saveLastSweep,
  type ExtensionSettings,
  type LastSweepRecord,
} from "./storage";

export async function getEligibleTabs(
  ignorePinnedTabs: boolean
): Promise<chrome.tabs.Tab[]> {
  const windowTabs = await chrome.tabs.query({ currentWindow: true });
  return windowTabs.filter((tab) => {
    if (!tab.id || !isSweepableUrl(tab.url)) return false;
    if (ignorePinnedTabs && tab.pinned) return false;
    return true;
  });
}

async function extractTabContent(
  tab: chrome.tabs.Tab,
  tabIndex: number
): Promise<IngestTabInput> {
  const url = tab.url!;
  const fallbackTitle = tab.title?.trim() || url;

  const fallbackPayload: IngestTabInput = {
    url,
    title: fallbackTitle,
    favIconUrl: tab.favIconUrl ?? null,
    extractedText: fallbackTitle,
    excerpt: null,
    byline: null,
    siteName: null,
    wordCount: 0,
    pinned: Boolean(tab.pinned),
    tabIndex,
  };

  if (!tab.id) return fallbackPayload;

  try {
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ["extract.js"],
    });

    const results = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: (): ExtractedPageContent | null => {
        const fn = (
          globalThis as {
            __rabbitholeExtractArticle?: () => ExtractedPageContent;
          }
        ).__rabbitholeExtractArticle;
        return fn ? fn() : null;
      },
    });

    const extracted = results[0]?.result;
    if (!extracted) return fallbackPayload;

    return {
      url,
      title: extracted.title || fallbackTitle,
      favIconUrl: tab.favIconUrl ?? null,
      extractedText: extracted.extractedText || fallbackTitle,
      excerpt: extracted.excerpt ?? null,
      byline: extracted.byline ?? null,
      siteName: extracted.siteName ?? null,
      wordCount: extracted.wordCount ?? 0,
      pinned: Boolean(tab.pinned),
      tabIndex,
    };
  } catch {
    return fallbackPayload;
  }
}

export async function sweepSpiral(
  settings: ExtensionSettings
): Promise<IngestSpiralResponse> {
  const allWindowTabs = await chrome.tabs.query({ currentWindow: true });
  const eligibleTabs = allWindowTabs.filter((tab) => {
    if (!tab.id || !isSweepableUrl(tab.url)) return false;
    if (settings.ignorePinnedTabs && tab.pinned) return false;
    return true;
  });

  if (eligibleTabs.length === 0) {
    throw new Error("No sweepable HTTP/HTTPS tabs found in this window.");
  }

  const extractedTabs = await Promise.all(
    eligibleTabs.map((tab, index) => extractTabContent(tab, index))
  );

  const payload: IngestSpiralRequest = {
    source: "extension",
    windowId: eligibleTabs[0]?.windowId,
    sweptAt: new Date().toISOString(),
    tabs: extractedTabs,
  };

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (settings.apiKey) {
    headers.Authorization = `Bearer ${settings.apiKey}`;
  }

  const response = await fetch(`${settings.apiBaseUrl}/api/ingest`, {
    method: "POST",
    headers,
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const errBody = (await response.json().catch(() => ({}))) as {
      error?: string;
    };
    throw new Error(
      errBody.error ?? `Ingest failed with status ${response.status}`
    );
  }

  const data = (await response.json()) as IngestSpiralResponse;

  // Persist tabs for Undo before closing them
  const undoRecord: LastSweepRecord = {
    spiralId: data.spiralId,
    sweptAt: payload.sweptAt ?? data.createdAt,
    tabs: eligibleTabs.map((tab) => ({
      url: tab.url!,
      title: tab.title ?? tab.url!,
      pinned: Boolean(tab.pinned),
    })),
  };
  await saveLastSweep(undoRecord);

  // Keep the browser window alive by opening the dashboard if every tab is being closed
  const tabIdsToClose = eligibleTabs
    .map((t) => t.id)
    .filter((id): id is number => typeof id === "number");

  if (tabIdsToClose.length >= allWindowTabs.length) {
    await chrome.tabs.create({ url: settings.apiBaseUrl, active: true });
  }

  if (tabIdsToClose.length > 0) {
    await chrome.tabs.remove(tabIdsToClose);
  }

  return data;
}

export async function undoLastSweep(): Promise<number> {
  const lastSweep = await getLastSweep();
  if (!lastSweep) {
    throw new Error("No recent sweep to undo.");
  }

  for (const tab of lastSweep.tabs) {
    await chrome.tabs.create({
      url: tab.url,
      pinned: tab.pinned,
      active: false,
    });
  }

  await clearLastSweep();
  return lastSweep.tabs.length;
}
