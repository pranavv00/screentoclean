import type { MetadataRoute } from "next";
import { SITE_DESCRIPTION, SITE_NAME } from "./site";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: SITE_NAME + ": screenshot and screen recording editor",
    short_name: SITE_NAME,
    description: SITE_DESCRIPTION,
    id: "/editor",
    start_url: "/editor",
    scope: "/",
    display: "standalone",
    background_color: "#0d0d12",
    theme_color: "#6746e8",
    categories: ["productivity", "graphics", "developer"],
    icons: [
      { src: "/icon/192", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon/512", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon/512", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
