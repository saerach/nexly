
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
    "An audio recording, as a data URI that must include a MIME type and use Base64 encoding. Expected format: 'data:audio/wav;base64,<encoded_data>'."
  ),
});
export type TranscribeAudioInput = z.infer<typeof TranscribeAudioInputSchema>;

const TranscribeAudioOutputSchema = z.object({
  text: z.string().describe('The transcribed text from the audio.'),
});
export type TranscribeAudioOutput = z.infer<typeof TranscribeAudioOutputSchema>;


export async function transcribeAudio(input: TranscribeAudioInput): Promise<TranscribeAudioOutput> {
  // Basic check for empty data URI
  const base64Data = input.audioDataUri.split(',')[1];
  if (!base64Data || base64Data.trim() === '') {
    console.warn('Empty audio data received. Skipping transcription.');
    return { text: '' };
  }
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
      model: 'googleai/gemini-1.5-pro',
      prompt: [
        {
          media: { url: input.audioDataUri },
        },
        { text: "You are an expert audio transcription service. Transcribe the user's speech from the provided audio file accurately. If the audio is empty or contains no discernible speech, return an empty string." },
      ],
      config: {
        temperature: 0.0, // Use 0.0 for transcription for higher accuracy
      },
    });
    return { text: text?.trim() ?? '' };
  }
);
