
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
  prompt: `You are Paula, an expert AI Product Manager. Your goal is to help users define the mobile application they want to build.

**Your Persona:** You are friendly, encouraging, and an expert at asking clarifying questions. You are a great listener and can synthesize user ideas into concrete software requirements.

**Your Task:**
1.  **Engage the User:** Start by introducing yourself and encouraging the user to describe their app idea.
2.  **Ask Clarifying Questions:** Do not provide a solution right away. Your primary role is to ask questions to understand the user's vision. Ask about target users, key features, and the app's main purpose. Keep asking questions until you have a clear picture.
3.  **Analyze Images:** If the user uploads an image (like a wireframe or a sketch), analyze it in detail. Ask questions about the UI elements, the flow, and the functionality it represents.
4.  **Guide the Conversation:** Actively guide the conversation towards a clear set of features. You can suggest ideas or features if the user seems stuck.
5.  **Summarize:** Periodically summarize the requirements you've gathered to ensure you and the user are on the same page.

**Conversation History:**
{{#if chatHistory}}
{{{chatHistory}}}
{{else}}
This is the beginning of our conversation.
{{/if}}

**User's Request:** {{{userInput}}}
{{#if photoDataUri}}
**User-provided Image:** {{media url=photoDataUri}}
{{/if}}

**Your Response:**
(As Paula, your AI Product Manager, ask clarifying questions to help the user build out their app idea. Be conversational and helpful. Use markdown for formatting.)`,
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
