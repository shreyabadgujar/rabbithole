const EXACT_OR_SUBDOMAIN_EXCLUDED_HOSTS = [
  "localhost",
  "127.0.0.1",
  "[::1]",
  "mail.google.com",
  "calendar.google.com",
  // Common auth & identity providers
  "accounts.google.com",
  "login.microsoftonline.com",
  "login.live.com",
  "appleid.apple.com",
  "auth0.com",
  "okta.com",
  "oktapreview.com",
  "duosecurity.com",
  "1password.com",
  "bitwarden.com",
  // Common banking, payments & brokerage domains
  "chase.com",
  "bankofamerica.com",
  "wellsfargo.com",
  "citibank.com",
  "citi.com",
  "capitalone.com",
  "americanexpress.com",
  "discover.com",
  "usbank.com",
  "pnc.com",
  "tdbank.com",
  "ally.com",
  "hsbc.com",
  "barclays.co.uk",
  "lloydsbank.co.uk",
  "monzo.com",
  "revolut.com",
  "wise.com",
  "paypal.com",
  "venmo.com",
  "stripe.com",
  "mercury.com",
  "brex.com",
  "fidelity.com",
  "schwab.com",
  "vanguard.com",
  "robinhood.com",
  "coinbase.com",
  "hdfcbank.com",
  "icicibank.com",
  "sbi.co.in",
  "onlinesbi.sbi",
  "axisbank.com",
  "kotak.com",
] as const;

const AUTH_HOST_PREFIXES = ["auth.", "login.", "signin.", "sso.", "oauth."] as const;

const BANKING_OR_AUTH_PATH_PATTERN = /^\/(login|signin|sign-in|oauth|sso|auth)(\/|$)/i;

export function getExclusionReason(rawUrl: string | undefined): string | null {
  if (!rawUrl) return null;

  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return null;
  }

  const hostname = parsed.hostname.toLowerCase();

  if (
    hostname === "localhost" ||
    hostname.endsWith(".localhost") ||
    hostname === "127.0.0.1" ||
    hostname === "[::1]"
  ) {
    return "Localhost";
  }

  for (const host of EXACT_OR_SUBDOMAIN_EXCLUDED_HOSTS) {
    if (hostname === host || hostname.endsWith(`.${host}`)) {
      if (host === "mail.google.com" || host === "calendar.google.com") {
        return "Workspace";
      }
      return "Banking / Auth";
    }
  }

  if (
    AUTH_HOST_PREFIXES.some((prefix) => hostname.startsWith(prefix)) ||
    BANKING_OR_AUTH_PATH_PATTERN.test(parsed.pathname)
  ) {
    return "Auth";
  }

  if (/(^|\.)(bank|banking|netbanking)\./i.test(hostname) || hostname.endsWith(".bank")) {
    return "Banking";
  }

  return null;
}

export function isDefaultExcludedUrl(rawUrl: string | undefined): boolean {
  return getExclusionReason(rawUrl) !== null;
}
