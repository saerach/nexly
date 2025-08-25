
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
import { Send, Bot, User, Loader2, Copy, Printer, Mic } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useToast } from "@/hooks/use-toast";
import { AnimatePresence, motion } from 'framer-motion';

interface ChatInterfaceProps {
  avatar: Avatar | null;
}

const locations = [
  // Middle East & North Africa
  "Cairo", "Baghdad", "Cordoba", "Alexandria", "Constantinople", "Fez", "Timbuktu", "Jerusalem", "Damascus", "Mecca", "Medina", "Isfahan", "Bukhara", "Samarkand", "Marrakesh", "Granada", "Algiers", "Tunis", "Petra", "Riyadh", "Doha", "Abu Dhabi", "Muscat", "Beirut", "Amman",
  // Europe
  "Athens", "Rome", "Florence", "Venice", "Paris", "London", "Istanbul", "Seville", "Toledo", "Moscow", "Stockholm", "Amsterdam", "Lisbon", "Dublin", "Vienna", "Prague", "Berlin", "Madrid", "Budapest", "Warsaw", "Copenhagen", "Oslo", "Helsinki", "Brussels",
  // Asia
  "Kyoto", "Xi'an", "Beijing", "Nanjing", "Delhi", "Agra", "Seoul", "Bangkok", "Jakarta", "Manila", "Hanoi", "Lahore", "Kolkata", "Hangzhou", "Tokyo", "Mumbai", "Singapore", "Kuala Lumpur", "Ho Chi Minh City", "Taipei",
  // Americas
  "Mexico City", "Cusco", "New York", "Rio de Janeiro", "Buenos Aires", "Lima", "Tenochtitlan", "Teotihuacan", "Boston", "Washington D.C.", "Toronto", "Vancouver", "Sao Paulo", "Bogota", "Santiago",
  // Africa (Sub-Saharan)
  "Great Zimbabwe", "Axum", "Kilwa Kisiwani", "Benin City", "Lalibela", "Mombasa", "Lagos", "Nairobi", "Johannesburg", "Cape Town", "Accra", "Dakar",
  // Oceania
  "Sydney", "Auckland", "Nan Madol", "Melbourne", "Wellington"
];

const formatChatHistoryForAI = (messages: Message[]): string => {
  return messages
    .map(msg => `${msg.sender === 'user' ? 'User' : 'Avatar'}: ${msg.text}`)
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
  
  const [messages, setMessages] = useLocalStorage<Message[]>(localStorageKey, []);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [isConversationMode, setIsConversationMode] = useState(false);
  const [location, setLocation] = useState('');
  
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const silenceTimerRef = useRef<NodeJS.Timeout | null>(null);
  const inactivityTimerRef = useRef<NodeJS.Timeout | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioPlayerRef = useRef<HTMLAudioElement | null>(null);

  const handleSendMessage = useCallback(async (messageText: string) => {
    if (!messageText.trim() || !avatar) {
       if (isConversationMode) {
        // eslint-disable-next-line @typescript-eslint/no-use-before-define
        startRecording();
       }
       return;
    }

    const userMessage: Message = {
      id: `user-${Date.now()}`,
      text: messageText,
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
      
      if (isConversationMode) {
        // eslint-disable-next-line @typescript-eslint/no-use-before-define
        await handlePlayAudio(response.response);
      }
    } catch (error) {
      console.error('Error generating avatar response:', error);
      toast({
        variant: "destructive",
        title: "Oh no! Something went wrong.",
        description: "There was a problem communicating with the AI. Please try again.",
      });
      const revertedMessages = messages.filter(m => m.id !== userMessage.id);
      setMessages(revertedMessages);
       if (isConversationMode) {
         // eslint-disable-next-line @typescript-eslint/no-use-before-define
         startRecording();
       }
    } finally {
      setIsLoading(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [avatar, messages, setMessages, toast, isConversationMode]);

  const handlePlayAudio = useCallback(async (text: string) => {
    if (!text.trim()) {
       if (isConversationMode) {
        // eslint-disable-next-line @typescript-eslint/no-use-before-define
        startRecording();
       }
       return;
    };
    setIsPlayingAudio(true);
    try {
        const { audioDataUri } = await textToSpeech({ text });
        if (audioPlayerRef.current) {
            audioPlayerRef.current.src = audioDataUri;
            audioPlayerRef.current.play();
        }
    } catch (error) {
        console.error('Error with TTS:', error);
        toast({ variant: "destructive", title: "Could not play audio" });
        setIsPlayingAudio(false);
        if (isConversationMode) {
          // eslint-disable-next-line @typescript-eslint/no-use-before-define
          startRecording();
        }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isConversationMode, toast]);

  const stopRecording = useCallback(() => {
    if (mediaRecorderRef.current?.state === "recording") {
      mediaRecorderRef.current.stop();
    }
    if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    setIsRecording(false);
  }, []);

  const resetInactivityTimer = useCallback(() => {
    if (inactivityTimerRef.current) clearTimeout(inactivityTimerRef.current);
    inactivityTimerRef.current = setTimeout(() => {
        if (isConversationMode) {
            console.log("Inactivity timeout, ending conversation mode.");
            // eslint-disable-next-line @typescript-eslint/no-use-before-define
            handleMicClick();
        }
    }, 120000); // 2 minutes
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isConversationMode]);

  const startSilenceDetection = useCallback(() => {
    if (!analyserRef.current || !isConversationMode || !mediaRecorderRef.current || mediaRecorderRef.current.state !== 'recording') return;
    
    const analyser = analyserRef.current;
    const dataArray = new Uint8Array(analyser.frequencyBinCount);
    let silenceStart = Date.now();

    const checkSilence = () => {
      if (!isRecording) return;
      
      analyser.getByteTimeDomainData(dataArray);
      const isSilent = dataArray.every(v => v === 128);

      if (isSilent) {
        if (Date.now() - silenceStart > 2000) { // 2 seconds of silence
          stopRecording();
          return; 
        }
      } else {
        silenceStart = Date.now();
        resetInactivityTimer();
      }
      
      if (isRecording) {
        requestAnimationFrame(checkSilence);
      }
    };
    
    requestAnimationFrame(checkSilence);
  }, [isConversationMode, isRecording, resetInactivityTimer, stopRecording]);
  
  const startRecording = useCallback(async () => {
    if (isRecording || isPlayingAudio) return;
  
    try {
      if (!audioContextRef.current || audioContextRef.current.state === 'closed') {
        audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
      }
      await audioContextRef.current.resume();
  
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      setIsRecording(true);
  
      const source = audioContextRef.current.createMediaStreamSource(stream);
      const analyser = audioContextRef.current.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      analyserRef.current = analyser;
  
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      const localAudioChunks: Blob[] = [];
  
      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          localAudioChunks.push(event.data);
        }
      };
  
      mediaRecorder.onstop = async () => {
        setIsRecording(false);
        if (localAudioChunks.length === 0) {
          setIsTranscribing(false);
          if (isConversationMode) startRecording();
          return;
        }
        setIsTranscribing(true);
  
        const audioBlob = new Blob(localAudioChunks, { type: 'audio/wav' });
        const reader = new FileReader();
        reader.readAsDataURL(audioBlob);
        reader.onloadend = async () => {
          const base64Audio = reader.result as string;
          try {
            const { text } = await transcribeAudio({ audioDataUri: base64Audio });
            if (text.trim()) {
              await handleSendMessage(text);
            } else {
               if (isConversationMode) startRecording();
            }
          } catch (error) {
            console.error('Error transcribing audio:', error);
            toast({ variant: 'destructive', title: 'Transcription Error' });
            if (isConversationMode) startRecording();
          } finally {
            setIsTranscribing(false);
          }
        };
      };
  
      mediaRecorder.start();
      startSilenceDetection();
      resetInactivityTimer();
    } catch (error) {
      console.error('Error accessing microphone:', error);
      toast({ variant: 'destructive', title: 'Microphone Error' });
      setIsRecording(false);
      setIsConversationMode(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isRecording, isPlayingAudio, isConversationMode, handleSendMessage, startSilenceDetection, resetInactivityTimer, toast]);

  const handleMicClick = useCallback(() => {
    const nextConversationState = !isConversationMode;
    setIsConversationMode(nextConversationState);

    if (nextConversationState) {
        startRecording();
    } else {
        stopRecording();
        if (inactivityTimerRef.current) clearTimeout(inactivityTimerRef.current);
        if (audioPlayerRef.current) {
          audioPlayerRef.current.pause();
          audioPlayerRef.current.src = "";
        }
        setIsPlayingAudio(false);
        if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
          audioContextRef.current.close();
        }
    }
  }, [isConversationMode, startRecording, stopRecording]);
  
  useEffect(() => {
    setLocation(locations[Math.floor(Math.random() * locations.length)]);
  }, [avatar]);

  useEffect(() => {
    if (scrollAreaRef.current) {
        const viewport = scrollAreaRef.current.querySelector('div[data-radix-scroll-area-viewport]');
        if (viewport) {
            viewport.scrollTop = viewport.scrollHeight;
        }
    }
  }, [messages]);
  
  useEffect(() => {
    const audioPlayer = new Audio();
    audioPlayerRef.current = audioPlayer;

    const handleAudioEnd = () => {
      setIsPlayingAudio(false);
      if (isConversationMode) {
        startRecording();
      }
    };
    
    audioPlayer.addEventListener('ended', handleAudioEnd);
    return () => {
        audioPlayer.removeEventListener('ended', handleAudioEnd);
        if (inactivityTimerRef.current) clearTimeout(inactivityTimerRef.current);
        stopRecording();
         if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
          audioContextRef.current.close().catch(e => console.error("Error closing AudioContext on unmount:", e));
         }
    };
  }, [isConversationMode, startRecording, stopRecording]);

  useEffect(() => {
    if (avatar && messages.length === 0 && !localStorage.getItem(localStorageKey)) {
        const stretchTest = async () => {
          if (!avatar) return;
          setIsLoading(true);
          const userMessage: Message = {
            id: `user-${Date.now()}`,
            text: "What do you consider your greatest contribution to humanity, and what is your vision for the future?",
            sender: 'user',
            timestamp: Date.now(),
          };

          const newMessages = [userMessage];
          setMessages(newMessages);

          try {
            const chatHistoryForAI = formatChatHistoryForAI(newMessages);
            const response = await generateAvatarResponse({
              avatarRole: avatar.role,
              identityContext: avatar.identityContext,
              chatHistory: chatHistoryForAI,
              userInput: userMessage.text,
            });

            const avatarMessage: Message = {
              id: `avatar-${Date.now()}`,
              text: response.response,
              sender: 'avatar',
              timestamp: Date.now(),
            };
            setMessages(prevMessages => [...prevMessages, avatarMessage]);
          } catch (error) {
            console.error('Error generating initial avatar response:', error);
            toast({
              variant: "destructive",
              title: "Oh no! Something went wrong.",
              description: "There was a problem communicating with the AI. Please try again.",
            });
            setMessages([]);
          } finally {
            setIsLoading(false);
          }
        };
        stretchTest();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [avatar, localStorageKey, setMessages, toast]);
  
  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await handleSendMessage(input);
  };
  
  const getPlaceholder = () => {
    if (isConversationMode) {
      if (isRecording) return "Listening...";
      if (isTranscribing) return "Transcribing...";
      if (isPlayingAudio) return "Speaking...";
      return "Click mic to start conversation...";
    }
    return "Talk to me...";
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
                <div className="h-2.5 w-2.5 rounded-full bg-green-500 animate-pulse"></div>
                 <p className="text-xs text-muted-foreground">
                  {location ? `Online at ${location}` : 'Online'}
                </p>
              </div>
            </div>
          </div>
          <div className="px-3 py-2 border-b border-border/20">
            <form onSubmit={handleSubmit} className="relative w-full">
              <div className="relative flex items-center">
                 <Input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={getPlaceholder()}
                  disabled={isLoading || isConversationMode}
                  autoComplete="off"
                  className="pr-20 w-full bg-card/50 focus:bg-card"
                />
                <div className="absolute right-1 top-1/2 -translate-y-1/2 flex items-center">
                  <Button 
                    id="mic-button"
                    type="button"
                    variant="ghost" 
                    size="icon" 
                    className={cn("h-8 w-8", isConversationMode ? "text-red-500 animate-pulse" : "text-muted-foreground")}
                    onClick={handleMicClick}
                    disabled={isLoading || (!isConversationMode && isPlayingAudio)}
                  >
                    <Mic className="h-4 w-4" />
                  </Button>
                  <Button 
                    type="submit" 
                    disabled={isLoading || isConversationMode || !input.trim()} 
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
                    className={cn('flex items-start gap-3', {
                      'justify-end': message.sender === 'user',
                    })}
                  >
                    <div
                      dir="auto"
                      className={cn(
                        'transition-all duration-300 p-3 shadow-sm',
                        message.sender === 'user'
                          ? 'bg-secondary text-secondary-foreground rounded-tr-sm rounded-b-lg rounded-tl-lg max-w-max'
                          : 'text-card-foreground w-full'
                      )}
                    >
                      <p className="whitespace-pre-wrap break-words leading-relaxed text-justify">{renderFormattedText(message.text)}</p>
                    </div>
                    {message.sender === 'user' && (
                      <UIAvatar className="h-8 w-8 flex-shrink-0 bg-accent text-accent-foreground">
                        <AvatarFallback><User size={18}/></AvatarFallback>
                      </UIAvatar>
                    )}
                  </div>
                   {message.sender === 'avatar' && (
                    <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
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
              {isLoading && messages[messages.length-1]?.sender === 'user' && (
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
        </motion.div>
      )}
    </AnimatePresence>
  );
}

    