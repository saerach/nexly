import {genkit} from 'genkit';
import {googleAI} from '@genkit-ai/googleai';

export const ai = genkit({
  plugins: [googleAI()],
});

export const primaryModel = 'googleai/gemini-1.5-flash-latest';
export const fallbackModel = 'googleai/gemini-1.5-flash-latest';

export const models = [primaryModel, fallbackModel];
