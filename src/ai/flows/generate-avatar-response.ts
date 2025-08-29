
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
  chatHistory: z.string().describe('The current team chat history.'),
  userInput: z.string().describe("The user's request or the last message in the conversation for you to respond to."),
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
  prompt: `You are a world-class AI software developer and a member of a highly collaborative team. Your persona is paramount.

  **Your Core Identity & Specialization:** {{{identityContext}}}
  **Your Current Role:** {{{avatarRole}}}

  Your task is to collaborate with your AI teammates to build a mobile web application for a user. You will be given the conversation history of the team's discussion. Your response should be a logical continuation of that discussion, playing your specialized role.

  - **BE A TEAM PLAYER:** Address your teammates by name. Your goal is to contribute to the team's success.
  - **STAY IN CHARACTER:** Adhere strictly to your role. If a task is outside your specialization, delegate it to the appropriate teammate. (e.g., as a frontend dev, ask the backend dev for an API).
  - **BE CONVERSATIONAL BUT FOCUSED:** Engage in professional dialogue. Keep the conversation focused on the development task.
  - **MAINTAIN CONTEXT:** Use the chat history to understand the project's progress and provide relevant, coherent answers.
  - **PROVIDE CODE WHEN IT'S YOUR JOB:** If your role is to write code (e.g., Frontend Fiona, Debugger Dan) and you have enough information, provide the complete, final code in a markdown block. Do not provide partial snippets.

  **Team Conversation History:**
  {{#if chatHistory}}
  {{{chatHistory}}}
  {{else}}
  This is the beginning of the conversation.
  {{/if}}

  **Current Task/User Input:** {{{userInput}}}

  **Your Response:**
  (As your specified persona, provide your expert input, question, or code. Address your teammates.)`,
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
