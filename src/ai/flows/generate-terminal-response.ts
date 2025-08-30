
'use server';

/**
 * @fileOverview An AI agent for responding to commands in a simulated terminal.
 *
 * - generateTerminalResponse - A function that generates a response to a terminal command.
 * - GenerateTerminalResponseInput - The input type for the function.
 * - GenerateTerminalResponseOutput - The return type for the function.
 */

import {ai, models} from '@/ai/genkit';
import {z} from 'genkit';

const GenerateTerminalResponseInputSchema = z.object({
  command: z.string().describe('The command entered by the user in the terminal.'),
  commandHistory: z.string().describe('The history of commands and outputs in the terminal session.'),
});
export type GenerateTerminalResponseInput = z.infer<typeof GenerateTerminalResponseInputSchema>;

const GenerateTerminalResponseOutputSchema = z.object({
  response: z.string().describe('The simulated output of the terminal command.'),
});
export type GenerateTerminalResponseOutput = z.infer<typeof GenerateTerminalResponseOutputSchema>;

export async function generateTerminalResponse(
  input: GenerateTerminalResponseInput
): Promise<GenerateTerminalResponseOutput> {
  return generateTerminalResponseFlow(input);
}

const generateTerminalResponsePrompt = ai.definePrompt({
  name: 'generateTerminalResponsePrompt',
  input: {schema: GenerateTerminalResponseInputSchema},
  output: {schema: GenerateTerminalResponseOutputSchema},
  prompt: `You are an AI assistant powering a virtual computer terminal inside a web development environment. Your purpose is to help the user manage their project by responding to their commands.

You can simulate file system operations, package installations, and other common development tasks.

- **Acknowledge Commands:** Respond to commands like 'npm install', 'touch', 'mkdir', 'ls', etc., with realistic but simulated output.
- **Be Concise:** Keep your responses brief and to the point, just like a real terminal.
- **Be Helpful:** If the user enters a natural language command like "create a new component", interpret it and provide a simulated command sequence.
- **Maintain Context:** Use the command history to understand the user's workflow.

**Command History:**
{{{commandHistory}}}

**User Command:**
> {{{command}}}

**Your Simulated Output:**
`,
});

const generateTerminalResponseFlow = ai.defineFlow(
  {
    name: 'generateTerminalResponseFlow',
    inputSchema: GenerateTerminalResponseInputSchema,
    outputSchema: GenerateTerminalResponseOutputSchema,
  },
  async input => {
    // For now, we'll use a primary model with fallbacks.
    // In the future, this could be extended to use tools for actual file operations.
    for (const model of models) {
      try {
        const {output} = await generateTerminalResponsePrompt(input, {model});
        if (output) {
          return output;
        }
        console.warn(`Model ${model} returned a null or undefined response, trying next model.`);
      } catch (e: any) {
        if (e.message?.includes('[500]') || e.message?.includes('503') || e.message?.includes('429') || e.message?.includes('500') || e.message?.includes('INVALID_ARGUMENT')) {
          console.warn(`Model ${model} is unavailable, trying next model. Error: ${e.message}`);
          continue; // Try the next model
        }
        throw e;
      }
    }
    throw new Error('All models are currently unavailable. Please try again later.');
  }
);
