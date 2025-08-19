
"use client";

import { useState, useRef, useEffect, ReactNode, useCallback } from 'react';
import type { Message } from '@/lib/types';
import { generateUniversalResponse } from '@/ai/flows/generate-universal-response';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Send, User, Loader2, Copy, Printer, Mic, Image as ImageIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useToast } from "@/hooks/use-toast";
import { AnimatePresence, motion } from 'framer-motion';
import Image from 'next/image';

const formatChatHistoryForAI = (messages: Message[]): string => {
  return messages
    .map(msg => `${msg.sender === 'user' ? 'User' : 'Assistant'}: ${msg.text}`)
    .join('\n');
};

const renderFormattedText = (text: string): ReactNode[] => {
  const elements: ReactNode[] = [];
  const boldRegex = /(\*\*|\*)(.*?)\1/g;
  const paragraphs = text.split('\n');

  paragraphs.forEach((paragraph, pIndex) => {
    let lastIndex = 0;
    const paragraphElements: ReactNode[] = [];
    let match;

    while ((match = boldRegex.exec(paragraph)) !== null) {
      if (match.index > lastIndex) {
        paragraphElements.push(paragraph.substring(lastIndex, match.index));
      }
      paragraphElements.push(<strong key={`${pIndex}-${lastIndex}`}>{match[2]}</strong>);
      lastIndex = boldRegex.lastIndex;
    }

    if (lastIndex < paragraph.length) {
      paragraphElements.push(paragraph.substring(lastIndex));
    }
    
    elements.push(
      <p key={pIndex} className="mb-2 last:mb-0">
        {paragraphElements}
      </p>
    );
  });
  
  return elements;
};


export default function UniversalChat() {
  const { toast } = useToast();
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [photoDataUri, setPhotoDataUri] = useState<string | null>(null);
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<any>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const handleSendMessage = useCallback(async (text: string, photo?: string | null) => {
    if (!text.trim() && !photo) return;
    setIsLoading(true);
    setInput('');
    setPhotoDataUri(null);

    const userMessage: Message = {
      id: `user-${Date.now()}`,
      text,
      sender: 'user',
      timestamp: Date.now(),
      photoDataUri: photo || undefined,
    };
    
    // Use a function for setMessages to ensure we have the latest state
    setMessages(prevMessages => [...prevMessages, userMessage]);

    try {
      // Pass the latest messages to the AI
      const chatHistoryForAI = formatChatHistoryForAI([...messages, userMessage]);
      const response = await generateUniversalResponse({
        chatHistory: chatHistoryForAI,
        userInput: text,
        photoDataUri: photo || undefined,
      });

      const assistantMessage: Message = {
        id: `avatar-${Date.now()}`,
        text: response.response,
        sender: 'avatar',
        timestamp: Date.now(),
      };
      setMessages(prevMessages => [...prevMessages, assistantMessage]);
    } catch (error) {
      console.error('Error generating universal response:', error);
      toast({
        variant: "destructive",
        title: "Oh no! Something went wrong.",
        description: "There was a problem communicating with the AI. Please try again.",
      });
      // Revert to previous state on error
      setMessages(messages);
    } finally {
      setIsLoading(false);
    }
  }, [messages, toast]);
  
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    handleSendMessage(input, photoDataUri);
  };
  
  useEffect(() => {
    if (typeof window !== 'undefined' && ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window)) {
      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      const recognition = new SpeechRecognition();
      
      recognition.continuous = true; // Keep listening
      recognition.interimResults = true;
      recognition.lang = 'en-US';

      let finalTranscript = '';

      recognition.onresult = (event: any) => {
        let interimTranscript = '';

        for (let i = event.resultIndex; i < event.results.length; ++i) {
          if (event.results[i].isFinal) {
            finalTranscript += event.results[i][0].transcript;
          } else {
            interimTranscript += event.results[i][0].transcript;
          }
        }
        
        setInput(finalTranscript + interimTranscript);
        
        if (finalTranscript.trim()) {
            handleSendMessage(finalTranscript.trim());
            finalTranscript = ''; // Reset for next utterance
        }
      };
      
      recognition.onerror = (event: any) => {
        if (event.error === 'aborted' || event.error === 'no-speech' || event.error === 'network') {
          console.warn('Speech recognition stopped or network issue.', event.error);
          return;
        }
        console.error("Speech recognition error", event.error);
        toast({
          variant: "destructive",
          title: "Speech Recognition Error",
          description: event.error,
        });
        setIsRecording(false);
      };

      recognition.onend = () => {
        // In continuous mode, onend is called when stop() is called.
        // We only want to set recording to false when the user manually stops it.
      };
      
      recognitionRef.current = recognition;
    }
  }, [toast, handleSendMessage]);

  useEffect(() => {
    if (scrollAreaRef.current) {
        const viewport = scrollAreaRef.current.querySelector('div[data-radix-scroll-area-viewport]');
        if (viewport) {
            viewport.scrollTop = viewport.scrollHeight;
        }
    }
  }, [messages]);

  const handleMicClick = () => {
    if (!recognitionRef.current) {
        toast({
        variant: "destructive",
        title: "Browser Not Supported",
        description: "Your browser does not support voice recognition.",
        });
        return;
    }

    if (isRecording) {
      try {
        recognitionRef.current.stop();
      } catch (e) {
        console.error("Error stopping recognition:", e)
      }
      setIsRecording(false);
    } else {
      try {
        setInput('');
        setPhotoDataUri(null);
        recognitionRef.current.start();
        setIsRecording(true);
      } catch (e: any) {
        if (e.name !== 'InvalidStateError') {
          console.error("Failed to start speech recognition:", e);
          toast({
            variant: "destructive",
            title: "Could not start recording",
            description: "Please check microphone permissions.",
          });
        }
      }
    }
  };
  
  const handleImageClick = () => {
    fileInputRef.current?.click();
  };

  const handleImageChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (loadEvent) => {
        setPhotoDataUri(loadEvent.target?.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({
      title: "Copied to clipboard!",
      description: "The message has been copied.",
    });
  };

  const handlePrint = (text: string) => {
    const printWindow = window.open('', '_blank');
    if (printWindow) {
      printWindow.document.write(`
        <html>
          <head>
            <title>Print Conversation</title>
            <style>
              body { font-family: sans-serif; line-height: 1.5; color: #000; }
              .message { margin-bottom: 1rem; padding: 1rem; border-radius: 0.5rem; background-color: #f1f5f9; }
              .sender { font-weight: bold; margin-bottom: 0.5rem; }
            </style>
          </head>
          <body>
            <div class="message">
              <div class="sender">Assistant</div>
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
    <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.3 }}
        className="flex flex-col h-full bg-transparent"
    >
      <ScrollArea className="flex-1" ref={scrollAreaRef}>
          <div className="p-4 sm:p-6 space-y-6">
          {messages.length === 0 && !isLoading && (
            <div className="flex flex-col items-center justify-center h-full text-center p-8 text-muted-foreground">
              <div className="w-16 h-16 mb-4" />
              <p className="mt-2">
                Ask me anything about religious or historical topics.
              </p>
            </div>
          )}
          <AnimatePresence>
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
              {message.sender === 'user' && (
                  <div
                  dir="auto"
                  className={cn(
                      'transition-all duration-300 p-3 shadow-sm max-w-[80%]',
                      'bg-secondary text-secondary-foreground rounded-tr-sm rounded-b-lg rounded-tl-lg'
                  )}
                  >
                    {message.photoDataUri && (
                      <Image src={message.photoDataUri} alt="User upload" width={200} height={200} className="rounded-md mb-2" />
                    )}
                    <p className="whitespace-pre-wrap break-words leading-relaxed">{message.text}</p>
                  </div>
              )}
              {message.sender === 'user' && (
                  <div className="h-8 w-8 flex-shrink-0 bg-accent text-accent-foreground rounded-full flex items-center justify-center">
                  <User size={18}/>
                  </div>
              )}

              {message.sender === 'avatar' && (
                  <div
                      dir="auto"
                      className='text-card-foreground w-full'
                  >
                      <div className="prose prose-sm max-w-none text-justify dark:prose-invert">
                          {renderFormattedText(message.text)}
                      </div>
                  </div>
              )}
              </div>
              {message.sender === 'avatar' && (
              <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                  <Button variant="ghost" size="icon" className="h-7 w-7 hover:bg-gray-200" onClick={() => handleCopy(message.text)}>
                  <Copy className="h-4 w-4 text-muted-foreground" />
                  <span className="sr-only">Copy message</span>
                  </Button>
                  <Button variant="ghost" size="icon" className="h-7 w-7 hover:bg-gray-200" onClick={() => handlePrint(message.text)}>
                  <Printer className="h-4 w-4 text-muted-foreground" />
                  <span className="sr-only">Print message</span>
                  </Button>
              </div>
              )}
          </motion.div>
          ))}
          </AnimatePresence>
          {isLoading && (
          <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex items-start gap-3">
              <div className="bg-card text-card-foreground p-3 rounded-lg flex items-center shadow-sm">
                  <Loader2 className="h-5 w-5 animate-spin text-primary"/>
              </div>
          </motion.div>
          )}
      </div>
      </ScrollArea>
      <div className="p-3 border-t border-border/20 flex justify-center">
           <form onSubmit={handleSubmit} className="relative w-4/5">
            {photoDataUri && (
                <div className="relative mb-2">
                  <Image src={photoDataUri} alt="Uploaded preview" width={80} height={80} className="rounded-md" />
                  <Button
                    size="icon"
                    variant="destructive"
                    className="absolute -top-2 -right-2 h-6 w-6 rounded-full"
                    onClick={() => setPhotoDataUri(null)}
                  >
                    <span className="text-xs">X</span>
                  </Button>
                </div>
              )}
            <div className="relative flex items-center">
              <Input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={isRecording ? "Listening..." : "Search for religious topics..."}
                disabled={isLoading}
                autoComplete="off"
                className="pr-24 w-full bg-card/50 focus:bg-card"
              />
              <div className="absolute right-1 top-1/2 -translate-y-1/2 flex items-center">
                 <Button 
                    type="button"
                    variant="ghost" 
                    size="icon" 
                    className={cn("h-8 w-8 text-muted-foreground hover:bg-[#45b6fe]/20 hover:text-[#45b6fe]", isRecording ? "text-red-500 animate-pulse" : "")}
                    onClick={handleMicClick}
                    disabled={isLoading}
                  >
                    <Mic className="h-4 w-4" />
                  </Button>
                  <Button 
                    type="button"
                    variant="ghost" 
                    size="icon" 
                    className="h-8 w-8 text-muted-foreground hover:bg-[#45b6fe]/20 hover:text-[#45b6fe]"
                    onClick={handleImageClick}
                    disabled={isLoading || isRecording}
                  >
                    <ImageIcon className="h-4 w-4" />
                  </Button>
                  <input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleImageChange}
                    className="hidden"
                    accept="image/*"
                  />
                  <Button 
                    type="submit" 
                    disabled={isLoading || isRecording || (!input.trim() && !photoDataUri)} 
                    size="icon" 
                    variant="ghost" 
                    className="h-8 w-8 bg-[#45b6fe] hover:bg-[#45b6fe]/90 text-white"
                  >
                    {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                    <span className="sr-only">Search</span>
                  </Button>
              </div>
            </div>
          </form>
      </div>
    </motion.div>
  );
}

    