# ScreenToClean

ScreenToClean styles screenshots and single video clips in the browser. The app runs on Next.js App Router, React, Zustand and browser media APIs. No account is required.

## Start locally

Run `npm ci` and `npm run dev`. Visit [the editor](http://localhost:3000/editor) or [open the sample](http://localhost:3000/editor#sample).

The npm dev and build scripts copy the English OCR model, worker and WebAssembly runtime into `public/ocr`. These generated files are ignored by Git. Use the npm scripts for fresh checkouts. The Next font loader needs network access at build time to fetch Inter.

## Editing a screenshot

1. Paste an image, drop one file, or press Ctrl+O or Command+O.
2. Choose a preset or adjust the background, padding and frame. The bottom controls change the view. Double-click the canvas to recenter.
3. Choose **Crop, annotate & redact**. Draw a region or select Text and click to place it. Select a layer to rename, move, resize, duplicate, lock or delete it. The crop preserves the source.
4. For sensitive material, choose **Scan for sensitive information**. Review the numbered lines and deselect false positives. Apply the selected masks, draw missing ones manually, then choose Done. Check the final image at high zoom.
5. Name the project in the toolbar. Use Image settings to choose PNG, JPEG or supported WebP and a scale of 1×, 2× or 3×. Scaling uses the current canvas dimensions. JPEG fills transparent areas with white.
6. Share the downloaded image. For editable work, choose **Local projects** and **Save project locally** to enable autosave. Reopen the project through that folder after a reload.

Use Command or Ctrl with K for commands, Z for undo and Shift+Z for redo. Escape closes panels. History resets on media replacement.

### Moving and adjusting layers

In **Crop, annotate & redact**, choose **Pen** for freehand strokes, **Line** for connectors or **Step** for numbered markers. Press V for Select. Drag a layer to move it, or use the arrow keys for one source pixel and Shift + arrows for ten. Alt bypasses snapping. Escape cancels a drag. Drag corners to resize, or drag an endpoint for lines and arrows. Hold Shift to preserve proportions or rotate in 15° increments. Redaction rectangles stay axis-aligned.

Shift-click layers to align, distribute or group them. Grouped layers move together. Each completed gesture creates one undo step. Check the position and visibility of masks after moving layers.

**Image adjustments** rotates and flips the whole cropped composition. Brightness, contrast, saturation and opacity apply before annotations, so a solid mask stays opaque. The annotation editor and OCR use the original orientation. Reset image clears only image adjustments.

Under **Aspect ratio**, use **Custom canvas** to specify exact export dimensions instead of a scale multiplier. The frame may crop the screenshot to fill the chosen ratio. Check the preview before sharing. The editor accepts up to 16,384 pixels per side, 67,108,864 pixels in total and ratios from 1∶8 through 8∶1. Browser memory limits may be lower.

## Privacy and recovery

The editable screenshot project retains the original pixels, including masked and cropped areas. Only the flattened export applies the masks irreversibly. The local English OCR worker flags whole lines using pattern matches. It can miss secrets or flag harmless text. The scan runs on the original screenshot. No cloud OCR service is configured.

The editor stores saved screenshot projects and completed recordings in IndexedDB. Open Local projects to delete individual saved copies. An open copy stays in the tab until replaced or closed. Clearing site data removes browser storage. Storage restrictions, eviction and private browsing can prevent recovery. Keep independent downloads of important work. Unsaved screenshots, unfinished recordings and video edits do not survive a reload.

## Recording and video

On a supported desktop browser over HTTPS or localhost, select the audio source before Record Screen. The browser controls the source chooser. Audio is off by default. Choose either shared audio or a microphone. The editor cannot observe clicks across the desktop. It can use cursor samples from this page and estimate motion from decoded frames.

Scrub the timeline and set the in and out points. Add manual zoom points and adjust their strength and focus. Manual points override automatic zoom until cleared. Trim and export run in real time and are not frame accurate. Unmute to include source audio. Keep the tab visible until the download begins. The exporter chooses supported MP4 or WebM and checks the recorder output. Cancel stops the active export.

## Engineering notes

| Area | Implementation |
| --- | --- |
| Landing page | Hero uses the original SVG sample and shared gradient presets. The before and after comparison is a live CSS preview. |
| Editor | Workspace owns the panel and command state. Zustand owns the document. Viewport pan and zoom sit outside the export boundary. |
| Markup | Source coordinates keep masks aligned across aspect ratios. The same flattened media feeds both phone frames, PNG copy and image downloads. |
| Storage | The projects module stores source bytes separately from versioned settings. Autosave writes settings only. Screen recordings use the existing recordings database. |
| Video | Clip trim and manual keyframes feed the preview and videoExport. Motion analysis seeks a separate media element. |
| Testing | Playwright uses a production build on loopback port 3389 by default. Set TEST_URL to use a running instance. Screenshots go to test-results. |

## Verification

```sh
npm run lint
npx tsc --noEmit
npm run build
CHROME_CHANNEL=chrome npm test
npm test -- --browser=webkit --workers=3 --grep-invert 'two-phone|trim and manual|capture fixture'
```

Install the matching Playwright engines if necessary. The Chrome capture fixture supplies a canvas stream and an audio oscillator. It exercises MediaRecorder and decodes the export without accessing a real desktop or microphone.

| Platform | Evidence and limits |
| --- | --- |
| Chrome on macOS | Screenshot downloads, redaction pixels, local OCR, storage, playback, trim, audio fixture, mockups, accessibility scan and responsive checks. |
| Playwright WebKit on macOS | Screenshot workflows, storage, local OCR, responsive layouts, keyboard navigation and format fallback. No video export claim. This is not a Safari device test. |
| Firefox | The local test runner exited before navigation with a profile error. |
| Edge, Safari devices, Windows, Linux and lower-memory machines | Unverified. Real display and microphone permission flows still need device testing. |

## Remaining work

The [decision log](decisions.tsv) records the audit and verification sequence. Remaining priorities include spotlight and magnifier annotations, portable project backups, split and delete on the timeline, audio mixing and broader browser tests. LaunchKit, brand kits, a dedicated code renderer, captions, extension, PWA and standalone growth tools remain backlog items. No performance or export reliability target is claimed.

## License

The checkout has no root license file or package license declaration for ScreenToClean. Confirm rights with the maintainers before redistribution or commercial use. Dependencies retain their own licenses.
