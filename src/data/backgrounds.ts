/**
 * Curated background collection for ScreenToClean.
 * 40+ hand-picked gradients organized by mood/category.
 */

export interface BackgroundPreset {
  id: string;
  name: string;
  value: string;
  category: BackgroundCategory;
}

export type BackgroundCategory = 
  | 'all'
  | 'sunset' 
  | 'ocean' 
  | 'aurora' 
  | 'neon' 
  | 'pastel' 
  | 'dark' 
  | 'mesh' 
  | 'nature'
  | 'minimal';

export const backgroundCategories: { id: BackgroundCategory; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'sunset', label: 'Sunset' },
  { id: 'ocean', label: 'Ocean' },
  { id: 'aurora', label: 'Aurora' },
  { id: 'neon', label: 'Neon' },
  { id: 'pastel', label: 'Pastel' },
  { id: 'dark', label: 'Dark' },
  { id: 'mesh', label: 'Mesh' },
  { id: 'nature', label: 'Nature' },
  { id: 'minimal', label: 'Minimal' },
];

export const backgroundPresets: BackgroundPreset[] = [
  // ── Sunset ──────────────────────────────────
  { id: 's1', name: 'Golden Hour', value: 'linear-gradient(135deg, #845EC2 0%, #D65DB1 50%, #FF9671 100%)', category: 'sunset' },
  { id: 's2', name: 'Warm Flame', value: 'linear-gradient(45deg, #ff9a9e 0%, #fad0c4 99%, #fad0c4 100%)', category: 'sunset' },
  { id: 's3', name: 'Desert Dusk', value: 'linear-gradient(to right, #fa709a 0%, #fee140 100%)', category: 'sunset' },
  { id: 's4', name: 'Peach Sky', value: 'linear-gradient(to top, #fbc2eb 0%, #a6c1ee 100%)', category: 'sunset' },
  { id: 's5', name: 'Burning Orange', value: 'linear-gradient(to right, #f83600 0%, #f9d423 100%)', category: 'sunset' },

  // ── Ocean ───────────────────────────────────
  { id: 'o1', name: 'Deep Sea', value: 'linear-gradient(to right, #4facfe 0%, #00f2fe 100%)', category: 'ocean' },
  { id: 'o2', name: 'Pacific Blue', value: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', category: 'ocean' },
  { id: 'o3', name: 'Coastal Breeze', value: 'linear-gradient(120deg, #89f7fe 0%, #66a6ff 100%)', category: 'ocean' },
  { id: 'o4', name: 'Tidal Wave', value: 'linear-gradient(to right, #0575E6 0%, #021B79 100%)', category: 'ocean' },
  { id: 'o5', name: 'Arctic Frost', value: 'linear-gradient(to bottom, #dfe6e9 0%, #a4b0be 50%, #74b9ff 100%)', category: 'ocean' },

  // ── Aurora ──────────────────────────────────
  { id: 'a1', name: 'Northern Lights', value: 'linear-gradient(135deg, #0c0c1d 0%, #1a1a4e 25%, #2d5f8a 50%, #5cc9a7 75%, #a8eb12 100%)', category: 'aurora' },
  { id: 'a2', name: 'Cosmic', value: 'linear-gradient(to right, #6a11cb 0%, #2575fc 100%)', category: 'aurora' },
  { id: 'a3', name: 'Galaxy', value: 'linear-gradient(135deg, #0F2027 0%, #203A43 50%, #2C5364 100%)', category: 'aurora' },
  { id: 'a4', name: 'Nebula', value: 'linear-gradient(to right, #4e54c8 0%, #8f94fb 100%)', category: 'aurora' },
  { id: 'a5', name: 'Starfield', value: 'linear-gradient(135deg, #090909 0%, #1a0533 50%, #3a0d72 100%)', category: 'aurora' },

  // ── Neon ────────────────────────────────────
  { id: 'n1', name: 'Cyber Pink', value: 'linear-gradient(120deg, #f093fb 0%, #f5576c 100%)', category: 'neon' },
  { id: 'n2', name: 'Electric Violet', value: 'linear-gradient(to right, #a855f7 0%, #ec4899 100%)', category: 'neon' },
  { id: 'n3', name: 'Laser Lime', value: 'linear-gradient(to right, #43e97b 0%, #38f9d7 100%)', category: 'neon' },
  { id: 'n4', name: 'Neon Glow', value: 'linear-gradient(135deg, #12c2e9 0%, #c471ed 50%, #f64f59 100%)', category: 'neon' },
  { id: 'n5', name: 'Synthwave', value: 'linear-gradient(to bottom, #0a0015 0%, #1a0030 30%, #ff006e 70%, #ff6b9d 100%)', category: 'neon' },

  // ── Pastel ──────────────────────────────────
  { id: 'p1', name: 'Cotton Candy', value: 'linear-gradient(to right, #ee9ca7 0%, #ffdde1 100%)', category: 'pastel' },
  { id: 'p2', name: 'Lavender Dream', value: 'linear-gradient(135deg, #c3cfe2 0%, #f5f7fa 100%)', category: 'pastel' },
  { id: 'p3', name: 'Soft Mint', value: 'linear-gradient(to top, #d4fc79 0%, #96e6a1 100%)', category: 'pastel' },
  { id: 'p4', name: 'Baby Blue', value: 'linear-gradient(120deg, #a1c4fd 0%, #c2e9fb 100%)', category: 'pastel' },
  { id: 'p5', name: 'Blossom', value: 'linear-gradient(to right, #ffecd2 0%, #fcb69f 100%)', category: 'pastel' },

  // ── Dark ────────────────────────────────────
  { id: 'd1', name: 'Obsidian', value: 'linear-gradient(135deg, #222222 0%, #000000 100%)', category: 'dark' },
  { id: 'd2', name: 'Midnight', value: 'linear-gradient(to bottom, #0f0c29 0%, #302b63 50%, #24243e 100%)', category: 'dark' },
  { id: 'd3', name: 'Charcoal', value: 'linear-gradient(135deg, #1a1a2e 0%, #16213e 50%, #0f3460 100%)', category: 'dark' },
  { id: 'd4', name: 'Void', value: 'linear-gradient(to bottom, #000000 0%, #0a0a0a 50%, #111111 100%)', category: 'dark' },
  { id: 'd5', name: 'Dark Matter', value: 'linear-gradient(135deg, #232526 0%, #414345 100%)', category: 'dark' },

  // ── Mesh (multi-stop radial-style) ──────────
  { id: 'm1', name: 'Morpheus', value: 'linear-gradient(135deg, #30cfd0 0%, #330867 100%)', category: 'mesh' },
  { id: 'm2', name: 'Crystalline', value: 'linear-gradient(135deg, #fdfcfb 0%, #e2d1c3 100%)', category: 'mesh' },
  { id: 'm3', name: 'Iridescent', value: 'linear-gradient(135deg, #a18cd1 0%, #fbc2eb 25%, #a6c1ee 50%, #fbc2eb 75%, #a18cd1 100%)', category: 'mesh' },
  { id: 'm4', name: 'Holographic', value: 'linear-gradient(135deg, #f5f7fa 0%, #b8c6db 15%, #f5f7fa 30%, #c3cfe2 50%, #f5f7fa 70%, #b8c6db 85%, #f5f7fa 100%)', category: 'mesh' },
  { id: 'm5', name: 'Prism', value: 'linear-gradient(135deg, #ff0000 0%, #ff7700 14%, #ffff00 28%, #00ff00 42%, #0000ff 57%, #4b0082 71%, #8f00ff 85%, #ff0000 100%)', category: 'mesh' },

  // ── Nature ──────────────────────────────────
  { id: 'na1', name: 'Forest', value: 'linear-gradient(to top, #0ba360 0%, #3cba92 100%)', category: 'nature' },
  { id: 'na2', name: 'Spring Meadow', value: 'linear-gradient(to right, #11998e 0%, #38ef7d 100%)', category: 'nature' },
  { id: 'na3', name: 'Autumn Leaves', value: 'linear-gradient(to right, #f12711 0%, #f5af19 100%)', category: 'nature' },
  { id: 'na4', name: 'Winter Fog', value: 'linear-gradient(135deg, #e6ddd4 0%, #c9c0b8 50%, #b8afa5 100%)', category: 'nature' },
  { id: 'na5', name: 'Cherry Blossom', value: 'linear-gradient(135deg, #fce4ec 0%, #f8bbd0 50%, #f48fb1 100%)', category: 'nature' },

  // ── Studio (2026 additions) ─────────────────
  { id: 'st1', name: 'Peach Fuzz', value: 'linear-gradient(135deg, #ffd3a5 0%, #fd6585 100%)', category: 'sunset' },
  { id: 'st2', name: 'Lagoon', value: 'linear-gradient(160deg, #0093e9 0%, #80d0c7 100%)', category: 'ocean' },
  { id: 'st3', name: 'Deep Sea', value: 'linear-gradient(135deg, #1e3c72 0%, #2a5298 100%)', category: 'ocean' },
  { id: 'st4', name: 'Borealis', value: 'linear-gradient(120deg, #43e97b 0%, #38f9d7 50%, #4facfe 100%)', category: 'aurora' },
  { id: 'st5', name: 'Violet Dusk', value: 'linear-gradient(135deg, #6a11cb 0%, #2575fc 100%)', category: 'aurora' },
  { id: 'st6', name: 'Cyber Lime', value: 'linear-gradient(135deg, #0f0f0f 0%, #1f4037 50%, #99f2c8 100%)', category: 'neon' },
  { id: 'st7', name: 'Hot Pink', value: 'linear-gradient(135deg, #f72585 0%, #7209b7 100%)', category: 'neon' },
  { id: 'st8', name: 'Lavender Milk', value: 'linear-gradient(135deg, #e0c3fc 0%, #8ec5fc 100%)', category: 'pastel' },
  { id: 'st9', name: 'Mint Cream', value: 'linear-gradient(135deg, #d4fc79 0%, #96e6a1 100%)', category: 'pastel' },
  { id: 'st10', name: 'Cotton Candy', value: 'linear-gradient(135deg, #fbc2eb 0%, #a6c1ee 100%)', category: 'pastel' },
  { id: 'st11', name: 'Graphite', value: 'linear-gradient(135deg, #232526 0%, #414345 100%)', category: 'dark' },
  { id: 'st12', name: 'Midnight Ink', value: 'linear-gradient(180deg, #0f2027 0%, #203a43 50%, #2c5364 100%)', category: 'dark' },
  { id: 'st13', name: 'Ember', value: 'linear-gradient(135deg, #200122 0%, #6f0000 100%)', category: 'dark' },
  { id: 'st14', name: 'Desert Sand', value: 'linear-gradient(135deg, #f6d365 0%, #fda085 100%)', category: 'nature' },

  // ── Minimal ─────────────────────────────────
  { id: 'mi1', name: 'Pure White', value: '#ffffff', category: 'minimal' },
  { id: 'mi2', name: 'Snow', value: '#f8f9fa', category: 'minimal' },
  { id: 'mi3', name: 'Warm Gray', value: '#e8e6e1', category: 'minimal' },
  { id: 'mi4', name: 'Cool Gray', value: '#dfe6e9', category: 'minimal' },
  { id: 'mi5', name: 'Slate', value: '#2d3436', category: 'minimal' },
];
