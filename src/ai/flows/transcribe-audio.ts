'use server';

/**
 * @fileOverview An AI agent for transcribing audio to text.
 *
 * - transcribeAudio - A function that transcribes audio data.
 * - TranscribeAudioInput - The input type for the transcribeAudio function.
 * - TranscribeAudioOutput - The return type for the transcribeAudio function.
 */

import { ai, primaryModel } from '@/ai/genkit';
import { z } from 'genkit';

export const TranscribeAudioInputSchema = z.object({
  audioDataUri: z.string().describe(
    "A an audio recording, as a data URI that must include a MIME type and use Base64 encoding. Expected format: 'data:audio/wav;base64,<encoded_data>'."
  ),
});
export type TranscribeAudioInput = z.infer<typeof TranscribeAudioInputSchema>;

export const TranscribeAudioOutputSchema = z.object({
  text: z.string().describe('The transcribed text from the audio.'),
});
export type TranscribeAudioOutput = z.infer<typeof TranscribeAudioOutputSchema>;


export async function transcribeAudio(input: TranscribeAudioInput): Promise<TranscribeAudioOutput> {
  return transcribeAudioFlow(input);
}

const transcribeAudioFlow = ai.defineFlow(
  {
    name: 'transcribeAudioFlow',
    inputSchema: TranscribeAudioInputSchema,
    outputSchema: TranscribeAudioOutputSchema,
  },
  async (input) => {
    const { text } = await ai.generate({
      model: primaryModel,
      prompt: [
        {
          media: { url: input.audioDataUri },
        },
        { text: 'Transcribe the provided audio.' },
      ],
      config: {
        temperature: 0,
      },
    });

    return { text: text() };
  }
);
