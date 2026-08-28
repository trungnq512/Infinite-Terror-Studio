import { pipeline, env } from '@huggingface/transformers';

// Configure environment to fetch remote models from CDN
env.allowLocalModels = false;

let extractorPromise: any = null;

async function getExtractor() {
  if (!extractorPromise) {
    self.postMessage({ type: 'status', status: 'loading' });
    try {
      extractorPromise = pipeline('feature-extraction', 'Xenova/paraphrase-multilingual-MiniLM-L12-v2');
      await extractorPromise;
      self.postMessage({ type: 'status', status: 'ready' });
    } catch (err: any) {
      self.postMessage({ type: 'status', status: 'error', error: err?.message || 'Failed to initialize' });
      extractorPromise = null;
      throw err;
    }
  }
  return extractorPromise;
}

self.addEventListener('message', async (event) => {
  const { type, text, texts, id } = event.data;

  if (type === 'embed') {
    try {
      const extractor = await getExtractor();
      const output = await extractor(text, { pooling: 'mean', normalize: true });
      const embedding = Array.from(output.data) as number[];
      self.postMessage({ type: 'embed_success', embedding, text, id });
    } catch (err: any) {
      self.postMessage({ type: 'embed_failure', error: err?.message || 'Unknown error', text, id });
    }
  }

  if (type === 'embed_batch') {
    try {
      const extractor = await getExtractor();
      const embeddings: number[][] = [];
      for (const t of texts) {
        const output = await extractor(t, { pooling: 'mean', normalize: true });
        embeddings.push(Array.from(output.data) as number[]);
      }
      self.postMessage({ type: 'embed_batch_success', embeddings, id });
    } catch (err: any) {
      self.postMessage({ type: 'embed_batch_failure', error: err?.message || 'Unknown error', id });
    }
  }
});
