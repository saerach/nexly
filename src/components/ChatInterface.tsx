
"use client";

import { useState, useRef, useEffect, ReactNode, FormEvent, useCallback } from 'react';
import type { Avatar, Message } from '@/lib/types';
import useLocalStorage from '@/hooks/useLocalStorage';
import { generateAvatarResponse } from '@/ai/flows/generate-avatar-response';
import { transcribeAudio } from '@/ai/flows/transcribe-audio';
import { textToSpeech } from '@/ai/flows/text-to-speech';
import { Avatar as UIAvatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Send, Bot, User, Loader2, Copy, Printer, Mic, FileText, Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useToast } from "@/hooks/use-toast";
import { AnimatePresence, motion } from 'framer-motion';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"

interface ChatInterfaceProps {
  avatar: Avatar | null;
  onCodeGenerated?: (code: string) => void;
  projectSummary?: string | null;
  errorToFix?: string | null;
  isFixing?: boolean;
}

const formatChatHistoryForAI = (messages: Message[]): string => {
  return messages
    .map(msg => `${msg.sender === 'user' ? 'User' : 'Avatar'}: ${msg.text}`)
    .join('\n');
};

const renderFormattedText = (text: string): ReactNode[] => {
  const elements: ReactNode[] = [];
  const codeBlockRegex = /```(tsx|typescript|jsx|javascript|html|css)\n([\s\S]*?)```/g;
  let lastIndex = 0;

  const processSegment = (segment: string, isCode: boolean, lang: string = '') => {
    if (isCode) {
      elements.push(<pre key={lastIndex} className="bg-gray-800 text-white p-2 rounded-md my-2 overflow-x-auto"><code className={`language-${lang}`}>{segment}</code></pre>);
    } else {
        const boldRegex = /(\*\*|\*)(.*?)\1/g;
        const paragraphs = segment.split('\n');

        paragraphs.forEach((paragraph, pIndex) => {
            let pLastIndex = 0;
            const paragraphElements: ReactNode[] = [];
            let match;

            while ((match = boldRegex.exec(paragraph)) !== null) {
            if (match.index > pLastIndex) {
                paragraphElements.push(paragraph.substring(pLastIndex, match.index));
            }
            paragraphElements.push(<strong key={`${pIndex}-${pLastIndex}`}>{match[2]}</strong>);
            pLastIndex = boldRegex.lastIndex;
            }

            if (pLastIndex < paragraph.length) {
            paragraphElements.push(paragraph.substring(pLastIndex));
            }
            
            elements.push(
            <div className="my-1" key={`${lastIndex}-${pIndex}`}>
                {paragraphElements}
            </div>
            );
        });
    }
  }

  let match;
  while ((match = codeBlockRegex.exec(text)) !== null) {
      if (match.index > lastIndex) {
          processSegment(text.substring(lastIndex, match.index), false);
      }
      processSegment(match[2], true, match[1]);
      lastIndex = codeBlockRegex.lastIndex;
  }

  if (lastIndex < text.length) {
      processSegment(text.substring(lastIndex), false);
  }
  
  return elements;
};

export default function ChatInterface({ avatar, onCodeGenerated, projectSummary, errorToFix, isFixing }: ChatInterfaceProps) {
  const { toast } = useToast();
  const localStorageKey = avatar ? `chat-history-${avatar.id}` : 'chat-history-fallback';
  
  const [messages, setMessages] = useLocalStorage<Message[]>(localStorageKey, []);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);

  const processAndSendMessage = useCallback(async (messageText: string) => {
    if (!messageText.trim() || !avatar) return;

    const userMessage: Message = {
      id: `user-${Date.now()}`,
      text: messageText,
      sender: 'user',
      timestamp: Date.now(),
    };

    const isErrorFixingPrompt = messageText.startsWith("The following error was detected");
    // Don't add the visual message if it's the automatic error fix prompt.
    // The rich error message is added separately in the useEffect.
    if (!isErrorFixingPrompt) {
        setMessages(prev => [...prev, userMessage]);
    }
    
    setInput('');
    setIsLoading(true);

    try {
      const chatHistoryForAI = formatChatHistoryForAI([...messages, userMessage]);
      const response = await generateAvatarResponse({
        avatarRole: avatar.role,
        identityContext: avatar.identityContext,
        chatHistory: chatHistoryForAI,
        userInput: messageText,
      });

      const avatarMessage: Message = {
        id: `avatar-${Date.now()}`,
        text: response.response,
        sender: 'avatar',
        timestamp: Date.now(),
      };
      setMessages(prevMessages => [...prevMessages, avatarMessage]);
      if (onCodeGenerated) {
        onCodeGenerated(response.response);
      }
      
    } catch (error) {
      console.error('Error generating avatar response:', error);
      toast({
        variant: "destructive",
        title: "Oh no! Something went wrong.",
        description: "There was a problem communicating with the AI. Please try again.",
      });
    } finally {
      setIsLoading(false);
    }
  }, [avatar, messages, setMessages, toast, onCodeGenerated]);

  useEffect(() => {
    // This effect handles the self-healing workflow.
    if (errorToFix && isFixing && !isLoading && avatar?.id === 'debugger-dan') {
      
      // 1. Create a rich, formatted message to display in the chat UI.
      const errorReportMessage: Message = {
        id: `system-error-${Date.now()}`,
        text: `**System Alert: A wild bug has appeared!**\n\nThe following error was detected in the live preview:\n\n\`\`\`\n${errorToFix}\n\`\`\`\n\nPlease analyze the error and provide the complete, corrected code to fix this issue.`,
        sender: 'user', // Displayed as if the system is the user filing a bug report.
        timestamp: Date.now(),
      };
      setMessages(prev => [...prev, errorReportMessage]);

      // 2. Create a direct, precise prompt for the AI.
      const promptForAI = `The following error was detected in the app preview: "${errorToFix}". Please analyze the error and the existing code, then provide the complete, corrected code to fix this issue. Respond only with the corrected code inside a markdown block. Do not add any explanations or apologies.`;
      
      // 3. Send the precise prompt to the AI.
      // Use a timeout to ensure the UI updates before the AI starts processing.
      setTimeout(() => processAndSendMessage(promptForAI), 50);
    }
  // We only want this to run when isFixing changes for the debugger.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [errorToFix, isFixing, avatar]); 


  const handleStopRecording = useCallback(() => {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state === "recording") {
          mediaRecorderRef.current.stop();
      }
      if (streamRef.current) {
          streamRef.current.getTracks().forEach(track => track.stop());
          streamRef.current = null;
      }
      setIsRecording(false);
  }, []);

  const handleStartRecording = useCallback(async () => {
    if (isRecording) {
      handleStopRecording();
      return;
    }
    
    try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        streamRef.current = stream;
        audioChunksRef.current = [];
        
        const recorder = new MediaRecorder(stream);
        mediaRecorderRef.current = recorder;

        recorder.ondataavailable = (event) => {
            if (event.data.size > 0) {
                audioChunksRef.current.push(event.data);
            }
        };

        recorder.onstop = async () => {
            if (audioChunksRef.current.length === 0) {
                console.warn("No audio recorded.");
                setIsTranscribing(false);
                return;
            }
            
            setIsTranscribing(true);
            const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
            audioChunksRef.current = [];

            if (audioBlob.size < 100) { // Simple check for empty audio
              console.warn("Recorded audio is too small or empty.");
              setIsTranscribing(false);
              return;
            }

            const reader = new FileReader();
            reader.readAsDataURL(audioBlob);
            reader.onloadend = async () => {
                const base64Audio = reader.result as string;
                if (!base64Audio) {
                    setIsTranscribing(false);
                    return;
                }
                try {
                    const { text } = await transcribeAudio({ audioDataUri: base64Audio });
                    if (text && text.trim()) {
                        // Crucially, only send the transcribed text to the chat.
                        await processAndSendMessage(text);
                    }
                } catch (error) {
                    console.error('Error transcribing audio:', error);
                    toast({ variant: 'destructive', title: 'Transcription Error', description: "Could not transcribe audio." });
                } finally {
                    setIsTranscribing(false);
                }
            };
        };

        recorder.start();
        setIsRecording(true);

    } catch (error) {
        console.error('Error accessing microphone:', error);
        toast({ variant: 'destructive', title: 'Microphone access denied or not available.' });
        setIsRecording(false);
    }
  }, [isRecording, handleStopRecording, processAndSendMessage, toast]);


  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({
      title: "Copied to clipboard!",
      description: "The message has been copied.",
    });
  };

  const handlePrint = (text: string, avatarName: string) => {
    const printWindow = window.open('', '_blank');
    if (printWindow) {
      printWindow.document.write(`
        <html>
          <head>
            <title>Print Conversation with ${avatarName}</title>
            <style>
              body { font-family: sans-serif; line-height: 1.5; color: #000; }
              .message { margin-bottom: 1rem; padding: 1rem; border-radius: 0.5rem; background-color: #f1f5f9; }
              .sender { font-weight: bold; margin-bottom: 0.5rem; }
            </style>
          </head>
          <body>
            <div class="message">
              <div class="sender">${avatarName}</div>
              <div>${text.replace(/\n/g, '<br>')}</div>
            </div>
          </body>
        </html>
      `);
      printWindow.document.close();
      printWindow.print();
    }
  };

  useEffect(() => {
    if (scrollAreaRef.current) {
        const viewport = scrollAreaRef.current.querySelector('div[data-radix-scroll-area-viewport]');
        if (viewport) {
            viewport.scrollTop = viewport.scrollHeight;
        }
    }
  }, [messages]);

  useEffect(() => {
    if (projectSummary && avatar && messages.length === 0 && avatar.id !== 'debugger-dan') {
      setIsLoading(true);
      const kickoffMessage = `Okay team, let's get started. Based on my conversation with the user, here's the project plan:\n\n**Project Brief:**\n${projectSummary}\n\n${avatar.name}, you're up. Please provide the complete, initial HTML code for the main application page based on this brief.`;
      
      const systemMessage: Message = {
        id: `system-${Date.now()}`,
        text: kickoffMessage,
        sender: 'avatar',
        timestamp: Date.now(),
      };
      setMessages(prev => [systemMessage]);

      setTimeout(async () => {
         try {
            const chatHistoryForAI = formatChatHistoryForAI([systemMessage]);
            const response = await generateAvatarResponse({
              avatarRole: avatar.role,
              identityContext: avatar.identityContext,
              chatHistory: chatHistoryForAI,
              userInput: "Based on the project brief, what is your first action? Please provide the full initial code for the main application page. Respond only with the code inside a markdown block.",
            });

            const avatarMessage: Message = {
              id: `avatar-${Date.now()}`,
              text: response.response,
              sender: 'avatar',
              timestamp: Date.now(),
            };
            setMessages(prevMessages => [...prevMessages, avatarMessage]);
            if (onCodeGenerated) {
              onCodeGenerated(response.response);
            }
          } catch (error) {
            console.error('Error generating avatar response:', error);
             toast({
              variant: "destructive",
              title: "Oh no! Something went wrong.",
              description: "There was a problem communicating with the AI. Please try again.",
            });
          } finally {
            setIsLoading(false);
          }
      }, 1000);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectSummary, avatar]);


  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await processAndSendMessage(input);
  };
  
  const getPlaceholder = () => {
    if (isRecording) return "Listening... Tap mic to stop.";
    if (isTranscribing) return "Transcribing...";
    if (isLoading) return "Thinking...";
    if (isFixing) return `${avatar?.name} is debugging the error...`;
    return `Chat with ${avatar?.name || 'developer'}...`
  };

  return (
    <AnimatePresence>
      {!avatar ? (
         <div className="flex flex-col items-center justify-center h-full text-center p-8 bg-transparent">
          <Bot className="w-16 h-16 text-muted-foreground mb-4" />
          <h2 className="text-2xl font-semibold text-foreground">Select an Avatar</h2>
          <p className="text-muted-foreground mt-2">
            Choose an avatar from the carousel above to begin your conversation.
          </p>
        </div>
      ) : (
        <motion.div
            key={avatar.id}
            initial={{ opacity: 0, scale: 0.8, y: 50 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.8, y: -50 }}
            transition={{ type: "spring", stiffness: 300, damping: 30, duration: 0.3 }}
            className="flex flex-col h-full bg-transparent"
        >
          <div className="flex items-center p-3 border-b border-border/20 gap-3">
             <UIAvatar className="h-10 w-10 border-2 border-primary/50">
              <AvatarImage src={avatar.image} alt={avatar.name} data-ai-hint={avatar.dataAiHint} />
              <AvatarFallback>{avatar.name.charAt(0)}</AvatarFallback>
            </UIAvatar>
            <div className="flex-1">
              <h2 className="font-semibold text-base text-foreground">{avatar.name}</h2>
              <div className="flex items-center gap-1.5">
                 <p className="text-xs font-medium text-primary flex items-center gap-1">
                  <Sparkles className="w-3 h-3" />
                  {avatar.role}
                </p>
              </div>
            </div>
            {projectSummary && (
               <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button variant="ghost" size="icon" className="h-8 w-8">
                          <FileText className="h-4 w-4" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent side="bottom" className="max-w-xs bg-background text-foreground border border-border shadow-lg p-4 rounded-lg">
                      <h4 className="font-bold mb-2">Project Brief</h4>
                      <p className="text-xs whitespace-pre-wrap">{projectSummary}</p>
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
            )}
          </div>

          <ScrollArea className="flex-1" ref={scrollAreaRef}>
             <div className="p-4 sm:p-6 space-y-6">
              {messages.map((message) => (
                <motion.div
                  key={message.id}
                  layout
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20, transition: { duration: 0.2 } }}
                  className={cn('flex flex-col gap-3 group', {
                    'items-end': message.sender === 'user',
                    'items-start': message.sender === 'avatar',
                  })}
                >
                  <div
                    className={cn('flex items-start gap-3 w-full', {
                      'justify-end': message.sender === 'user',
                    })}
                  >
                     {message.sender === 'avatar' && (
                        <UIAvatar className="h-8 w-8 flex-shrink-0">
                            <AvatarImage src={avatar.image} alt={avatar.name} data-ai-hint={avatar.dataAiHint} />
                            <AvatarFallback>{avatar.name.charAt(0)}</AvatarFallback>
                        </UIAvatar>
                     )}
                    <div
                      dir="auto"
                      className={cn(
                        'transition-all duration-300 p-3 shadow-sm max-w-[85%]',
                        message.sender === 'user'
                          ? 'bg-secondary text-secondary-foreground rounded-tr-sm rounded-b-lg rounded-tl-lg'
                          : 'bg-card text-card-foreground rounded-tl-sm rounded-b-lg rounded-tr-lg'
                      )}
                    >
                      <div className="prose prose-sm max-w-none dark:prose-invert">{renderFormattedText(message.text)}</div>
                    </div>
                    {message.sender === 'user' && (
                      <UIAvatar className="h-8 w-8 flex-shrink-0 bg-accent text-accent-foreground">
                        <AvatarFallback><User size={18}/></AvatarFallback>
                      </UIAvatar>
                    )}
                  </div>
                   {message.sender === 'avatar' && (
                    <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity ml-11">
                      <Button variant="ghost" size="icon" className="h-7 w-7 hover:bg-gray-200" onClick={() => handleCopy(message.text)}>
                        <Copy className="h-4 w-4 text-muted-foreground" />
                        <span className="sr-only">Copy message</span>
                      </Button>
                      <Button variant="ghost" size="icon" className="h-7 w-7 hover:bg-gray-200" onClick={() => handlePrint(message.text, avatar.name)}>
                        <Printer className="h-4 w-4 text-muted-foreground" />
                        <span className="sr-only">Print message</span>
                      </Button>
                    </div>
                  )}
                </motion.div>
              ))}
              {isLoading && (
                <motion.div 
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="flex items-start gap-3">
                   <UIAvatar className="h-8 w-8 flex-shrink-0">
                        <AvatarImage src={avatar.image} alt={avatar.name} data-ai-hint={avatar.dataAiHint} />
                        <AvatarFallback>{avatar.name.charAt(0)}</AvatarFallback>
                    </UIAvatar>
                  <div className="bg-card text-card-foreground p-3 rounded-lg flex items-center shadow-sm">
                      <Loader2 className="h-5 w-5 animate-spin text-primary"/>
                  </div>
                </motion.div>
              )}
            </div>
          </ScrollArea>
           <div className="px-3 py-2 border-t border-border/20">
            <form onSubmit={handleSubmit} className="relative w-full">
              <div className="relative flex items-center">
                 <Input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={getPlaceholder()}
                  disabled={isLoading || isRecording || isTranscribing || isFixing}
                  autoComplete="off"
                  className="pr-20 w-full bg-card/50 focus:bg-card"
                />
                <div className="absolute right-1 top-1/2 -translate-y-1/2 flex items-center">
                  <Button 
                    id="mic-button"
                    type="button"
                    variant="ghost" 
                    size="icon" 
                    className={cn("h-8 w-8", isRecording ? "text-red-500 animate-pulse" : "text-muted-foreground")}
                    onClick={handleStartRecording}
                    disabled={isLoading || isTranscribing || isFixing}
                  >
                    <Mic className="h-4 w-4" />
                  </Button>
                  <Button 
                    type="submit" 
                    disabled={isLoading || isRecording || isTranscribing || !input.trim() || isFixing} 
                    size="icon" 
                    variant="ghost" 
                    className="h-8 w-8"
                  >
                    {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                    <span className="sr-only">Send</span>
                  </Button>
                </div>
              </div>
            </form>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
