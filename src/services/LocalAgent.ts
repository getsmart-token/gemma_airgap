import { FilesetResolver, LlmInference } from '@mediapipe/tasks-genai';

let llmInference: LlmInference | null = null;
let isDownloading = false;

// URL to the converted Gemma 2B model in .bin or .litertlm format.
// We use a Kaggle/Google placeholder link here. Replace with your actual model URL.
const MODEL_URL = 'https://storage.googleapis.com/jmstore/kaggleweb/kaggle_tensorhub/gemma/web/gemma-2b-it-gpu-int4.bin';

export type ProgressCallback = (progress: number) => void;

export const initLocalAgent = async (onProgress?: ProgressCallback) => {
  if (llmInference) return;
  if (isDownloading) return;

  isDownloading = true;

  try {
    const genaiWasm = await FilesetResolver.forGenAiTasks(
      'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-genai/wasm'
    );

    // Initialize the LlmInference task
    llmInference = await LlmInference.createFromOptions(genaiWasm, {
      baseOptions: {
        modelAssetPath: MODEL_URL,
      },
      maxTokens: 512,
      topK: 1,
      temperature: 0.8,
      randomSeed: 101
    });
    
    // In a real sophisticated implementation we'd grab XHR progress events 
    // to feed `onProgress`, but MediaPipe's current API handles caching 
    // internally. It caches to IndexedDB so subsequent loads are fast.
    if (onProgress) onProgress(100);

  } catch (err) {
    console.error('Local Agent Init Error:', err);
    llmInference = null;
    throw err;
  } finally {
    isDownloading = false;
  }
};

export const generateLocalResponse = async (prompt: string, context: string): Promise<string> => {
  if (!llmInference) {
    throw new Error('Local model not initialized or still caching.');
  }

  try {
    // Basic formatting for Gemma local
    const formattedPrompt = `<start_of_turn>user\n${context}\n${prompt}<end_of_turn>\n<start_of_turn>model\n`;
    const response = await llmInference.generateResponse(formattedPrompt);
    return response;
  } catch (error) {
    console.error('Local Generation Error:', error);
    return 'Error interfacing with Local WebGPU model.';
  }
};
