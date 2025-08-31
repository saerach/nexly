
"use client";

import { useState, useRef, useEffect, ReactNode, useCallback } from 'react';
import type { Avatar, Message } from '@/lib/types';
import { generateAvatarResponse } from '@/ai/flows/generate-avatar-response';
import { Avatar as UIAvatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Send, User, Loader2, Bot } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useToast } from "@/hooks/use-toast";
import { AnimatePresence, motion } from 'framer-motion';

interface TeamChatProps {
  projectManager: Avatar;
  team: Avatar[];
  projectSummary: string | null;
  onCodeGenerated: (code: string) => void;
  errorToFix?: string | null;
  isFixing?: boolean;
  onFixHandled: () => void;
}

const formatChatHistoryForAI = (messages: Message[]): string => {
  return messages
    .map(msg => {
      if (msg.sender === 'user') {
        return `User: ${msg.text}`;
      }
      return `${msg.avatar?.name} (${msg.avatar?.role}): ${msg.text}`;
    })
    .join('\n');
};

const renderFormattedText = (text: string): ReactNode => {
    const codeBlockRegex = /```(tsx|typescript|jsx|javascript|html|css|)\n([\s\S]*?)```/g;
    const parts = text.split(codeBlockRegex);
    
    return (
        <div>
            {parts.map((part, index) => {
                const isCode = index % 3 === 2;
                if (isCode) {
                    const lang = parts[index-1] || 'bash';
                    return <pre key={index} className="bg-gray-800 text-white p-2 rounded-md my-2 overflow-x-auto"><code className={`language-${lang}`}>{part.trim()}</code></pre>;
                } else {
                    return <div key={index} className="whitespace-pre-wrap break-words">{part}</div>;
                }
            })}
        </div>
    );
};


export default function TeamChat({ projectManager, team, projectSummary, onCodeGenerated, errorToFix, isFixing, onFixHandled }: TeamChatProps) {
  const { toast } = useToast();
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const isMounted = useRef(false);

  const determineNextSpeaker = useCallback((lastMessage: Message): Avatar | null => {
    const text = lastMessage.text.toLowerCase();
    const lastSpeaker = lastMessage.avatar;

    // If an error is being fixed, the next speaker is always Debugger Dan.
    if (isFixing) {
        return team.find(m => m.id === 'debugger-dan') || null;
    }

    // Find key roles from the team prop
    const frontendDev = team.find(m => m.role.toLowerCase().includes('frontend'));
    const backendDev = team.find(m => m.role.toLowerCase().includes('backend') || m.role.toLowerCase().includes('api'));
    const qaTester = team.find(m => m.role.toLowerCase().includes('qa') || m.role.toLowerCase().includes('testing'));

    if (lastSpeaker?.id === projectManager.id) {
      return frontendDev || null;
    }
    if (text.includes('```')) { // Code was just generated
      return qaTester || null;
    }
    if (lastSpeaker?.id === qaTester?.id && (text.includes('looks good') || text.includes('no issues'))) {
      return null; // Conversation ends
    }
    if (text.includes('api') && lastSpeaker?.id !== backendDev?.id) {
      return backendDev || null;
    }
    if (lastSpeaker?.id === backendDev?.id) {
        return frontendDev || null;
    }
    
    // Default to frontend if logic is unclear or after QA finds issues
    return frontendDev || null;

  }, [team, projectManager, isFixing]);

  const runConversation = useCallback(async (initialMessages: Message[]) => {
    let currentMessages = [...initialMessages];
    let nextSpeaker = determineNextSpeaker(currentMessages[currentMessages.length-1]);
    let conversationLimit = 10;
    
    setIsLoading(true);
    while(nextSpeaker && conversationLimit > 0) {
        const chatHistoryForAI = formatChatHistoryForAI(currentMessages);
        
        try {
            const response = await generateAvatarResponse({
                avatarRole: nextSpeaker.role,
                identityContext: nextSpeaker.identityContext,
                chatHistory: chatHistoryForAI,
                userInput: currentMessages[currentMessages.length-1].text,
            });

            const avatarMessage: Message = {
                id: `avatar-${Date.now()}`,
                text: response.response,
                sender: 'avatar',
                timestamp: Date.now(),
                avatar: nextSpeaker,
            };

            setMessages(prev => [...prev, avatarMessage]);
            currentMessages.push(avatarMessage);
            
            const codeBlockRegex = /```(tsx|typescript|jsx|javascript|html|css|)\n([\s\S]*?)```/g;
            const matches = [...response.response.matchAll(codeBlockRegex)];
            if (matches.length > 0) {
                const extractedCode = matches.map(match => match[2]).join('\n\n').trim();
                onCodeGenerated(extractedCode);
            }

            nextSpeaker = determineNextSpeaker(avatarMessage);

        } catch (error) {
            console.error(`Error generating response for ${nextSpeaker.name}:`, error);
            toast({
                variant: "destructive",
                title: "Team Communication Error",
                description: `There was a problem with ${nextSpeaker.name}. Please try again.`,
            });
            nextSpeaker = null; // End conversation on error
        } finally {
            conversationLimit--;
        }
    }
    setIsLoading(false);
  }, [determineNextSpeaker, onCodeGenerated, toast]);


  useEffect(() => {
    // This effect should only run once on mount if there's a project summary.
    if (!projectSummary || isMounted.current) return;
    isMounted.current = true;
    
    const firstSpeaker = team.find(m => m.role.toLowerCase().includes('frontend')) || projectManager;
    const kickoffMsg: Message = {
      id: `system-${Date.now()}`,
      sender: 'avatar',
      avatar: projectManager,
      text: `Okay team, let's kick off this project. I've spoken with the user and synthesized their requirements.\n\n**Project Brief:**\n${projectSummary}\n\n${firstSpeaker.name}, please start us off by generating the initial code based on this brief. Respond only with the code.`,
      timestamp: Date.now(),
    };
    
    setMessages([kickoffMsg]);
    setTimeout(() => runConversation([kickoffMsg]), 50);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectSummary]);

   useEffect(() => {
    // This effect handles the error fixing flow.
    if (errorToFix && isFixing && !isLoading) {
      const debuggerDan = team.find(a => a.id === 'debugger-dan');
      if (!debuggerDan) return;

      const errorPrompt = `**Critical System Alert: Bug Detected!**\n\nHi Team,\n\nThe live preview has thrown an error. Debugger Dan, please take the lead on this.\n\n**Error Details:**\n\`\`\`\n${errorToFix}\n\`\`\`\n\nDan, please analyze the stack trace and provide the complete, corrected code to resolve this issue.`;
      
      const errorMsg: Message = {
        id: `error-${Date.now()}`,
        sender: 'avatar',
        avatar: projectManager, // PM announces the issue
        text: errorPrompt,
        timestamp: Date.now(),
      };

      const newMessages = [...messages, errorMsg];
      setMessages(newMessages);
      onFixHandled(); // Signal that we've started handling the fix.
      setTimeout(() => runConversation(newMessages), 50);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [errorToFix, isFixing]);


  useEffect(() => {
    if (scrollAreaRef.current) {
      const viewport = scrollAreaRef.current.querySelector('div[data-radix-scroll-area-viewport]');
      if (viewport) {
        viewport.scrollTop = viewport.scrollHeight;
      }
    }
  }, [messages]);

  const handleUserSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isLoading) return;

    const userMessage: Message = {
      id: `user-${Date.now()}`,
      text: input,
      sender: 'user',
      timestamp: Date.now(),
    };
    
    const newMessages = [...messages, userMessage];
    setMessages(newMessages);
    setInput('');

    runConversation(newMessages);
  };

  return (
    <div className="flex flex-col h-full bg-transparent">
      <div className="p-3 border-b border-border/20 text-center">
        <h2 className="font-semibold text-base text-foreground font-headline flex items-center justify-center gap-2">
            <Bot className="w-5 h-5" />
            AI Team Collaboration
        </h2>
        <p className="text-xs text-muted-foreground">The AI team is working on your app.</p>
      </div>

      <ScrollArea className="flex-1" ref={scrollAreaRef}>
        <div className="p-4 sm:p-6 space-y-6">
          <AnimatePresence>
            {messages.map((message) => (
              <motion.div
                key={message.id}
                layout
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20, transition: { duration: 0.2 } }}
                className={cn('flex flex-col gap-2', {
                  'items-end': message.sender === 'user',
                  'items-start': message.sender === 'avatar',
                })}
              >
                  {message.sender === 'avatar' && message.avatar ? (
                     <div className="p-3 shadow-sm rounded-lg max-w-[85%] bg-card text-card-foreground rounded-tl-sm">
                      <div className="flex items-center gap-3 mb-2">
                         <UIAvatar className="h-8 w-8 flex-shrink-0 border-2 border-primary/20">
                          <AvatarImage src={message.avatar?.image} alt={message.avatar?.name} data-ai-hint={message.avatar?.dataAiHint} />
                          <AvatarFallback>{message.avatar?.name.charAt(0)}</AvatarFallback>
                        </UIAvatar>
                        <div>
                          <p className="font-bold text-sm text-primary">{message.avatar?.name}</p>
                          <p className="text-xs text-muted-foreground">{message.avatar?.role}</p>
                        </div>
                      </div>
                      {renderFormattedText(message.text)}
                    </div>
                  ) : (
                    <div className="flex items-start gap-3 justify-end w-full">
                       <div
                        className={cn(
                          'p-3 shadow-sm rounded-lg max-w-[85%] bg-secondary text-secondary-foreground rounded-tr-sm'
                        )}
                      >
                         <div className="whitespace-pre-wrap break-words">{message.text}</div>
                      </div>
                       <UIAvatar className="h-8 w-8 flex-shrink-0 bg-accent text-accent-foreground">
                        <AvatarFallback><User size={18} /></AvatarFallback>
                      </UIAvatar>
                    </div>
                  )}
              </motion.div>
            ))}
          </AnimatePresence>
          {isLoading && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex items-center gap-2 text-muted-foreground text-sm pl-4"
            >
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>AI team is thinking...</span>
            </motion.div>
          )}
        </div>
      </ScrollArea>

      <div className="px-3 py-2 border-t border-border/20">
        <form onSubmit={handleUserSubmit} className="relative w-full">
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Provide direction to the team..."
            disabled={isLoading}
            autoComplete="off"
            className="pr-10 w-full bg-card/50 focus:bg-card"
          />
          <Button
            type="submit"
            disabled={isLoading || !input.trim()}
            size="icon"
            variant="ghost"
            className="absolute right-1 top-1/2 -translate-y-1/2 h-8 w-8"
          >
            {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            <span className="sr-only">Send</span>
          </Button>
        </form>
      </div>
    </div>
  );
}
