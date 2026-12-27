// Cuts out the garment and guesses kind and color. A worker, so the page keeps working during the calculations.
// The library and the models are downloaded; the photos stay in this browser.

importScripts("wardrobe.js", "kinds.js");

const LIBRARY = "https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/dist/transformers.min.js";
const CUTTER = "onnx-community/ormbg-ONNX";
const CUTTER_VERSION = "034e2d884afbab897e10e78fc5bb566b29533fd6";
const RECOGNIZER = "Marqo/marqo-fashionSigLIP";
const RECOGNIZER_VERSION = "c56244cc94f92419e8369fa71efdaf403b124ce8";

const loaded = {}; // file -> bytes
function progress_callback({ status, file, loaded: bytes }) {
  if (status !== "progress") return;
  loaded[file] = bytes;
  postMessage({ downloaded: Object.values(loaded).reduce((sum, value) => sum + value, 0) });
}

let models;
function loadModels() {
  models ??= (async () => {
    const library = await import(LIBRARY);
    const recognizer = { revision: RECOGNIZER_VERSION, progress_callback };
    const [processor, vision] = await Promise.all([
      library.AutoProcessor.from_pretrained(RECOGNIZER, recognizer),
      library.SiglipVisionModel.from_pretrained(RECOGNIZER, { ...recognizer, device: "wasm", dtype: "q8" }),
    ]);
    return { library, processor, vision, cut: await loadCutter(library) };
  })();
  return models;
}

// The graphics card is about 25 times faster, but not every device can use it
async function loadCutter(library) {
  const options = { revision: CUTTER_VERSION, progress_callback };
  const load = (more) => library.pipeline("background-removal", CUTTER, { ...options, ...more });
  const slow = () => load({ device: "wasm", dtype: "q8" });
  if (!(await navigator.gpu?.requestAdapter())?.features.has("shader-f16")) return slow();
  try {
    const fast = await load({ device: "webgpu", dtype: "fp16" });
    await fast(new library.RawImage(new Uint8ClampedArray(64 * 64 * 3), 64, 64, 3)); // some cards only fail on first use
    return fast;
  } catch (error) {
    console.warn("Graphics card does not work, using the processor", error);
    return slow();
  }
}

// The smallest box around everything that is visible, or null when nothing is
function findBox({ data, width, height }) {
  let [left, top, right, bottom] = [width, height, -1, -1];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[4 * (y * width + x) + 3] < 32) continue;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = y;
    }
  }
  const tooSmall = (right - left) * (bottom - top) < width * height * 0.02;
  return right < 0 || tooSmall ? null : [left, top, right, bottom];
}

async function analyze(photo) {
  const { library, processor, vision, cut } = await loadModels();
  const image = (await library.RawImage.fromBlob(photo)).rgb();

  const { image_embeds } = await vision(await processor(image));
  const kind = pickKind([...image_embeds.data], KIND_VECTORS);

  const output = await cut(image);
  const cutout = Array.isArray(output) ? output[0] : output;
  const box = findBox(cutout);
  if (!box) return { cutout: null, guess: { kind, color: "" } };
  const color = garmentColor(cutout.data);
  const canvas = (await cutout.crop(box)).toCanvas();
  return { cutout: await canvas.convertToBlob({ type: "image/webp", quality: 0.85 }), guess: { kind, color } };
}

onmessage = async ({ data: { id, photo } }) => {
  try {
    postMessage({ id, result: await analyze(photo) });
  } catch (error) {
    models = undefined; // so a failed download can be tried again
    postMessage({ id, error: String(error) });
  }
};
