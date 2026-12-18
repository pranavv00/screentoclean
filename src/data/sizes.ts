import type { AspectRatio } from "@/store/useEditorStore";

export const socialSizes: { name: string; ratio: AspectRatio }[] = [
  { name: "X / Twitter post", ratio: "custom:1600/900" },
  { name: "X header", ratio: "custom:1500/500" },
  { name: "Open Graph", ratio: "custom:1200/630" },
  { name: "LinkedIn post", ratio: "custom:1200/627" },
  { name: "Instagram post", ratio: "custom:1080/1080" },
  { name: "Instagram story", ratio: "custom:1080/1920" },
  { name: "YouTube thumbnail", ratio: "custom:1280/720" },
  { name: "Product Hunt gallery", ratio: "custom:1270/760" },
  { name: "Dribbble shot", ratio: "custom:1600/1200" },
];
