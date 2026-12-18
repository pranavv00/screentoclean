import type { Metadata } from "next";
import { SITE_NAME } from "../site";

export const metadata: Metadata = {
  title: { default: SITE_NAME, template: "%s | " + SITE_NAME },
};

export default function SiteLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
