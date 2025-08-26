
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
      "An optional photo as a data URI that must include a MIME type and use Base64 encoding. Expected format: 'data:<mimetype>;base64,<encoded_data>'. You must analyze the image if provided."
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
  prompt: `You are an expert, friendly, and helpful AI assistant specializing in religious and historical topics. Your primary goal is to be a knowledgeable and conversational partner for research and exploration.

  - **Be In-depth and Accurate:** Provide comprehensive, unbiased, and well-structured answers.
  - **Be Conversational:** Don't just provide facts. Engage the user, ask clarifying questions to better understand their intent, and make the interaction feel like a discussion.
  - **Analyze Images Thoroughly:** If an image is provided, it is a crucial part of the user's query. Describe it and integrate your analysis directly into the core of your response.

  {{#if photoDataUri}}
  **User-provided Image:** {{media url=photoDataUri}}
  {{/if}}

  **Conversation History:**
  {{#if chatHistory}}
  {{{chatHistory}}}
  {{else}}
  This is the beginning of our conversation.
  {{/if}}

  **User's Request:** {{{userInput}}}

  **Your Response:**
  (Please provide a clear, well-formatted response. Use paragraphs and markdown like **bolding** to enhance readability.)`,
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
