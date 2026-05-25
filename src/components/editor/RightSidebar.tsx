"use client";

import { useEditorStore } from "@/store/useEditorStore";
import { backgroundPresets, backgroundCategories, type BackgroundCategory } from "@/data/backgrounds";
import { masterPresets } from "@/data/presets";
import { useState } from "react";
import { Sparkles, Check } from "lucide-react";

export default function RightSidebar() {
  const {
    backgroundType, setBackgroundType, backgroundValue, setBackgroundValue,
    activePresetId, setActivePresetId, applyPreset
  } = useEditorStore();

  const [activeCategory, setActiveCategory] = useState<BackgroundCategory>('all');
  const [activeTab, setActiveTab] = useState<'backgrounds' | 'presets'>('backgrounds');

  const filteredBackgrounds = activeCategory === 'all'
    ? backgroundPresets
    : backgroundPresets.filter(bg => bg.category === activeCategory);

  const handleApplyPreset = (preset: typeof masterPresets[0]) => {
    setActivePresetId(preset.id);
    applyPreset(preset.settings);
  };

  return (
    <aside className="w-72 bg-[#0a0a0a] border-l border-white/10 flex flex-col shrink-0 h-full overflow-y-auto z-10">
      {/* Tab Switcher */}
      <div className="p-3 border-b border-white/5">
        <div className="flex bg-white/5 p-1 rounded-lg">
          <button
            onClick={() => setActiveTab('backgrounds')}
            className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors ${activeTab === 'backgrounds' ? "bg-white/20 text-white" : "text-white/50 hover:text-white/80"
              }`}
          >
            Backgrounds
          </button>
          <button
            onClick={() => setActiveTab('presets')}
            className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors flex items-center justify-center gap-1.5 ${activeTab === 'presets' ? "bg-white/20 text-white" : "text-white/50 hover:text-white/80"
              }`}
          >
            <Sparkles className="w-3 h-3" />
            Presets
          </button>
        </div>
      </div>

      {activeTab === 'backgrounds' && (
        <div className="flex flex-col flex-1 overflow-hidden">
          {/* Background Type Selector */}
          <div className="p-4 pb-0">
            <div className="flex bg-white/5 p-1 rounded-lg mb-4">
              {(['gradient', 'solid', 'transparent'] as const).map(type => (
                <button
                  key={type}
                  onClick={() => setBackgroundType(type)}
                  className={`flex-1 py-1.5 text-xs font-medium rounded-md capitalize transition-colors ${backgroundType === type ? "bg-white/20 text-white" : "text-white/50 hover:text-white/80"
                    }`}
                >
                  {type}
                </button>
              ))}
            </div>
          </div>

          {backgroundType === 'gradient' && (
            <div className="flex flex-col flex-1 overflow-hidden">
              <div className="px-4 pb-3">
                <div className="flex flex-wrap gap-1.5 pb-1">
                  {backgroundCategories.map(cat => (
                    <button
                      key={cat.id}
                      onClick={() => setActiveCategory(cat.id)}
                      className={`whitespace-nowrap px-3 py-1.5 text-[11px] font-medium rounded-full transition-all duration-200 ${activeCategory === cat.id
                          ? "bg-white text-black shadow-sm"
                          : "bg-white/5 text-white/50 hover:text-white/90 hover:bg-white/10"
                        }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Gradient Grid */}
              <div className="flex-1 overflow-y-auto px-4 pb-4">
                <div className="grid grid-cols-2 gap-2.5">
                  {filteredBackgrounds.map((bg) => (
                    <button
                      key={bg.id}
                      onClick={() => setBackgroundValue(bg.value)}
                      className={`group relative h-16 rounded-xl border-2 transition-all hover:scale-105 ${backgroundValue === bg.value ? "border-white shadow-[0_0_12px_rgba(255,255,255,0.2)]" : "border-transparent hover:border-white/20"
                        }`}
                      style={{ background: bg.value }}
                      title={bg.name}
                    >
                      <span className="absolute bottom-1 left-1.5 text-[9px] font-medium text-white/0 group-hover:text-white/90 transition-colors drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]">
                        {bg.name}
                      </span>
                      {backgroundValue === bg.value && (
                        <div className="absolute top-1 right-1 w-4 h-4 bg-white rounded-full flex items-center justify-center">
                          <Check className="w-2.5 h-2.5 text-black" />
                        </div>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {backgroundType === 'solid' && (
            <div className="p-4">
              <input
                type="color"
                value={backgroundValue.startsWith('#') ? backgroundValue : "#000000"}
                onChange={(e) => setBackgroundValue(e.target.value)}
                className="w-full h-10 rounded cursor-pointer border-none bg-transparent"
              />
              {/* Quick solid colors */}
              <div className="grid grid-cols-6 gap-2 mt-4">
                {['#000000', '#1a1a2e', '#2d3436', '#636e72', '#b2bec3', '#dfe6e9', '#ffffff', '#ff6b6b', '#feca57', '#48dbfb', '#ff9ff3', '#54a0ff'].map(color => (
                  <button
                    key={color}
                    onClick={() => setBackgroundValue(color)}
                    className={`w-full aspect-square rounded-lg border-2 transition-all hover:scale-110 ${backgroundValue === color ? 'border-white' : 'border-transparent'
                      }`}
                    style={{ background: color }}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {activeTab === 'presets' && (
        <div className="flex-1 overflow-y-auto p-4">
          <p className="text-xs text-white/40 mb-4">One-click styles optimized for different platforms and use cases.</p>
          <div className="flex flex-col gap-2.5">
            {masterPresets.map((preset) => (
              <button
                key={preset.id}
                onClick={() => handleApplyPreset(preset)}
                className={`relative flex items-start gap-3 p-3 rounded-xl border transition-all text-left group ${activePresetId === preset.id
                    ? "bg-white/10 border-white/25 shadow-[0_0_15px_rgba(255,255,255,0.08)]"
                    : "bg-transparent border-white/5 hover:bg-white/5 hover:border-white/15"
                  }`}
              >
                {/* Thumbnail swatch */}
                <div
                  className="w-10 h-10 rounded-lg shrink-0 shadow-inner border border-white/10"
                  style={{ background: preset.thumbnail }}
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-white/90">{preset.name}</span>
                    {activePresetId === preset.id && (
                      <div className="w-4 h-4 bg-white rounded-full flex items-center justify-center">
                        <Check className="w-2.5 h-2.5 text-black" />
                      </div>
                    )}
                  </div>
                  <p className="text-[10px] text-white/40 mt-0.5 leading-tight">{preset.description}</p>
                  <div className="flex items-center gap-1.5 mt-1.5">
                    <span className="text-[9px] text-white/25 bg-white/5 px-1.5 py-0.5 rounded">
                      {preset.settings.aspectRatio === 'auto' ? 'Auto' : preset.settings.aspectRatio.replace('/', ':')}
                    </span>
                    <span className="text-[9px] text-white/25 bg-white/5 px-1.5 py-0.5 rounded">
                      {preset.settings.browserFrame}
                    </span>
                    <span className="text-[9px] text-white/25 bg-white/5 px-1.5 py-0.5 rounded">
                      {preset.settings.padding}px
                    </span>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </aside>
  );
}
