import type { MetadataRoute } from "next";
import { SITE_DESCRIPTION, SITE_NAME } from "./site";

const IMAGE_TYPES = {
  "image/png": [".png"],
  "image/jpeg": [".jpg", ".jpeg"],
  "image/webp": [".webp"],
  "image/gif": [".gif"],
  "image/avif": [".avif"],
  "image/bmp": [".bmp"],
};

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
    file_handlers: [{ action: "/editor", accept: IMAGE_TYPES }],
    launch_handler: { client_mode: "focus-existing" },
    share_target: {
      action: "/share-target",
      method: "POST",
      enctype: "multipart/form-data",
      params: { files: [{ name: "media", accept: Object.keys(IMAGE_TYPES) }] },
    },
    shortcuts: [
      {
        name: "New from clipboard",
        short_name: "Open editor",
        description: "Open the editor, then paste a screenshot",
        url: "/editor",
      },
      { name: "Open sample", description: "Open the sample project", url: "/editor#sample" },
    ],
  };
}
