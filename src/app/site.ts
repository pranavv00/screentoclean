export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/+$/, "");
export const SITE_NAME = "ScreenToClean";
export const SITE_DESCRIPTION =
  "Turn screenshots, screen recordings and code into polished product visuals in your browser. Backgrounds, browser frames, device mockups, annotations and redaction. Free, no account, nothing uploaded.";
export const PUBLIC_PATHS = ["/", "/editor", "/privacy", "/terms"] as const;
