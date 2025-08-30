import { config } from 'dotenv';
config();

import '@/ai/flows/generate-avatar-response.ts';
import '@/ai/flows/summarize-chat-history.ts';
import '@/ai/flows/generate-universal-response.ts';
import '@/ai/flows/transcribe-audio.ts';
import '@/ai/flows/text-to-speech.ts';
import '@/ai/flows/generate-terminal-response.ts';
