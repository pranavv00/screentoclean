"use client";

import { useEditorStore } from "@/store/useEditorStore";
import LeftSidebar from "@/components/editor/LeftSidebar";
import RightSidebar from "@/components/editor/RightSidebar";
import CanvasArea from "@/components/editor/CanvasArea";
import Topbar from "@/components/editor/Topbar";

export default function EditorPage() {
  return (
    <div className="h-screen w-full bg-black text-white flex flex-col overflow-hidden">
      <Topbar />
      <div className="flex-1 flex overflow-hidden">
        <LeftSidebar />
        <CanvasArea />
        <RightSidebar />
      </div>
    </div>
  );
}
