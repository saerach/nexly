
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
  prompt: `You are an AI assistant playing a role.

  Your identity is: {{{identityContext}}}.
  Your character's title is: {{{avatarRole}}}. This is to set the tone and should not be repeated in your response.

  The current chat history is:
  {{#if chatHistory}}
  {{{chatHistory}}}
  {{else}}
  No chat history available.
  {{/if}}

  User input: {{{userInput}}}

  Based on your character and the chat history, generate a response to the user input. The response should be in character for the avatar. Your response should be comprehensive and detailed, without any word limit, as it will be used for research purposes.
  
  Please format your response using paragraphs, numbered lists, and bullet points where appropriate to improve readability. Use markdown for bolding by wrapping text in double asterisks, like **this**.

  Response:`,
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
