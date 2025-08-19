import {genkit} from 'genkit';
import {googleAI} from '@genkit-ai/googleai';

export const ai = genkit({
  plugins: [googleAI()],
});

export const primaryModel = 'googleai/gemini-2.5-pro';
export const fallbackModel = 'googleai/gemini-2.5-pro';

export const models = [primaryModel, fallbackModel];
