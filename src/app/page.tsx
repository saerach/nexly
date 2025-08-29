
"use client";

import { useState, useEffect, useCallback } from 'react';
import type { Avatar } from '@/lib/types';
import { AVATARS } from '@/lib/constants';
import AvatarCarousel from '@/components/AvatarCarousel';
import ChatInterface from '@/components/ChatInterface';
import UniversalChat from '@/components/UniversalChat';
import CodeEditor from '@/components/CodeEditor';
import MobilePreview from '@/components/MobilePreview';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { AnimatePresence, motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { Code, Smartphone, Bug } from 'lucide-react';
import { summarizeChatHistory } from '@/ai/flows/summarize-chat-history';

type AppState = 'consulting' | 'building';

export default function Home() {
  const [appState, setAppState] = useState<AppState>('consulting');
  const [selectedAvatar, setSelectedAvatar] = useState<Avatar | null>(null);
  const [generatedCode, setGeneratedCode] = useState<string>("");
  const [previewKey, setPreviewKey] = useState(Date.now());
  const [hasConsulted, setHasConsulted] = useState(false);
  const [projectSummary, setProjectSummary] = useState<string | null>(null);
  const [isSummarizing, setIsSummarizing] = useState(false);
  const [errorToFix, setErrorToFix] = useState<string | null>(null);
  const [isFixing, setIsFixing] = useState(false);

  // Listen for errors from the iframe
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) {
        // Ignore messages from other origins
        return;
      }
      if (event.data.type === 'PREVIEW_ERROR') {
        const errorMessage = `An error occurred in the live preview: ${event.data.error.message}. Stack: ${event.data.error.stack}`;
        setErrorToFix(errorMessage);
        setIsFixing(false); // Reset fixing state if a new error comes in
      }
    };

    window.addEventListener('message', handleMessage);

    return () => {
      window.removeEventListener('message', handleMessage);
    };
  }, []);

  const handleGoHome = () => {
    setSelectedAvatar(null);
    setAppState('consulting');
    setProjectSummary(null);
    setErrorToFix(null);
    setIsFixing(false);
  };

  const handleCodeGenerated = (code: string) => {
    const codeBlockRegex = /```(tsx|typescript|jsx|javascript|html|css)\n([\s\S]*?)```/g;
    const matches = [...code.matchAll(codeBlockRegex)];
    let extractedCode = matches.map(match => match[2]).join('\n\n').trim();

    // Fallback: If no code blocks are found, assume the whole response is code if it looks like it.
    if (!extractedCode) {
      const lowerCaseCode = code.toLowerCase();
      // A simple heuristic: if the response includes common code characters and doesn't sound like a regular chat message.
      if (
        (code.includes('<') || code.includes('{') || code.includes('(') || code.includes('=>')) &&
        !lowerCaseCode.includes('sure, here is the code') && 
        !lowerCaseCode.includes('let me know if you') &&
        !lowerCaseCode.includes('i can help with that') &&
        !lowerCaseCode.includes('what seems to be the problem')
      ) {
         extractedCode = code;
      }
    }
    
    if(extractedCode) {
      setGeneratedCode(extractedCode);
      // Reset error state after new code is generated
      if (isFixing) {
        setErrorToFix(null);
        setIsFixing(false);
      }
      setTimeout(() => {
        setPreviewKey(Date.now());
      }, 1000);
    }
  };
  
  const handleStartBuilding = async (chatHistory: string) => {
    setIsSummarizing(true);
    try {
      const summary = await summarizeChatHistory({
        chatHistory: chatHistory,
        avatarRole: 'Product Manager',
      });
      setProjectSummary(summary.summary);
      setAppState('building');
    } catch (error) {
      console.error("Error summarizing history:", error);
      // Fallback to starting without a summary
      setAppState('building');
    } finally {
      setIsSummarizing(false);
    }
  };

  const handleFixError = () => {
    const debuggerAvatar = AVATARS.find(a => a.id === 'debugger-dan');
    if (debuggerAvatar) {
      setSelectedAvatar(debuggerAvatar);
      setIsFixing(true); // Set a flag to indicate we are in "fixing" mode
    }
  };

  const handleConsultation = () => {
    if (!hasConsulted) {
      setHasConsulted(true);
    }
  };

  const ConsultingContent = () => (
    <motion.div
      key="consulting-phase"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      transition={{ duration: 0.5 }}
      className="flex-grow grid grid-cols-1 lg:grid-cols-3 gap-4 min-h-0"
    >
      <div className="lg:col-span-2 flex flex-col min-h-0">
        <Card className="w-full shadow-lg rounded-xl overflow-hidden border-2 border-border flex-grow bg-card/50 backdrop-blur-sm">
          <CardContent className="p-0 h-full">
            <UniversalChat 
              onStartBuilding={handleStartBuilding}
              onConsultation={handleConsultation}
              hasConsulted={hasConsulted}
              isSummarizing={isSummarizing}
            />
          </CardContent>
        </Card>
      </div>
      <div className="lg:col-span-1 flex-col min-h-0 hidden lg:flex">
         <Card className="w-full shadow-lg rounded-xl overflow-hidden border-2 border-border flex-grow bg-card/50 backdrop-blur-sm">
            <div className="p-3 border-b flex items-center gap-2 text-muted-foreground">
              <Smartphone className="w-5 h-5" />
              <h2 className="font-semibold text-base font-headline">Live Preview</h2>
            </div>
            <CardContent className="p-0 h-full">
              <MobilePreview iframeKey={previewKey} />
            </CardContent>
          </Card>
      </div>
    </motion.div>
  );

  const BuildingContent = () => {
    const developers = AVATARS.filter(a => a.id !== 'pm-paula');

    useEffect(() => {
       // Don't auto-rotate if an error is being fixed
      if (isFixing || errorToFix) return;

      // Start with the first developer
      if (!selectedAvatar || selectedAvatar.id === 'debugger-dan') {
        setSelectedAvatar(developers.find(d => d.id !== 'debugger-dan') || developers[0]);
      }
    
      const interval = setInterval(() => {
        if (document.hidden || isFixing || errorToFix) return; // Don't cycle if tab is hidden or fixing error
        
        setSelectedAvatar(currentAvatar => {
          const nonDebuggerDevs = developers.filter(d => d.id !== 'debugger-dan');
          if (!currentAvatar || currentAvatar.id === 'debugger-dan') return nonDebuggerDevs[0];

          const currentIndex = nonDebuggerDevs.findIndex(d => d.id === currentAvatar.id);
          const nextIndex = (currentIndex + 1) % nonDebuggerDevs.length;
          return nonDebuggerDevs[nextIndex];
        });
      }, 7000); // Rotate every 7 seconds
    
      return () => clearInterval(interval);
    }, [isFixing, errorToFix]);


    return (
     <motion.div
        key="building-content"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -20 }}
        transition={{ duration: 0.5 }}
        className="flex-grow flex flex-col min-h-0"
      >
        <motion.div layout className="mb-2">
            <AvatarCarousel
              avatars={developers} // Exclude PM
              selectedAvatar={selectedAvatar}
              onSelectAvatar={setSelectedAvatar}
            />
        </motion.div>
        
        {errorToFix && !isFixing && (
          <motion.div 
            className="flex justify-center items-center gap-4 my-2 p-3 bg-destructive/20 text-destructive-foreground border border-destructive rounded-lg"
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <Bug className="w-6 h-6" />
            <p className="font-semibold">An error was detected in the preview!</p>
            <Button onClick={handleFixError} variant="destructive">
              Ask Dan to Fix This
            </Button>
          </motion.div>
        )}

        <AnimatePresence mode="wait">
        {selectedAvatar ? (
             <motion.div
              key={selectedAvatar.id}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.3 }}
              className="flex-grow flex flex-col min-h-0"
            >
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 flex-grow min-h-0">
                <div className="lg:col-span-1 flex flex-col min-h-0">
                  <Card className="w-full shadow-lg rounded-xl overflow-hidden border-2 border-border flex-grow bg-card/50 backdrop-blur-sm">
                    <CardContent className="p-0 h-full">
                      <ChatInterface 
                        key={selectedAvatar?.id} 
                        avatar={selectedAvatar!}
                        onCodeGenerated={handleCodeGenerated}
                        projectSummary={projectSummary}
                        errorToFix={isFixing ? errorToFix : null}
                        isFixing={isFixing}
                      />
                    </CardContent>
                  </Card>
                </div>
                <div className="lg:col-span-1 flex flex-col min-h-0">
                  <Card className="w-full shadow-lg rounded-xl overflow-hidden border-2 border-border flex-grow bg-card/50 backdrop-blur-sm">
                    <div className="p-3 border-b flex items-center gap-2 text-muted-foreground">
                      <Code className="w-5 h-5" />
                      <h2 className="font-semibold text-base font-headline">Code Editor</h2>
                    </div>
                    <CardContent className="p-0 h-full">
                      <CodeEditor code={generatedCode} />
                    </CardContent>
                  </Card>
                </div>
                <div className="lg:col-span-1 flex flex-col min-h-0">
                  <Card className="w-full shadow-lg rounded-xl overflow-hidden border-2 border-border flex-grow bg-card/50 backdrop-blur-sm">
                      <div className="p-3 border-b flex items-center gap-2 text-muted-foreground">
                      <Smartphone className="w-5 h-5" />
                      <h2 className="font-semibold text-base font-headline">Live Preview</h2>
                    </div>
                    <CardContent className="p-0 h-full">
                      <MobilePreview iframeKey={previewKey} code={generatedCode} />
                    </CardContent>
                  </Card>
                </div>
              </div>
            </motion.div>
        ) : (
          // This part is now less likely to be seen, but kept as a fallback
          <motion.div
            key="select-avatar-prompt"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex-grow flex flex-col items-center justify-center text-center text-muted-foreground"
          >
            <p className="text-lg font-medium">Initializing development team...</p>
          </motion.div>
        )}
        </AnimatePresence>
      </motion.div>
    )
  };

  return (
    <motion.main
      layout
      className={cn(
        "flex w-full flex-col items-center text-foreground transition-all duration-500 ease-in-out h-screen",
        "bg-gradient-to-br from-purple-900/40 via-background to-background relative"
      )}
    >
      <div className="absolute inset-0 z-0">
        <div className="absolute bottom-0 left-[-20%] right-0 top-[-10%] h-[500px] w-[500px] rounded-full bg-[radial-gradient(circle_farthest-side,hsl(var(--primary)/0.15),rgba(255,255,255,0))]"></div>
        <div className="absolute bottom-0 right-[-20%] top-[-10%] h-[500px] w-[500px] rounded-full bg-[radial-gradient(circle_farthest-side,hsl(var(--accent)/0.15),rgba(255,255,255,0))]"></div>
      </div>

      <div className="w-full max-w-screen-2xl mx-auto pt-4 md:pt-8 px-4 md:px-8 flex-grow flex flex-col min-h-0 z-10">
        <motion.div layout>
          <header className="text-center mb-4 cursor-pointer" onClick={handleGoHome}>
            <h1 className="text-4xl md:text-5xl font-black font-headline tracking-tight text-glow">
              MATE app studio
            </h1>
            <p className="text-muted-foreground mt-0.3 text-lg font-body">
              {appState !== 'consulting' && 'Your AI-powered mobile development team.'}
            </p>
          </header>
        </motion.div>
        
        <AnimatePresence mode="wait">
          {appState === 'consulting' ? (
            <ConsultingContent />
          ) : (
            <BuildingContent />
          )}
        </AnimatePresence>
      </div>
       <footer className="w-full text-center text-muted-foreground text-[10px] flex-shrink-0 pt-2 pb-1 font-code z-10">
        made by mlyonet.com copyright 2025
      </footer>
    </motion.main>
  );
}

    