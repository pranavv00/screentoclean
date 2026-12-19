import { socialSizes } from "@/data/sizes";

export type UseCase = {
  slug: string;
  /** Short name for lists and breadcrumbs. */
  name: string;
  title: string;
  description: string;
  h1: string;
  lead: string;
  /** Editor deep link, see `parseIntent` in src/lib/intent.ts. */
  cta: { href: `/editor${"" | `#${string}`}`; text: string };
  steps: { title: string; body: string }[];
  limits: string[];
  faqs: { question: string; answer: string }[];
  image: { src: string; width: number; height: number; alt: string };
  related: string[];
};

const sizeList = socialSizes.map(({ name, ratio }) => name + " " + ratio.replace("custom:", "").replace("/", "×")).join(", ");

export const useCases: UseCase[] = [
  {
    slug: "screenshot-beautifier",
    name: "Screenshot beautifier",
    title: "Screenshot beautifier: backgrounds, frames and shadows",
    description: "Put a screenshot on a gradient or solid background, add padding, a shadow and a browser frame, then export PNG, JPEG or WebP. Free, runs in your browser.",
    h1: "Make a screenshot presentable",
    lead: "Paste a screenshot and it lands on a background with padding, rounded corners and a shadow. Change one value at a time until it looks right, then copy it into the post.",
    cta: { href: "/editor#sample", text: "Try it on the sample" },
    steps: [
      { title: "Paste or drop the screenshot.", body: "⌘V pastes from the clipboard. ⌘O opens a file." },
      { title: "Pick a preset.", body: "Presets set the background, padding, shadow and roundness together. Shuffle style picks a random combination." },
      { title: "Adjust the layout.", body: "Padding, Shadow Blur and Roundness take typed numbers. Browser frame adds a macOS, Windows or Arc title bar, with light versions of the first two." },
      { title: "Export or copy.", body: "Export downloads the image. The copy button puts a PNG on the clipboard." },
    ],
    limits: [
      "JPEG has no transparency, so transparent areas export as white.",
      "Nothing is saved until you choose Save project locally in Local projects.",
      "Chrome on macOS is the tested browser. Other browsers are less covered.",
    ],
    faqs: [
      { question: "Does it add a watermark?", answer: "No. A watermark only appears if you type one in the Watermark section yourself." },
      { question: "Which formats can I export?", answer: "PNG, JPEG and WebP where the browser supports it, at 1×, 2× or 3× scale, or at an exact canvas size." },
    ],
    image: { src: "/use-cases/screenshot-beautifier.png", width: 880, height: 546, alt: "The sample code editor screenshot on a purple to orange gradient with padding, rounded corners and a soft shadow" },
    related: ["social-media-screenshot-sizes", "device-mockup-generator", "annotate-screenshot"],
  },
  {
    slug: "blur-screenshot",
    name: "Blur or redact a screenshot",
    title: "Blur, pixelate or redact text in a screenshot",
    description: "Hide emails, names and keys in a screenshot with blur, pixelate or solid redaction. A local OCR scan flags likely sensitive lines. Nothing is uploaded.",
    h1: "Hide private text in a screenshot",
    lead: "Blur and pixelate soften what is behind them. Redact covers it with solid black, which is what you want for passwords, tokens and anything you would regret sharing.",
    cta: { href: "/editor#sample&tool=Blur", text: "Blur part of the sample" },
    steps: [
      { title: "Open Crop, annotate & redact.", body: "It is in the left panel once a screenshot is loaded." },
      { title: "Pick the tool.", body: "Press B for Blur or X for Pixelate, or choose Redact from the toolbar. Drag over the area to cover." },
      { title: "Run the scan.", body: "Scan for sensitive information reads the screenshot with an English OCR model in your browser and lists the lines it flags. Deselect false positives, then Redact selected." },
      { title: "Check and export.", body: "Choose Done, zoom in on the preview, and export. The exported file contains only the covered pixels." },
    ],
    limits: [
      "Blur and pixelate are not safe for large text or secrets. Use Redact for passwords and keys.",
      "The scan matches patterns line by line. It can miss things and flag harmless text, so read every result.",
      "A saved editable project keeps the original pixels. Only the exported image is redacted.",
    ],
    faqs: [
      { question: "Is the screenshot sent anywhere for OCR?", answer: "No. The OCR model, its worker and the WebAssembly runtime are served with the site and run in your tab. No cloud OCR service is configured." },
      { question: "Why not just blur everything?", answer: "Large blurred text can sometimes be guessed back. A solid Redact mask leaves nothing to recover in the export." },
      { question: "Does the scan work on other languages?", answer: "It uses an English model, so expect it to miss text in other scripts. Draw masks by hand there." },
    ],
    image: { src: "/use-cases/blur-screenshot.png", width: 1440, height: 900, alt: "Annotation editor with a pixelated region over part of the sample screenshot" },
    related: ["annotate-screenshot", "screenshot-beautifier"],
  },
  {
    slug: "annotate-screenshot",
    name: "Annotate a screenshot",
    title: "Annotate a screenshot: arrows, boxes, steps and spotlight",
    description: "Add arrows, boxes, text, numbered steps, highlights, a spotlight or a magnifier to a screenshot in your browser. Keyboard shortcuts for every main tool.",
    h1: "Point at the thing in a screenshot",
    lead: "Bug reports and docs read faster when the screenshot shows where to look. Draw an arrow, number the steps, or dim everything except the button that matters.",
    cta: { href: "/editor#sample&tool=Arrow", text: "Annotate the sample" },
    steps: [
      { title: "Open Crop, annotate & redact.", body: "The screenshot opens in the annotation editor with the tools along the top." },
      { title: "Draw.", body: "Arrow, Box, Ellipse, Highlight, Pen and Line are drag-to-draw. Text, Step, Emoji (E) and Callout (N) are click-to-place." },
      { title: "Focus attention.", body: "S draws a spotlight that dims the rest of the image. M places a magnifier over small detail." },
      { title: "Tidy up.", body: "V selects. Arrow keys nudge by one pixel, Shift and arrows by ten. Shift-click several layers to align or group them." },
    ],
    limits: [
      "Each finished gesture is one undo step. History resets when you replace the media.",
      "Annotations are drawn on still images. Video clips do not take annotations.",
    ],
    faqs: [
      { question: "Can I change an annotation after drawing it?", answer: "Yes. Select it with V to move, resize, rename, duplicate, lock or delete it. Its colour and size stay editable." },
      { question: "Is there a list of shortcuts?", answer: "Press ? in the editor. The dialog lists every binding, including the tool keys." },
    ],
    image: { src: "/use-cases/annotate-screenshot.png", width: 1440, height: 900, alt: "Annotation editor with a spotlight drawn over the sample, dimming everything outside the box" },
    related: ["blur-screenshot", "screenshot-beautifier"],
  },
  {
    slug: "code-to-image",
    name: "Code to image",
    title: "Code to image: share code snippets as pictures",
    description: "Turn a code snippet into an image with syntax highlighting, a window title and the same backgrounds as screenshots. JavaScript, Python, Go, Rust and more.",
    h1: "Turn a code snippet into an image",
    lead: "Paste code, pick a theme and a language, and you get a highlighted image on the same backgrounds as screenshots. Useful where code blocks do not render, like social posts and slides.",
    cta: { href: "/editor#open=code", text: "Turn code into an image" },
    steps: [
      { title: "Open Code or text to image.", body: "Use the button in the editor, or ⌘K and Create image from code or text." },
      { title: "Paste the code.", body: "Choose the language: JavaScript / TypeScript, Python, JSON, HTML, CSS, Bash, Go or Rust. Text (wrapped) is for prose." },
      { title: "Pick a theme.", body: "Midnight, Vampire, Polar, Paper Light, Sunlit or Ember. Add a title to show it in the window bar." },
      { title: "Choose Use in editor.", body: "The snippet becomes the canvas image, so backgrounds, padding and export sizes all apply." },
    ],
    limits: [
      "Highlighting is a small built-in tokenizer, not a full language parser.",
      "Lines longer than 160 characters are cut off with an ellipsis rather than wrapped, and the editor says when that happens.",
    ],
    faqs: [
      { question: "Can I edit the code after creating the image?", answer: "The snippet is rendered to an image once. To change the code, open Code or text to image again and create a new one." },
      { question: "Does it work for plain text?", answer: "Yes. Choose Text (wrapped) and the lines wrap to fit." },
    ],
    image: { src: "/use-cases/code-to-image.png", width: 880, height: 440, alt: "A TypeScript debounce function rendered in the Midnight theme, in a window titled debounce.ts, on a gradient background" },
    related: ["open-graph-image-maker", "screenshot-beautifier"],
  },
  {
    slug: "open-graph-image-maker",
    name: "Open Graph image maker",
    title: "Open Graph image maker: 1200×630 link previews",
    description: "Make a 1200×630 Open Graph image from a screenshot or a code snippet. Pick the Open Graph size, style the background and export a PNG.",
    h1: "Make a 1200×630 Open Graph image",
    lead: "Link previews on X, LinkedIn, Slack and most chat apps use a 1200×630 image. Set the canvas to that size once and everything you style fits it.",
    cta: { href: "/editor#sample&size=og", text: "Make a 1200×630 card from the sample" },
    steps: [
      { title: "Load the screenshot.", body: "Paste it, drop it, or use Code or text to image for a snippet card." },
      { title: "Choose Open Graph in the Sizes menu.", body: "It sits under Aspect ratio and sets the canvas to exactly 1200×630." },
      { title: "Style it.", body: "Padding keeps text clear of the edges. Card scale and offset move the screenshot inside the frame." },
      { title: "Export as PNG.", body: "Upload the file with your page and point the og:image tag at it." },
    ],
    limits: [
      "The frame may crop the screenshot to fill the ratio. Check the preview before exporting.",
      "The editor makes the image file. You still add the og:image meta tag to your page yourself.",
    ],
    faqs: [
      { question: "Why 1200×630?", answer: "It is the size most platforms recommend for large link previews, close to a 1.91:1 ratio." },
      { question: "Can I export at 2×?", answer: "A social size sets exact canvas pixels, so the export is exactly 1200×630." },
    ],
    image: { src: "/use-cases/open-graph-image-maker.png", width: 1200, height: 630, alt: "The sample screenshot exported at 1200 by 630 pixels on a gradient background" },
    related: ["social-media-screenshot-sizes", "code-to-image"],
  },
  {
    slug: "social-media-screenshot-sizes",
    name: "Social media sizes",
    title: "Social media screenshot sizes for X, LinkedIn, Instagram and more",
    description: "Exact pixel sizes for X posts and headers, LinkedIn, Instagram posts and stories, YouTube thumbnails, Product Hunt and Dribbble, built into the editor.",
    h1: "Screenshot sizes for each platform",
    lead: "Each platform crops differently, so a screenshot that looks fine on X gets cut on Instagram. The editor has these sizes built in: " + sizeList + ".",
    cta: { href: "/editor#sample&size=x", text: "Try the sizes on the sample" },
    steps: [
      { title: "Load the screenshot.", body: "Paste, drop, or ⌘O." },
      { title: "Open the Sizes menu.", body: "It is under Aspect ratio in the left panel. Pick the platform." },
      { title: "Fit the card.", body: "Use Card scale and the offsets so nothing important sits in the cropped area." },
      { title: "Export or copy.", body: "The file comes out at the platform's exact pixel size." },
    ],
    limits: [
      "Platforms change their recommended sizes. These are the values in the editor today.",
      "Tall sizes like Instagram story leave a lot of background around a wide screenshot.",
    ],
    faqs: [
      { question: "Can I use a size that is not in the list?", answer: "Yes. Custom canvas takes any width and height up to 16,384 pixels per side, at most 64 megapixels in total, and ratios from 1:8 to 8:1." },
      { question: "Which size should I use for a link preview?", answer: "Open Graph, 1200×630." },
    ],
    image: { src: "/use-cases/social-media-screenshot-sizes.png", width: 1080, height: 1080, alt: "The sample screenshot exported as a 1080 by 1080 Instagram post" },
    related: ["open-graph-image-maker", "screenshot-beautifier"],
  },
  {
    slug: "device-mockup-generator",
    name: "Device mockup generator",
    title: "Device mockup generator: iPhone and iPad frames",
    description: "Place a screenshot inside an iPhone, an iPad or two iPhones side by side, on any background. Free, in your browser, nothing uploaded.",
    h1: "Put a screenshot in a phone or tablet",
    lead: "App screenshots read better in a device. Choose iPhone, iPad or 2 iPhones and the screenshot fills the screen area on whatever background you pick.",
    cta: { href: "/editor#sample", text: "Try a mockup on the sample" },
    steps: [
      { title: "Load a mobile screenshot.", body: "A portrait capture fits the iPhone best. Wider ones suit the iPad." },
      { title: "Choose Device mockup.", body: "iPhone, iPad or 2 iPhones, in the left panel." },
      { title: "Pick the background and shadow.", body: "Presets and Shadow apply to the device as they do to a card." },
      { title: "Export.", body: "Image formats and social sizes work the same as for any screenshot." },
    ],
    limits: [
      "2 iPhones shows the same screenshot twice; it does not take two different images.",
      "Roundness, Position and Border are hidden while a device is selected; the device sets its own shape.",
    ],
    faqs: [
      { question: "Are there Android frames?", answer: "Not yet. The mockups are iPhone and iPad." },
      { question: "Does the device change the export size?", answer: "With Aspect ratio on Auto, a device uses a 16:9 canvas. Pick another ratio or a social size to change it." },
    ],
    image: { src: "/use-cases/device-mockup-generator.png", width: 880, height: 496, alt: "The wide sample screenshot inside a portrait iPad frame, cropped at the sides to fill the screen" },
    related: ["screenshot-beautifier", "screen-recording-editor"],
  },
  {
    slug: "screen-recording-editor",
    name: "Screen recording editor",
    title: "Screen recording editor: record, trim and auto-zoom",
    description: "Record a tab, window or screen in the browser, trim it, add zoom points and export MP4 or WebM on a styled background. No install, nothing uploaded.",
    h1: "Record your screen and tidy the clip",
    lead: "Record a tab, window or screen from the editor, then trim the ends and let auto-zoom follow the movement. The clip gets the same background and frame as a screenshot.",
    cta: { href: "/editor", text: "Open the editor" },
    steps: [
      { title: "Choose the audio source, then Record Screen.", body: "Audio is off by default. The browser asks which tab, window or screen to share." },
      { title: "Stop and trim.", body: "Scrub the timeline and set the in and out points." },
      { title: "Adjust the zoom.", body: "Auto-zoom follows estimated motion. Add manual zoom points to override it, and set their strength and focus." },
      { title: "Export video.", body: "Keep the tab visible until the download starts. The file is MP4 or WebM, whichever your browser can encode." },
    ],
    limits: [
      "Export runs in real time: a 30-second clip takes about 30 seconds.",
      "Trim is not frame accurate.",
      "Recording needs a desktop browser with screen capture, over HTTPS. Chrome is the tested browser.",
      "Unfinished recordings and video edits do not survive a reload.",
    ],
    faqs: [
      { question: "Can it see my clicks outside the browser?", answer: "No. It uses cursor positions from this page and estimates motion from the video frames." },
      { question: "Where are recordings kept?", answer: "Completed recordings are stored in this browser's IndexedDB on your device." },
    ],
    image: { src: "/use-cases/screen-recording-editor.png", width: 1440, height: 900, alt: "The empty editor with the Record Screen button and the Audio menu at the top of the left panel" },
    related: ["device-mockup-generator", "screenshot-beautifier"],
  },
];

export const useCaseBySlug = new Map(useCases.map((item) => [item.slug, item]));
