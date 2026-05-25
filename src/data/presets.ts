/**
 * Master Presets for ScreenToClean.
 * One-click style combinations that apply background, padding, shadow,
 * rounded corners, browser frame, and aspect ratio all at once.
 */

import type { BackgroundType, BrowserFrame, AspectRatio } from '@/store/useEditorStore';

export interface MasterPreset {
  id: string;
  name: string;
  description: string;
  thumbnail: string; // CSS gradient for preview swatch
  settings: {
    backgroundType: BackgroundType;
    backgroundValue: string;
    padding: number;
    shadow: number;
    rounded: number;
    browserFrame: BrowserFrame;
    aspectRatio: AspectRatio;
  };
}

export const masterPresets: MasterPreset[] = [
  {
    id: 'twitter-dark',
    name: 'Twitter Dark',
    description: 'Optimized for X/Twitter posts',
    thumbnail: 'linear-gradient(135deg, #0f0c29 0%, #302b63 50%, #24243e 100%)',
    settings: {
      backgroundType: 'gradient',
      backgroundValue: 'linear-gradient(135deg, #0f0c29 0%, #302b63 50%, #24243e 100%)',
      padding: 64,
      shadow: 40,
      rounded: 16,
      browserFrame: 'mac',
      aspectRatio: '16/9',
    },
  },
  {
    id: 'linkedin-pro',
    name: 'LinkedIn Pro',
    description: 'Clean professional look',
    thumbnail: 'linear-gradient(135deg, #dfe6e9 0%, #b8c6db 100%)',
    settings: {
      backgroundType: 'gradient',
      backgroundValue: 'linear-gradient(135deg, #f5f7fa 0%, #c3cfe2 100%)',
      padding: 48,
      shadow: 20,
      rounded: 12,
      browserFrame: 'mac',
      aspectRatio: '16/9',
    },
  },
  {
    id: 'producthunt',
    name: 'Product Hunt',
    description: 'Eye-catching hero shot',
    thumbnail: 'linear-gradient(135deg, #845EC2 0%, #D65DB1 50%, #FF9671 100%)',
    settings: {
      backgroundType: 'gradient',
      backgroundValue: 'linear-gradient(135deg, #845EC2 0%, #D65DB1 50%, #FF9671 100%)',
      padding: 80,
      shadow: 50,
      rounded: 20,
      browserFrame: 'mac',
      aspectRatio: '16/9',
    },
  },
  {
    id: 'dribbble-pop',
    name: 'Dribbble Pop',
    description: 'Vibrant portfolio showcase',
    thumbnail: 'linear-gradient(120deg, #f093fb 0%, #f5576c 100%)',
    settings: {
      backgroundType: 'gradient',
      backgroundValue: 'linear-gradient(120deg, #f093fb 0%, #f5576c 100%)',
      padding: 96,
      shadow: 60,
      rounded: 24,
      browserFrame: 'arc',
      aspectRatio: '4/3',
    },
  },
  {
    id: 'instagram-square',
    name: 'Instagram',
    description: 'Perfect 1:1 square format',
    thumbnail: 'linear-gradient(45deg, #f09433 0%, #e6683c 25%, #dc2743 50%, #cc2366 75%, #bc1888 100%)',
    settings: {
      backgroundType: 'gradient',
      backgroundValue: 'linear-gradient(45deg, #f09433 0%, #e6683c 25%, #dc2743 50%, #cc2366 75%, #bc1888 100%)',
      padding: 64,
      shadow: 30,
      rounded: 16,
      browserFrame: 'none',
      aspectRatio: '1/1',
    },
  },
  {
    id: 'stories',
    name: 'Stories / Reels',
    description: '9:16 vertical for stories',
    thumbnail: 'linear-gradient(to bottom, #0a0015 0%, #1a0030 50%, #ff006e 100%)',
    settings: {
      backgroundType: 'gradient',
      backgroundValue: 'linear-gradient(to bottom, #0a0015 0%, #1a0030 50%, #ff006e 100%)',
      padding: 48,
      shadow: 30,
      rounded: 16,
      browserFrame: 'none',
      aspectRatio: '9/16',
    },
  },
  {
    id: 'minimalist',
    name: 'Minimalist',
    description: 'Clean, zero-distraction look',
    thumbnail: '#ffffff',
    settings: {
      backgroundType: 'solid',
      backgroundValue: '#ffffff',
      padding: 40,
      shadow: 10,
      rounded: 8,
      browserFrame: 'none',
      aspectRatio: 'auto',
    },
  },
  {
    id: 'dev-dark',
    name: 'Dev Mode',
    description: 'Dark theme for developer posts',
    thumbnail: 'linear-gradient(135deg, #0a0a0a 0%, #1a1a2e 50%, #16213e 100%)',
    settings: {
      backgroundType: 'gradient',
      backgroundValue: 'linear-gradient(135deg, #0a0a0a 0%, #1a1a2e 50%, #16213e 100%)',
      padding: 56,
      shadow: 35,
      rounded: 12,
      browserFrame: 'mac',
      aspectRatio: '16/9',
    },
  },
  {
    id: 'blog-hero',
    name: 'Blog Hero',
    description: 'Wide banner for blog headers',
    thumbnail: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
    settings: {
      backgroundType: 'gradient',
      backgroundValue: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
      padding: 72,
      shadow: 45,
      rounded: 16,
      browserFrame: 'mac',
      aspectRatio: '16/9',
    },
  },
  {
    id: 'presentation',
    name: 'Presentation',
    description: 'Clean slides for decks',
    thumbnail: 'linear-gradient(to right, #0575E6 0%, #021B79 100%)',
    settings: {
      backgroundType: 'gradient',
      backgroundValue: 'linear-gradient(to right, #0575E6 0%, #021B79 100%)',
      padding: 80,
      shadow: 30,
      rounded: 20,
      browserFrame: 'none',
      aspectRatio: '16/9',
    },
  },
];
