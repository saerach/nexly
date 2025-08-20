import {genkit} from 'genkit';
import {googleAI} from '@genkit-ai/googleai';

export const ai = genkit({
  plugins: [googleAI()],
});

export const primaryModel = 'googleai/gemini-1.5-flash';
export const fallbackModel1 = 'googleai/gemini-2.5-pro';
export const fallbackModel2 = 'googleai/gemini-2.5-flash-lite';
export const fallbackModel3 = 'googleai/gemini-1.5-pro';
export const fallbackModel4 = 'googleai/gemini-2.5-flash';
export const fallbackModel5 = 'googleai/gemini-2.0-flash';
export const fallbackModel6 = 'googleai/gemini-2.0-flash-lite';
export const fallbackModel7 = 'googleai/gemini-embedding';
export const fallbackModel8 = 'googleai/gemma-3';
export const fallbackModel9 = 'googleai/gemma-3n';
export const fallbackModel10 = 'googleai/gemini-1.5-flash-8b';
export const fallbackModel11 = 'googleai/imagen-4';


export const models = [primaryModel, fallbackModel1, fallbackModel2, fallbackModel3, fallbackModel4, fallbackModel5, fallbackModel6, fallbackModel7, fallbackModel8, fallbackModel9, fallbackModel10, fallbackModel11,];

