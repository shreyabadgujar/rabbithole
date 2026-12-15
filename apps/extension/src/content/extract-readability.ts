import { Readability } from "@mozilla/readability";

export interface ExtractedPageContent {
  title: string;
  extractedText: string;
  excerpt: string | null;
  byline: string | null;
  siteName: string | null;
  wordCount: number;
}

declare global {
  var __rabbitholeExtractArticle: (() => ExtractedPageContent) | undefined;
}

function normalizeWhitespace(input: string): string {
  return input.replace(/\s+/g, " ").trim();
}

function countWords(text: string): number {
  if (!text) return 0;
  return text.split(/\s+/).filter(Boolean).length;
}

globalThis.__rabbitholeExtractArticle = (): ExtractedPageContent => {
  const MAX_CHARS = 100_000;
  const fallbackTitle = document.title?.trim() || window.location.href;

  try {
    const clonedDoc = document.cloneNode(true) as Document;
    const reader = new Readability(clonedDoc);
    const article = reader.parse();

    if (article && article.textContent) {
      const cleaned = normalizeWhitespace(article.textContent).slice(
        0,
        MAX_CHARS
      );
      const excerptSource = article.excerpt?.trim() || cleaned.slice(0, 280);
      return {
        title: article.title?.trim() || fallbackTitle,
        extractedText: cleaned,
        excerpt: excerptSource ? excerptSource.slice(0, 500) : null,
        byline: article.byline?.trim() || null,
        siteName: article.siteName?.trim() || null,
        wordCount: countWords(cleaned),
      };
    }
  } catch {
    // Fall through to body text extraction when Readability cannot parse a page
  }

  const rawBody = document.body?.innerText ?? "";
  const cleanedFallback = normalizeWhitespace(rawBody).slice(0, MAX_CHARS);

  return {
    title: fallbackTitle,
    extractedText: cleanedFallback || fallbackTitle,
    excerpt: cleanedFallback ? cleanedFallback.slice(0, 280) : null,
    byline: null,
    siteName: null,
    wordCount: countWords(cleanedFallback),
  };
};
