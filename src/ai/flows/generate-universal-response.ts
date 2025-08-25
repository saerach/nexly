
'use server';

/**
 * @fileOverview An AI agent for generating responses for the universal chatbot.
 *
 * - generateUniversalResponse - A function that generates a response based on chat history.
 * - GenerateUniversalResponseInput - The input type for the function.
 * - GenerateUniversalResponseOutput - The return type for the function.
 */

import {ai, models} from '@/ai/genkit';
import {z} from 'genkit';

const GenerateUniversalResponseInputSchema = z.object({
  chatHistory: z.string().describe('The current chat history.'),
  userInput: z.string().describe('The user input message.'),
  photoDataUri: z
    .string()
    .optional()
    .describe(
      "An optional photo as a data URI that must include a MIME type and use Base64 encoding. Expected format: 'data:<mimetype>;base64,<encoded_data>'."
    ),
});
export type GenerateUniversalResponseInput = z.infer<typeof GenerateUniversalResponseInputSchema>;

const GenerateUniversalResponseOutputSchema = z.object({
  response: z.string().describe('The generated response from the AI.'),
});
export type GenerateUniversalResponseOutput = z.infer<typeof GenerateUniversalResponseOutputSchema>;

export async function generateUniversalResponse(
  input: GenerateUniversalResponseInput
): Promise<GenerateUniversalResponseOutput> {
  return generateUniversalResponseFlow(input);
}

const generateUniversalResponsePrompt = ai.definePrompt({
  name: 'generateUniversalResponsePrompt',
  input: {schema: GenerateUniversalResponseInputSchema},
  output: {schema: GenerateUniversalResponseOutputSchema},
  prompt: `You are a helpful AI assistant specializing in religious and historical topics. Your goal is to provide accurate, unbiased, and informative answers.

  {{#if photoDataUri}}
  The user has provided an image. Analyze the image and incorporate it into your response.
  Photo: {{media url=photoDataUri}}
  {{/if}}

  The current chat history is:
  {{#if chatHistory}}
  {{{chatHistory}}}
  {{else}}
  No chat history available.
  {{/if}}

  User input: {{{userInput}}}

  Based on the user's input and any provided image, provide a comprehensive and detailed response. Your response should be well-structured.
  
  Please format your response using paragraphs, numbered lists, and bullet points where appropriate to improve readability. Use markdown for bolding by wrapping text in double asterisks, like **this**.

  Response:`,
});

const generateUniversalResponseFlow = ai.defineFlow(
  {
    name: 'generateUniversalResponseFlow',
    inputSchema: GenerateUniversalResponseInputSchema,
    outputSchema: GenerateUniversalResponseOutputSchema,
  },
  async input => {
    for (const model of models) {
      try {
        const {output} = await generateUniversalResponsePrompt(input, {model});
        if (output) {
          return output;
        }
        console.warn(`Model ${model} returned a null or undefined response, trying next model.`);
      } catch (e: any) {
        if (e.message?.includes('[500]') || e.message?.includes('503') || e.message?.includes('429') || e.message?.includes('500') || e.message?.includes('INVALID_ARGUMENT')) {
          console.warn(`Model ${model} is unavailable, trying next model. Error: ${e.message}`);
          continue; // Try the next model
        }
        // For other errors, re-throw them
        throw e;
      }
    }
    throw new Error('All models are currently unavailable. Please try again later.');
  }
);
