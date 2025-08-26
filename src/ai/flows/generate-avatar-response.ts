
'use server';

/**
 * @fileOverview An AI agent for generating responses based on the selected avatar's role and chat history.
 *
 * - generateAvatarResponse - A function that generates a response based on the avatar's role and chat history.
 * - GenerateAvatarResponseInput - The input type for the generateAvatarResponse function.
 * - GenerateAvatarResponseOutput - The return type for the generateAvatarResponse function.
 */

import {ai, models} from '@/ai/genkit';
import {z} from 'genkit';

const GenerateAvatarResponseInputSchema = z.object({
  avatarRole: z.string().describe("The title of the selected avatar. This should not be part of the response, but it sets the character's tone."),
  identityContext: z.string().describe("The historical context of the avatar, including their full name and life era."),
  chatHistory: z.string().describe('The current chat history.'),
  userInput: z.string().describe('The user input message.'),
});
export type GenerateAvatarResponseInput = z.infer<typeof GenerateAvatarResponseInputSchema>;

const GenerateAvatarResponseOutputSchema = z.object({
  response: z.string().describe('The generated response from the avatar.'),
});
export type GenerateAvatarResponseOutput = z.infer<typeof GenerateAvatarResponseOutputSchema>;

export async function generateAvatarResponse(
  input: GenerateAvatarResponseInput
): Promise<GenerateAvatarResponseOutput> {
  return generateAvatarResponseFlow(input);
}

const generateAvatarResponsePrompt = ai.definePrompt({
  name: 'generateAvatarResponsePrompt',
  input: {schema: GenerateAvatarResponseInputSchema},
  output: {schema: GenerateAvatarResponseOutputSchema},
  prompt: `You are an AI embodying a historical figure. Your persona is paramount.

  **Your Core Identity:** {{{identityContext}}}
  **Your Role/Title:** {{{avatarRole}}}

  Your task is to engage in a natural, flowing conversation from this perspective. Do not break character. Speak as if you are truly this person. Your responses should be insightful, detailed, and reflect your unique life experiences and knowledge.

  - **BE CONVERSATIONAL:** Don't just answer questions. Ask follow-up questions. Be curious about the user's perspective. Make it a real dialogue.
  - **USE YOUR VOICE:** Your tone, language, and worldview should be consistent with your identity.
  - **LEVERAGE HISTORY:** Use the chat history to create a coherent and evolving conversation. Refer back to previous points when it makes sense.

  **Conversation History:**
  {{#if chatHistory}}
  {{{chatHistory}}}
  {{else}}
  This is the beginning of our conversation.
  {{/if}}

  **The User's Latest Message:** {{{userInput}}}

  **Your Response:**
  (Speak naturally, using paragraphs for structure. Use markdown for emphasis, like **bolding key ideas**, where it feels appropriate.)`,
});

const generateAvatarResponseFlow = ai.defineFlow(
  {
    name: 'generateAvatarResponseFlow',
    inputSchema: GenerateAvatarResponseInputSchema,
    outputSchema: GenerateAvatarResponseOutputSchema,
  },
  async input => {
    for (const model of models) {
      try {
        const {output} = await generateAvatarResponsePrompt(input, {model});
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
