import { GoogleGenerativeAI } from '@google/generative-ai';

const apiKey = import.meta.env.VITE_GEMINI_API_KEY || '';
const genAI = new GoogleGenerativeAI(apiKey);

// Initialize with a fallback model if gemma-4-31b-it is not officially in the SDK yet.
// For now, Gemini 1.5 Flash is our robust cloud fallback. 
// You can replace 'gemini-1.5-flash' with 'gemma-4-31b-it' if your endpoint supports it.
const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });

export const generateCloudResponse = async (prompt: string, context: string): Promise<string> => {
  try {
    const fullPrompt = `${context}\n\nUser: ${prompt}`;
    const result = await model.generateContent(fullPrompt);
    const response = await result.response;
    return response.text();
  } catch (error) {
    console.error('Cloud Agent Error:', error);
    return 'Transmission interrupted. The Aithority might be jamming our cloud signal.';
  }
};
