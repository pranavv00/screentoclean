// Vercel sets VERCEL_PROJECT_PRODUCTION_URL at build time, so a deploy is correct without extra configuration.
const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || (vercel ? "https://" + vercel : "http://localhost:3000")
).replace(/\/+$/, "");
export const SITE_NAME = "ScreenToClean";
export const SITE_DESCRIPTION =
  "Turn screenshots, screen recordings and code into polished product visuals in your browser. Backgrounds, browser frames, device mockups, annotations and redaction. Free, no account, nothing uploaded.";
import { useCases } from "@/components/landing/useCases";

export const PUBLIC_PATHS = ["/", "/editor", "/privacy", "/terms", "/changelog", ...useCases.map(({ slug }) => "/" + slug)];
