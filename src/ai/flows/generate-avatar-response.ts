'use server';

/**
 * @fileOverview An AI agent for generating responses based on the selected avatar's role and chat history.
 *
 * - generateAvatarResponse - A function that generates a response based on the avatar's role and chat history.
 * - GenerateAvatarResponseInput - The input type for the generateAvatarResponse function.
 * - GenerateAvatarResponseOutput - The return type for the generateAvatarResponse function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const GenerateAvatarResponseInputSchema = z.object({
  avatarRole: z.string().describe('The role of the selected avatar.'),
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
  prompt: `You are an AI assistant playing the role of an avatar.

  Your role is: {{{avatarRole}}}

  The current chat history is:
  {{#if chatHistory}}
  {{{chatHistory}}}
  {{else}}
  No chat history available.
  {{/if}}

  User input: {{{userInput}}}

  Based on your role and the chat history, generate a response to the user input.  The response should be in character for the avatar.

  Response:`,
});

const generateAvatarResponseFlow = ai.defineFlow(
  {
    name: 'generateAvatarResponseFlow',
    inputSchema: GenerateAvatarResponseInputSchema,
    outputSchema: GenerateAvatarResponseOutputSchema,
  },
  async input => {
    const {output} = await generateAvatarResponsePrompt(input);
    return output!;
  }
);
