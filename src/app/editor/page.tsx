import Workspace from "@/components/editor/Workspace";

export const metadata = {
  title: "Screenshot and video editor | ScreenToClean",
  description:
    "Style a screenshot or screen recording with frames, backgrounds and shadows, then export it directly from your browser.",
  alternates: { canonical: "/editor" },
};

export default function EditorPage() {
  return (
    <main className="h-dvh w-full bg-black text-white flex flex-col overflow-hidden">
      <h1 className="sr-only">Screenshot and video editor</h1>
      <Workspace />
    </main>
  );
}
