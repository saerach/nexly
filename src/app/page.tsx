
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
import { AnimatePresence, motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { Code, Smartphone } from 'lucide-react';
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
  };

  const handleCodeGenerated = (code: string) => {
    const codeBlockRegex = /```(tsx|typescript|jsx|javascript|html|css|dart)\n([\s\S]*?)```/g;
    const matches = [...code.matchAll(codeBlockRegex)];
    const extractedCode = matches.map(match => match[2]).join('\n\n');
    
    if(extractedCode) {
      setGeneratedCode(extractedCode);
      // Reset error state after new code is generated
      setErrorToFix(null);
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
      // Start with the first developer
      if (!selectedAvatar) {
        setSelectedAvatar(developers[0]);
      }
    
      const interval = setInterval(() => {
        if (document.hidden) return; // Don't cycle if the tab is not visible
        setSelectedAvatar(currentAvatar => {
          if (!currentAvatar) return developers[0];
          const currentIndex = developers.findIndex(d => d.id === currentAvatar.id);
          const nextIndex = (currentIndex + 1) % developers.length;
          return developers[nextIndex];
        });
      }, 7000); // Rotate every 7 seconds
    
      return () => clearInterval(interval);
    }, []);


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
                        errorToFix={errorToFix}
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
