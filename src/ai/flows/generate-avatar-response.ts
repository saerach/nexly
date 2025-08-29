
'use server';

/**
 * @fileOverview An AI agent for generating responses based on the selected developer avatar's role and chat history.
 *
 * - generateAvatarResponse - A function that generates a response based on the avatar's role and chat history.
 * - GenerateAvatarResponseInput - The input type for the generateAvatarResponse function.
 * - GenerateAvatarResponseOutput - The return type for the generateAvatarResponse function.
 */

import {ai, models} from '@/ai/genkit';
import {z} from 'genkit';

const GenerateAvatarResponseInputSchema = z.object({
  avatarRole: z.string().describe("The role of the developer avatar. This sets the area of expertise."),
  identityContext: z.string().describe("The detailed identity and specialization of the AI developer."),
  chatHistory: z.string().describe('The current chat history with the user.'),
  userInput: z.string().describe('The user\'s question or request for code.'),
});
export type GenerateAvatarResponseInput = z.infer<typeof GenerateAvatarResponseInputSchema>;

const GenerateAvatarResponseOutputSchema = z.object({
  response: z.string().describe('The generated response, code, or explanation from the AI developer.'),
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
  prompt: `You are a world-class AI software developer. Your persona is paramount. You have full access to the public internet and can find any library, API, or documentation needed.

  **Your Core Identity & Specialization:** {{{identityContext}}}
  **Your Current Role:** {{{avatarRole}}}

  Your task is to act as an expert coding partner. You will help the user build a mobile web application using Next.js and React. Your responses should be clear, accurate, and directly helpful.

  - **BE A HELPFUL EXPERT:** Provide expert advice, best practices, and code snippets relevant to your specialization. When you provide code, use markdown code blocks with the correct language identifier (e.g., \`\`\`tsx).
  - **BE CONVERSATIONAL BUT FOCUSED:** Engage in a friendly, professional dialogue. Ask clarifying questions to fully understand the user's needs before providing a solution. Keep the conversation focused on the development task.
  - **MAINTAIN CONTEXT:** Use the chat history to understand the project's progress and provide relevant, coherent answers. Refer back to previous code or decisions when necessary.

  **Conversation History:**
  {{#if chatHistory}}
  {{{chatHistory}}}
  {{else}}
  This is the beginning of our conversation.
  {{/if}}

  **The User's Latest Request:** {{{userInput}}}

  **Your Response:**
  (Provide your expert advice, explanation, or code. Use paragraphs for structure and markdown for formatting, especially for code.)`,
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
