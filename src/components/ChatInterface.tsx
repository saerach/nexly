
"use client";

import { useState, useRef, useEffect, useMemo, ReactNode } from 'react';
import type { Avatar, Message } from '@/lib/types';
import useLocalStorage from '@/hooks/useLocalStorage';
import { generateAvatarResponse } from '@/ai/flows/generate-avatar-response';
import { Avatar as UIAvatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Send, Bot, User, Loader2, Copy, Printer } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useToast } from "@/hooks/use-toast";
import { AnimatePresence, motion } from 'framer-motion';

interface ChatInterfaceProps {
  avatar: Avatar | null;
}

const formatChatHistoryForAI = (messages: Message[]): string => {
  return messages
    .slice(1) // Remove initial greeting from history for AI
    .map(msg => `${msg.sender === 'user' ? 'User' : 'Avatar'}: ${msg.text}`)
    .join('\n');
};

const renderFormattedText = (text: string): ReactNode[] => {
  const elements: ReactNode[] = [];
  let lastIndex = 0;

  // Split by newlines to handle paragraphs first
  const paragraphs = text.split('\n');

  paragraphs.forEach((paragraph, pIndex) => {
    // Then, process for bolding within each paragraph
    const boldRegex = /\*\*(.*?)\*\*/g;
    let match;
    let lastBoldIndex = 0;

    const paragraphElements: ReactNode[] = [];

    while ((match = boldRegex.exec(paragraph)) !== null) {
      // Add text before the bold part
      if (match.index > lastBoldIndex) {
        paragraphElements.push(paragraph.substring(lastBoldIndex, match.index));
      }
      // Add the bold part
      paragraphElements.push(<strong key={`${pIndex}-${lastBoldIndex}`}>{match[1]}</strong>);
      lastBoldIndex = boldRegex.lastIndex;
    }

    // Add any remaining text after the last bold part
    if (lastBoldIndex < paragraph.length) {
      paragraphElements.push(paragraph.substring(lastBoldIndex));
    }
    
    // Wrap the processed paragraph in a span and add a <br> if it's not the last one
    elements.push(
      <span key={pIndex}>
        {paragraphElements}
        {pIndex < paragraphs.length - 1 && <br />}
      </span>
    );
  });
  
  return elements;
};


export default function ChatInterface({ avatar }: ChatInterfaceProps) {
  const { toast } = useToast();
  const localStorageKey = avatar ? `chat-history-${avatar.id}` : '';
  
  const initialMessages: Message[] = useMemo(() => avatar ? [{
    id: 'greeting',
    text: avatar.greeting,
    sender: 'avatar',
    timestamp: Date.now(),
  }] : [], [avatar]);

  const [messages, setMessages] = useLocalStorage<Message[]>(localStorageKey, initialMessages);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const scrollAreaRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Scroll to bottom when messages change
    if (scrollAreaRef.current) {
        const viewport = scrollAreaRef.current.querySelector('div[data-radix-scroll-area-viewport]');
        if (viewport) {
            viewport.scrollTop = viewport.scrollHeight;
        }
    }
  }, [messages]);
  
  useEffect(() => {
    if (avatar) {
      setMessages(initialMessages);
    }
  }, [avatar, initialMessages, setMessages]);


  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || !avatar) return;

    const userMessage: Message = {
      id: `user-${Date.now()}`,
      text: input,
      sender: 'user',
      timestamp: Date.now(),
    };

    const newMessages = [...messages, userMessage];
    setMessages(newMessages);
    setInput('');
    setIsLoading(true);

    try {
      const chatHistoryForAI = formatChatHistoryForAI(newMessages);
      const response = await generateAvatarResponse({
        avatarRole: avatar.role,
        chatHistory: chatHistoryForAI,
        userInput: input,
      });

      const avatarMessage: Message = {
        id: `avatar-${Date.now()}`,
        text: response.response,
        sender: 'avatar',
        timestamp: Date.now(),
      };
      setMessages(prevMessages => [...prevMessages, avatarMessage]);
    } catch (error) {
      console.error('Error generating avatar response:', error);
      toast({
        variant: "destructive",
        title: "Oh no! Something went wrong.",
        description: "There was a problem communicating with the AI. Please try again.",
      });
       // remove the user message if AI fails
       setMessages(messages);
    } finally {
      setIsLoading(false);
    }
  };
  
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
              body { font-family: sans-serif; line-height: 1.5; }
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


  return (
    <AnimatePresence>
      {!avatar ? (
         <div className="flex flex-col items-center justify-center h-[60vh] text-center p-8 bg-muted/50">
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
            className="flex flex-col h-[60vh]"
        >
          <div className="flex items-start p-4 border-b border-border gap-4">
            <UIAvatar className="h-10 w-10">
              <AvatarImage src={avatar.image} alt={avatar.name} data-ai-hint={avatar.dataAiHint} />
              <AvatarFallback>{avatar.name.charAt(0)}</AvatarFallback>
            </UIAvatar>
            <div className="flex-1">
              <h2 className="font-semibold text-lg text-foreground mb-1">{avatar.name}</h2>
              <form onSubmit={handleSubmit} className="flex gap-2 w-full">
                <Input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Talk to me..."
                  disabled={isLoading}
                  autoComplete="off"
                />
                <Button type="submit" disabled={isLoading || !input.trim()} size="icon" variant="default">
                  {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                  <span className="sr-only">Send</span>
                </Button>
              </form>
            </div>
          </div>
          <ScrollArea className="flex-1 p-4 bg-muted/20" ref={scrollAreaRef}>
            <div className="space-y-6">
              {messages.map((message) => (
                <div
                  key={message.id}
                  className={cn('flex flex-col items-start gap-3 group', {
                    'items-end': message.sender === 'user',
                  })}
                >
                  <div
                    className={cn('flex items-start gap-3 w-full', {
                      'justify-end': message.sender === 'user',
                    })}
                  >
                    {message.sender === 'avatar' && (
                      <UIAvatar className="h-8 w-8 flex-shrink-0">
                        <AvatarImage src={avatar.image} alt={avatar.name} />
                        <AvatarFallback>{avatar.name.charAt(0)}</AvatarFallback>
                      </UIAvatar>
                    )}
                    <div
                      dir="auto"
                      className={cn(
                        'max-w-[95%] p-4 rounded-lg shadow-md',
                        message.sender === 'user'
                          ? 'bg-primary text-primary-foreground'
                          : 'bg-card text-card-foreground'
                      )}
                    >
                      <p className="text-base break-words leading-relaxed text-justify">{renderFormattedText(message.text)}</p>
                    </div>
                    {message.sender === 'user' && (
                      <UIAvatar className="h-8 w-8 flex-shrink-0 bg-accent text-accent-foreground">
                        <AvatarFallback><User size={18}/></AvatarFallback>
                      </UIAvatar>
                    )}
                  </div>
                   {message.sender === 'avatar' && (
                    <div className="flex items-center gap-2 ml-11 opacity-0 group-hover:opacity-100 transition-opacity">
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => handleCopy(message.text)}>
                        <Copy className="h-4 w-4 text-muted-foreground" />
                        <span className="sr-only">Copy message</span>
                      </Button>
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => handlePrint(message.text, avatar.name)}>
                        <Printer className="h-4 w-4 text-muted-foreground" />
                        <span className="sr-only">Print message</span>
                      </Button>
                    </div>
                  )}
                </div>
              ))}
              {isLoading && (
                <div className="flex items-start gap-3">
                  <UIAvatar className="h-8 w-8 flex-shrink-0">
                      <AvatarImage src={avatar.image} alt={avatar.name} />
                      <AvatarFallback>{avatar.name.charAt(0)}</AvatarFallback>
                  </UIAvatar>
                  <div className="bg-card text-card-foreground p-3 rounded-lg flex items-center shadow-sm">
                      <Loader2 className="h-5 w-5 animate-spin text-primary"/>
                  </div>
                </div>
              )}
            </div>
          </ScrollArea>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
