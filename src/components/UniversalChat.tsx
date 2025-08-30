
"use client";

import { useState, useRef, useEffect, ReactNode, useCallback, FormEvent } from 'react';
import type { Message } from '@/lib/types';
import { generateUniversalResponse } from '@/ai/flows/generate-universal-response';
import { transcribeAudio } from '@/ai/flows/transcribe-audio';
import { textToSpeech } from '@/ai/flows/text-to-speech';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Send, User, Loader2, Copy, Printer, Mic, Image as ImageIcon, Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useToast } from "@/hooks/use-toast";
import { AnimatePresence, motion } from 'framer-motion';
import Image from 'next/image';
import { PAULA_AVATAR } from '@/lib/constants';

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

interface UniversalChatProps {
  onStartBuilding: (chatHistory: string) => void;
  isSummarizing: boolean;
}


export default function UniversalChat({ onStartBuilding, isSummarizing }: UniversalChatProps) {
  const { toast } = useToast();
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [photoDataUri, setPhotoDataUri] = useState<string | null>(null);
  const [hasConsulted, setHasConsulted] = useState(false);

  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  // Refs for recorder state
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);

  const processAndSendMessage = useCallback(async (text: string, photo?: string | null) => {
    if (!text.trim() && !photo) {
      return;
    }
    if (!hasConsulted) {
      setHasConsulted(true);
    }
    
    const currentInput = text;
    const currentPhoto = photo;

    const userMessage: Message = {
      id: `user-${Date.now()}`,
      text: currentInput,
      sender: 'user',
      timestamp: Date.now(),
      photoDataUri: currentPhoto || undefined,
    };
    
    setMessages(prev => [...prev, userMessage]);

    setInput('');
    setPhotoDataUri(null);
    setIsLoading(true);

    try {
      const chatHistoryForAI = formatChatHistoryForAI([...messages, userMessage]);
      const response = await generateUniversalResponse({
        chatHistory: chatHistoryForAI,
        userInput: currentInput,
        photoDataUri: currentPhoto || undefined,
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
       setMessages(prev => prev.filter(m => m.id !== userMessage.id));
    } finally {
      setIsLoading(false);
    }
  }, [messages, toast, hasConsulted]);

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
            
            if (audioBlob.size < 100) {
              console.warn("Recorded audio is empty.");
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
                        await processAndSendMessage(text, photoDataUri);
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
  }, [isRecording, handleStopRecording, processAndSendMessage, photoDataUri, toast]);
  
  useEffect(() => {
    if (scrollAreaRef.current) {
        const viewport = scrollAreaRef.current.querySelector('div[data-radix-scroll-area-viewport]');
        if (viewport) {
            viewport.scrollTop = viewport.scrollHeight;
        }
    }
  }, [messages]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await processAndSendMessage(input, photoDataUri);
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
  
  const getPlaceholder = () => {
    if (isRecording) return "Listening... Tap mic to stop.";
    if (isTranscribing) return "Transcribing...";
    return "Describe the app you want to build...";
  };

  return (
    <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.3 }}
        className="flex flex-col h-full bg-transparent"
    >
      <ScrollArea className="flex-1" ref={scrollAreaRef}>
          <div className="p-4 sm:p-6 space-y-6 min-h-full flex flex-col">
          {messages.length === 0 && !isLoading && (
            <div className="flex-grow flex flex-col items-center justify-center text-center p-8 text-muted-foreground">
               <div className="animated-rainbow-border mb-4">
                <Image 
                    src={PAULA_AVATAR.image}
                    alt={PAULA_AVATAR.name}
                    width={100} 
                    height={100} 
                    className="rounded-full bg-background p-1" 
                    data-ai-hint={PAULA_AVATAR.dataAiHint} />
               </div>
              <h2 className="text-xl font-headline font-bold text-foreground mb-1">Welcome! I'm {PAULA_AVATAR.name}.</h2>
              <p className="mt-2 max-w-md font-body">
                Describe the application you want to build, or upload a wireframe, and I'll help you get started.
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
                   <div className="flex items-start gap-3">
                     <Image src={PAULA_AVATAR.image} alt={PAULA_AVATAR.name} width={32} height={32} className="rounded-full" />
                      <div
                          dir="auto"
                          className='text-card-foreground w-full bg-card p-3 rounded-lg'
                      >
                          <div className="prose prose-sm max-w-none text-justify dark:prose-invert">
                              {renderFormattedText(message.text)}
                          </div>
                      </div>
                  </div>
              )}
              </div>
              {message.sender === 'avatar' && (
              <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity ml-11">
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
              <Image src={PAULA_AVATAR.image} alt={PAULA_AVATAR.name} width={32} height={32} className="rounded-full" />
              <div className="bg-card text-card-foreground p-3 rounded-lg flex items-center shadow-sm">
                  <Loader2 className="h-5 w-5 animate-spin text-primary"/>
              </div>
          </motion.div>
          )}
      </div>
      </ScrollArea>
       <div className="p-3 border-t border-border/20 flex flex-col items-center gap-3">
          {hasConsulted && (
             <motion.div initial={{opacity:0, y:10}} animate={{opacity:1, y:0}}>
              <Button onClick={() => onStartBuilding(formatChatHistoryForAI(messages))} disabled={isLoading || isSummarizing}>
                {isSummarizing ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Finalizing Plan...
                  </>
                ) : (
                  <>
                    <Sparkles className="mr-2 h-4 w-4" />
                    Let's Start Building
                  </>
                )}
              </Button>
            </motion.div>
          )}
           <form onSubmit={handleSubmit} className="relative w-full sm:w-4/5 lg:w-3/5">
            {photoDataUri && (
                <div className="relative mb-2 w-fit mx-auto">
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
                placeholder={getPlaceholder()}
                disabled={isLoading || isRecording || isTranscribing}
                autoComplete="off"
                className="pr-24 w-full bg-background/50 focus:bg-card border-primary/30 focus:border-primary focus:ring-primary/50"
              />
              <div className="absolute right-1 top-1/2 -translate-y-1/2 flex items-center">
                 <Button 
                    id="universal-mic-button"
                    type="button"
                    variant="ghost" 
                    size="icon" 
                    className={cn("h-8 w-8 text-muted-foreground hover:bg-primary/20 hover:text-primary", isRecording ? "text-red-500 animate-pulse" : "")}
                    onClick={handleStartRecording}
                    disabled={isLoading || isTranscribing}
                  >
                    <Mic className="h-4 w-4" />
                  </Button>
                  <Button 
                    type="button"
                    variant="ghost" 
                    size="icon" 
                    className="h-8 w-8 text-muted-foreground hover:bg-primary/20 hover:text-primary"
                    onClick={handleImageClick}
                    disabled={isLoading || isRecording || isTranscribing}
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
                    disabled={isLoading || isRecording || isTranscribing || (!input.trim() && !photoDataUri)} 
                    size="icon" 
                    variant="ghost" 
                    className="h-8 w-8 bg-primary hover:bg-primary/90 text-primary-foreground"
                  >
                    {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                    <span className="sr-only">Send</span>
                  </Button>
              </div>
            </div>
          </form>
      </div>
    </motion.div>
  );
}
