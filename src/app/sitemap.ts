import type { MetadataRoute } from "next";
import { PUBLIC_PATHS, SITE_URL } from "./site";

export default function sitemap(): MetadataRoute.Sitemap {
  return PUBLIC_PATHS.map((path) => ({
    url: SITE_URL + path,
    changeFrequency: "weekly",
    priority: path === "/" ? 1 : path === "/editor" ? 0.9 : path === "/privacy" || path === "/terms" ? 0.3 : 0.6,
  }));
}
