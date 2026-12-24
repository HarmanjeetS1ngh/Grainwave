// Full-size rendering and encoding happen here so the page keeps animating.
import { createRenderer } from './render';

onmessage = async ({ data: { P, w, h, type, q } }) => {
  try {
    const canvas = new OffscreenCanvas(1, 1);
    createRenderer(canvas).draw(P, w, h);
    postMessage({ blob: await canvas.convertToBlob({ type, quality:q }) });
  } catch (err) { postMessage({ error: (err as Error).message }); }
};
