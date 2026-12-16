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

export async function getNonSystemTabs(): Promise<chrome.tabs.Tab[]> {
  const windowTabs = await chrome.tabs.query({ currentWindow: true });
  return windowTabs.filter(
    (tab) => typeof tab.id === "number" && isSweepableUrl(tab.url)
  );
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

export async function sweepSelectedTabs(
  selectedTabs: chrome.tabs.Tab[],
  settings: ExtensionSettings
): Promise<IngestSpiralResponse> {
  const validTabs = selectedTabs.filter(
    (tab) => typeof tab.id === "number" && isSweepableUrl(tab.url)
  );

  if (validTabs.length === 0) {
    throw new Error("Select at least one HTTP/HTTPS tab to sweep.");
  }

  const allWindowTabs = await chrome.tabs.query({ currentWindow: true });

  const extractedTabs = await Promise.all(
    validTabs.map((tab, index) => extractTabContent(tab, index))
  );

  const payload: IngestSpiralRequest = {
    source: "extension",
    windowId: validTabs[0]?.windowId,
    sweptAt: new Date().toISOString(),
    tabs: extractedTabs,
  };

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (settings.apiKey) {
    headers.Authorization = `Bearer ${settings.apiKey}`;
    headers["x-api-key"] = settings.apiKey;
  }

  const ingestUrl = `${settings.apiBaseUrl}/api/ingest`;
  let response: Response;
  try {
    response = await fetch(ingestUrl, {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
    });
  } catch (err) {
    const reason = err instanceof Error ? err.message : String(err);
    throw new Error(
      `Network error calling ${ingestUrl}: ${reason}. Verify the Next.js server is running and reachable.`
    );
  }

  if (!response.ok) {
    const rawText = await response.text().catch(() => "");
    let detail = rawText.trim();
    try {
      const parsed = JSON.parse(rawText) as {
        error?: string;
        issues?: unknown;
      };
      if (parsed.error) {
        detail = parsed.issues
          ? `${parsed.error}: ${JSON.stringify(parsed.issues)}`
          : parsed.error;
      }
    } catch {
      // Keep raw response text if not JSON
    }

    throw new Error(
      `HTTP ${response.status}${response.statusText ? ` ${response.statusText}` : ""}${detail ? ` — ${detail.slice(0, 240)}` : ""}`
    );
  }

  const data = (await response.json()) as IngestSpiralResponse;

  if (settings.closeTabsOnSweep) {
    const undoRecord: LastSweepRecord = {
      spiralId: data.spiralId,
      sweptAt: payload.sweptAt ?? data.createdAt,
      tabs: validTabs.map((tab) => ({
        url: tab.url!,
        title: tab.title ?? tab.url!,
        pinned: Boolean(tab.pinned),
      })),
    };
    await saveLastSweep(undoRecord);

    const tabIdsToClose = validTabs
      .map((t) => t.id)
      .filter((id): id is number => typeof id === "number");

    if (tabIdsToClose.length >= allWindowTabs.length) {
      await chrome.tabs.create({ url: settings.apiBaseUrl, active: true });
    }

    if (tabIdsToClose.length > 0) {
      await chrome.tabs.remove(tabIdsToClose);
    }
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
