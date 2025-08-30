
"use client";

import { useState, useRef, useEffect, KeyboardEvent } from 'react';
import { generateTerminalResponse } from '@/ai/flows/generate-terminal-response';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Input } from '@/components/ui/input';
import { Terminal as TerminalIcon, ChevronRight, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useToast } from "@/hooks/use-toast";

interface TerminalLine {
  type: 'command' | 'response';
  text: string;
}

export default function Terminal() {
  const { toast } = useToast();
  const [lines, setLines] = useState<TerminalLine[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const formatHistoryForAI = (): string => {
    return lines.map(line =>
      line.type === 'command' ? `> ${line.text}` : line.text
    ).join('\n');
  };

  const handleSubmit = async () => {
    if (!input.trim()) return;

    const commandText = input;
    const newCommand: TerminalLine = { type: 'command', text: commandText };
    setLines(prev => [...prev, newCommand]);
    setInput('');
    setIsLoading(true);

    try {
      const response = await generateTerminalResponse({
        command: commandText,
        commandHistory: formatHistoryForAI(),
      });
      const newResponse: TerminalLine = { type: 'response', text: response.response };
      setLines(prev => [...prev, newResponse]);
    } catch (error) {
      console.error('Error generating terminal response:', error);
      toast({
        variant: "destructive",
        title: "Terminal Error",
        description: "The AI assistant failed to respond. Please try again.",
      });
      const errorResponse: TerminalLine = { type: 'response', text: `Error: Could not execute command "${commandText}"` };
      setLines(prev => [...prev, errorResponse]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      handleSubmit();
    }
  };

  useEffect(() => {
    if (scrollAreaRef.current) {
        const viewport = scrollAreaRef.current.querySelector('div[data-radix-scroll-area-viewport]');
        if (viewport) {
            viewport.scrollTop = viewport.scrollHeight;
        }
    }
  }, [lines]);

  useEffect(() => {
    if (!isLoading) {
      inputRef.current?.focus();
    }
  }, [isLoading]);

  return (
    <div className="h-full w-full bg-[#1e1e1e] text-white font-code flex flex-col" onClick={() => inputRef.current?.focus()}>
      <ScrollArea className="flex-1 p-4" ref={scrollAreaRef}>
        <div className="space-y-2 text-sm">
           <div className="flex items-center gap-2">
            <TerminalIcon className="w-5 h-5 text-primary" />
            <p>GenAI Terminal Assistant [Version 1.0]</p>
           </div>
           <p>(c) Mlyonix Workstation. All rights reserved.</p>
           <p>Enter a command or ask a question to get started...</p>
           <br/>
          {lines.map((line, index) => (
            <div key={index}>
              {line.type === 'command' ? (
                <div className="flex items-center gap-2">
                  <span className="text-green-400">~/mate-app $</span>
                  <span>{line.text}</span>
                </div>
              ) : (
                <div className="whitespace-pre-wrap text-muted-foreground">{line.text}</div>
              )}
            </div>
          ))}
           {isLoading && (
              <div className="flex items-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin text-primary"/>
                <span className="text-muted-foreground">Executing...</span>
              </div>
            )}
        </div>
      </ScrollArea>
      <div className="flex items-center gap-2 p-2 border-t border-border/20">
        <ChevronRight className="h-5 w-5 text-primary" />
        <Input
          ref={inputRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Enter command..."
          disabled={isLoading}
          className="w-full bg-transparent border-none focus-visible:ring-0 focus-visible:ring-offset-0 text-white placeholder:text-muted-foreground"
          autoComplete="off"
        />
      </div>
    </div>
  );
}
