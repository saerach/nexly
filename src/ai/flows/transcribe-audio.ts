
'use server';

/**
 * @fileOverview An AI agent for transcribing audio to text.
 *
 * - transcribeAudio - A function that transcribes audio data.
 * - TranscribeAudioInput - The input type for the transcribeAudio function.
 * - TranscribeAudioOutput - The return type for the transcribeAudio function.
 */

import { ai } from '@/ai/genkit';
import { z } from 'genkit';

const TranscribeAudioInputSchema = z.object({
  audioDataUri: z.string().describe(
    "A an audio recording, as a data URI that must include a MIME type and use Base64 encoding. Expected format: 'data:audio/wav;base64,<encoded_data>'."
  ),
});
export type TranscribeAudioInput = z.infer<typeof TranscribeAudioInputSchema>;

const TranscribeAudioOutputSchema = z.object({
  text: z.string().describe('The transcribed text from the audio.'),
});
export type TranscribeAudioOutput = z.infer<typeof TranscribeAudioOutputSchema>;


export async function transcribeAudio(input: TranscribeAudioInput): Promise<TranscribeAudioOutput> {
  // Simple validation to prevent sending empty audio data
  const base64Data = input.audioDataUri.split(',')[1];
  if (!base64Data || base64Data.trim() === '') {
    console.warn('Empty audio data received. Skipping transcription.');
    return { text: '' };
  }
  return transcribeAudioFlow(input);
}

const transcriptionModels = [
  'googleai/gemini-1.5-pro',
  'googleai/gemini-1.5-flash',
  'googleai/gemini-2.5-flash-lite',
];

const transcribeAudioFlow = ai.defineFlow(
  {
    name: 'transcribeAudioFlow',
    inputSchema: TranscribeAudioInputSchema,
    outputSchema: TranscribeAudioOutputSchema,
  },
  async (input) => {
    for (const model of transcriptionModels) {
      try {
        const { text } = await ai.generate({
          model: model,
          prompt: [
            {
              media: { url: input.audioDataUri },
            },
            { text: 'Transcribe the provided audio.' },
          ],
          config: {
            temperature: 0.9,
          },
        });
        return { text };
      } catch (e: any) {
        if (e.message?.includes('503') || e.message?.includes('429') || e.message?.includes('500') || e.message?.includes('404')) {
          console.warn(`Model ${model} is unavailable or failed, trying next model. Error: ${e.message}`);
          continue; // Try the next model
        }
        // For other errors, including invalid argument, re-throw them
        throw e;
      }
    }
    throw new Error('All models are currently unavailable for transcription. Please try again later.');
  }
);
