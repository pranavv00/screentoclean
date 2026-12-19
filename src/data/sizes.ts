import type { AspectRatio } from "@/store/useEditorStore";

export type Size = { name: string; ratio: AspectRatio };

/** Every exact output size the editor offers, by where it is published. */
export const sizeGroups: { group: "Social" | "App Store" | "Google Play" | "Web"; sizes: Size[] }[] = [
  {
    group: "Social",
    sizes: [
      { name: "X / Twitter post", ratio: "custom:1600/900" },
      { name: "X header", ratio: "custom:1500/500" },
      { name: "Open Graph", ratio: "custom:1200/630" },
      { name: "LinkedIn post", ratio: "custom:1200/627" },
      { name: "Instagram post", ratio: "custom:1080/1080" },
      { name: "Instagram story", ratio: "custom:1080/1920" },
      { name: "YouTube thumbnail", ratio: "custom:1280/720" },
      { name: "Product Hunt gallery", ratio: "custom:1270/760" },
      { name: "Dribbble shot", ratio: "custom:1600/1200" },
    ],
  },
  {
    group: "App Store",
    sizes: [
      { name: "iPhone 6.9\"", ratio: "custom:1290/2796" },
      { name: "iPhone 6.5\"", ratio: "custom:1242/2688" },
      { name: "iPad 13\"", ratio: "custom:2064/2752" },
      { name: "Mac App Store", ratio: "custom:2880/1800" },
    ],
  },
  {
    group: "Google Play",
    sizes: [
      { name: "Google Play phone", ratio: "custom:1080/1920" },
      { name: "Google Play feature graphic", ratio: "custom:1024/500" },
    ],
  },
  {
    group: "Web",
    sizes: [
      { name: "Chrome Web Store", ratio: "custom:1280/800" },
      { name: "GitHub social preview", ratio: "custom:1280/640" },
      { name: "LinkedIn banner", ratio: "custom:1584/396" },
      { name: "YouTube banner", ratio: "custom:2560/1440" },
    ],
  },
];

export const socialSizes = sizeGroups[0].sizes;
export const allSizes = sizeGroups.flatMap(({ sizes }) => sizes);
