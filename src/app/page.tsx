
"use client";

import { useState, useEffect, useCallback } from 'react';
import type { Avatar } from '@/lib/types';
import { AVATARS, WEB_AVATARS } from '@/lib/constants';
import UniversalChat from '@/components/UniversalChat';
import CodeEditor from '@/components/CodeEditor';
import MobilePreview from '@/components/MobilePreview';
import WebPreview from '@/components/WebPreview';
import TeamChat from '@/components/TeamChat';
import ChatInterface from '@/components/ChatInterface';
import AvatarCarousel from '@/components/AvatarCarousel';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { AnimatePresence, motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { Code, Smartphone, Users, User, Bot, Globe, Home, ArrowLeft, ArrowRight } from 'lucide-react';
import { summarizeChatHistory } from '@/ai/flows/summarize-chat-history';
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious } from '@/components/ui/carousel';

type AppState = 'consulting' | 'building';
type BuildingMode = 'team' | 'individual';

const MobileWorkstation = () => {
  const [appState, setAppState] = useState<AppState>('consulting');
  const [buildingMode, setBuildingMode] = useState<BuildingMode>('team');
  const [selectedAvatar, setSelectedAvatar] = useState<Avatar | null>(AVATARS.find(a => a.id === 'frontend-fiona') || null);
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
      if (event.origin !== window.location.origin) return;
      if (event.data.type === 'PREVIEW_ERROR') {
        const errorMessage = `An error occurred in the live preview: ${event.data.error.message}. Stack: ${event.data.error.stack}`;
        setErrorToFix(errorMessage);
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

  const handleFixError = useCallback(() => {
    setBuildingMode('individual');
    setSelectedAvatar(AVATARS.find(a => a.id === 'debugger-dan') || null);
    setIsFixing(true);
  }, []);

  const handleCodeGenerated = useCallback((code: string) => {
    const codeBlockRegex = /```(tsx|typescript|jsx|javascript|html|css)\n([\s\S]*?)```/g;
    const matches = [...code.matchAll(codeBlockRegex)];
    let extractedCode = matches.map(match => match[2]).join('\n\n').trim();

    if (!extractedCode) {
      const lowerCaseCode = code.toLowerCase();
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

    if (extractedCode) {
      setGeneratedCode(extractedCode);
      if (isFixing) {
        setErrorToFix(null);
        setIsFixing(false);
      }
      setTimeout(() => {
        setPreviewKey(Date.now());
      }, 1000);
    }
  }, [isFixing]);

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
      setProjectSummary("Could not generate a summary. The user wants to build an app.");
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
        <Card className="w-full shadow-lg rounded-xl overflow-hidden border-2 border-border flex flex-col flex-grow bg-card/50 backdrop-blur-sm">
          <div className="p-3 border-b flex items-center gap-2 text-muted-foreground">
            <Smartphone className="w-5 h-5" />
            <h2 className="font-semibold text-base font-headline">Live Preview</h2>
          </div>
          <CardContent className="p-0 flex-grow">
            <MobilePreview iframeKey={previewKey} />
          </CardContent>
        </Card>
      </div>
    </motion.div>
  );

  const BuildingContent = () => {
    return (
      <motion.div
        key="building-content"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -20 }}
        transition={{ duration: 0.5 }}
        className="flex-grow flex flex-col min-h-0 gap-4"
      >
        <div className="flex items-center justify-center gap-2">
          <Button onClick={() => setBuildingMode('team')} variant={buildingMode === 'team' ? 'default' : 'outline'}>
            <Users className="w-4 h-4 mr-2" /> Team Mode
          </Button>
          <Button onClick={() => setBuildingMode('individual')} variant={buildingMode === 'individual' ? 'default' : 'outline'}>
            <User className="w-4 h-4 mr-2" /> Solo Mode
          </Button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 flex-grow min-h-0">
          <div className="lg:col-span-1 flex flex-col min-h-0">
            {buildingMode === 'team' ? (
              <Card className="w-full shadow-lg rounded-xl overflow-hidden border-2 border-border flex-grow bg-card/50 backdrop-blur-sm">
                <CardContent className="p-0 h-full">
                  <TeamChat
                    projectManager={AVATARS.find(a => a.id === 'pm-nexly')!}
                    team={AVATARS}
                    projectSummary={projectSummary}
                    onCodeGenerated={handleCodeGenerated}
                    errorToFix={errorToFix}
                    isFixing={isFixing}
                    onFixHandled={() => { setErrorToFix(null); setIsFixing(false); }}
                  />
                </CardContent>
              </Card>
            ) : (
              <div className="flex flex-col gap-4 h-full">
                <AvatarCarousel
                  avatars={AVATARS.filter(a => a.id !== 'pm-nexly')}
                  selectedAvatar={selectedAvatar}
                  onSelectAvatar={setSelectedAvatar}
                />
                <Card className="w-full shadow-lg rounded-xl overflow-hidden border-2 border-border flex-grow bg-card/50 backdrop-blur-sm min-h-0">
                  <CardContent className="p-0 h-full">
                    <ChatInterface
                      avatar={selectedAvatar}
                      projectSummary={projectSummary}
                      onCodeGenerated={handleCodeGenerated}
                      errorToFix={errorToFix}
                      isFixing={isFixing}
                    />
                  </CardContent>
                </Card>
              </div>
            )}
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
            <Card className="w-full shadow-lg rounded-xl overflow-hidden border-2 border-border flex flex-col flex-grow bg-card/50 backdrop-blur-sm">
              <div className="p-3 border-b flex items-center gap-2 text-muted-foreground">
                <Smartphone className="w-5 h-5" />
                <h2 className="font-semibold text-base font-headline">Live Preview</h2>
                {errorToFix && (
                  <motion.div initial={{ opacity: 0, scale: 0.5 }} animate={{ opacity: 1, scale: 1 }}>
                    <Button variant="destructive" size="sm" onClick={handleFixError}>
                      <Bot className="w-4 h-4 mr-2" />
                      Ask Dan to Fix This
                    </Button>
                  </motion.div>
                )}
              </div>
              <CardContent className="p-0 flex-grow flex flex-col">
                <MobilePreview iframeKey={previewKey} code={generatedCode} />
              </CardContent>
            </Card>
          </div>
        </div>
      </motion.div>
    )
  };

  return (
    <div className="h-full flex flex-col">
       <motion.div layout className="text-center mb-4">
            <h1 className="text-4xl md:text-5xl font-black font-headline tracking-tight text-glow">
              MATE app studio
            </h1>
            <p className="text-muted-foreground mt-1 text-lg font-body">
              Building Mobile Apps
            </p>
        </motion.div>
        
        <AnimatePresence mode="wait">
          {appState === 'consulting' ? (
            <ConsultingContent />
          ) : (
            <BuildingContent />
          )}
        </AnimatePresence>
    </div>
  )
}

const WebWorkstation = () => {
    const [generatedCode, setGeneratedCode] = useState<string>("");
    const [previewKey, setPreviewKey] = useState(Date.now());
    const projectManager = WEB_AVATARS.find(a => a.id === 'pm-mlyonix')!;

    const handleCodeGenerated = (code: string) => {
        setGeneratedCode(code);
        setPreviewKey(Date.now());
    };

    return (
        <div className="h-full flex flex-col">
             <motion.div layout className="text-center mb-4">
                <h1 className="text-4xl md:text-5xl font-black font-headline tracking-tight text-glow">
                    Website & Web App Builder
                </h1>
                <p className="text-muted-foreground mt-1 text-lg font-body">
                    The powerful new workstation for creating stunning web experiences.
                </p>
            </motion.div>

            <div className="grid grid-cols-1 lg:grid-cols-5 gap-4 flex-grow min-h-0">
                {/* Left (wide) column for Web Preview */}
                <div className="lg:col-span-3 flex flex-col min-h-0">
                     <Card className="w-full shadow-lg rounded-xl overflow-hidden border-2 border-border flex-grow bg-card/50 backdrop-blur-sm">
                        <div className="p-3 border-b flex items-center gap-2 text-muted-foreground">
                            <Globe className="w-5 h-5" />
                            <h2 className="font-semibold text-base font-headline">Web Preview</h2>
                        </div>
                        <CardContent className="p-0 flex-grow">
                             <WebPreview iframeKey={previewKey} code={generatedCode} />
                        </CardContent>
                    </Card>
                </div>

                {/* Right (narrow) column for Chat and Code */}
                <div className="lg:col-span-2 flex flex-col min-h-0 gap-4">
                     <Card className="w-full shadow-lg rounded-xl overflow-hidden border-2 border-border flex-grow bg-card/50 backdrop-blur-sm">
                        <CardContent className="p-0 h-full">
                            <TeamChat
                                projectManager={projectManager}
                                team={WEB_AVATARS}
                                projectSummary="The user wants to build a modern, stylish, and responsive new website. Please start by creating a landing page."
                                onCodeGenerated={handleCodeGenerated}
                                onFixHandled={() => {}}
                            />
                        </CardContent>
                    </Card>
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
            </div>
        </div>
    );
};


const Homepage = () => {
  return (
    <div className="h-full flex flex-col items-center justify-center text-center">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="flex flex-col items-center"
      >
        <h1 className="text-5xl md:text-7xl font-black font-headline tracking-tight text-glow">
          MATE App Studio
        </h1>
        <p className="text-muted-foreground mt-2 text-xl font-body max-w-2xl">
          The powerful new workstation for creating stunning web experiences.
        </p>
        <div className="flex items-center gap-8 mt-8 text-muted-foreground">
            <div className="flex items-center gap-2">
                <ArrowLeft className="w-6 h-6" />
                <span>Web App Builder</span>
            </div>
             <Home className="w-8 h-8 text-foreground" />
             <div className="flex items-center gap-2">
                <span>Mobile App Builder</span>
                <ArrowRight className="w-6 h-6" />
            </div>
        </div>
      </motion.div>
    </div>
  );
};


export default function AppStudioPage() {
  return (
    <main
      className={cn(
        "flex w-full flex-col items-center text-foreground transition-all duration-500 ease-in-out h-screen",
        "bg-gradient-to-br from-purple-900/40 via-background to-background relative overflow-hidden"
      )}
    >
      <div className="meteor-container">
        <span className="meteor"></span>
        <span className="meteor" style={{ top: '20%', left: '80%', animationDelay: '0.2s' }}></span>
        <span className="meteor" style={{ top: '60%', left: '90%', animationDelay: '0.8s' }}></span>
        <span className="meteor" style={{ top: '10%', left: '30%', animationDelay: '1.5s' }}></span>
        <span className="meteor" style={{ top: '90%', left: '50%', animationDelay: '2.2s' }}></span>
        <span className="meteor" style={{ top: '5%', left: '5%', animationDelay: '0.5s' }}></span>
        <span className="meteor" style={{ top: '85%', left: '15%', animationDelay: '1.2s' }}></span>
        <span className="meteor" style={{ top: '50%', left: '60%', animationDelay: '2.8s' }}></span>
        <span className="meteor" style={{ top: '30%', left: '70%', animationDelay: '3.5s' }}></span>
        <span className="meteor" style={{ top: '70%', left: '25%', animationDelay: '4.1s' }}></span>
        <span className="meteor" style={{ top: '15%', left: '45%', animationDelay: '0.6s' }}></span>
        <span className="meteor" style={{ top: '55%', left: '10%', animationDelay: '1.8s' }}></span>
        <span className="meteor" style={{ top: '80%', left: '80%', animationDelay: '3.1s' }}></span>
        <span className="meteor" style={{ top: '5%', left: '95%', animationDelay: '2.5s' }}></span>
      </div>

       <div className="w-full max-w-screen-2xl mx-auto pt-4 md:pt-8 px-4 md:px-8 flex-grow flex flex-col min-h-0 z-10">
        <Carousel 
          className="w-full h-full"
          opts={{
            startIndex: 1,
          }}
        >
          <CarouselContent className="h-full">
            <CarouselItem className="h-full">
              <WebWorkstation />
            </CarouselItem>
            <CarouselItem className="h-full">
              <Homepage />
            </CarouselItem>
            <CarouselItem className="h-full">
              <MobileWorkstation />
            </CarouselItem>
          </CarouselContent>
          <CarouselPrevious className="absolute left-4 top-1/2 -translate-y-1/2 z-20" />
          <CarouselNext className="absolute right-4 top-1/2 -translate-y-1/2 z-20" />
        </Carousel>
      </div>

      <footer className="w-full text-center text-muted-foreground text-[10px] flex-shrink-0 pt-2 pb-1 font-code z-10">
        made by mlyonet.com copyright 2024
      </footer>
    </main>
  );
}
