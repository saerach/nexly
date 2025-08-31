
"use client";

import { useState, useEffect, useCallback } from 'react';
import type { Avatar } from '@/lib/types';
import { AVATARS, WEB_AVATARS, PAULA_AVATAR } from '@/lib/constants';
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
import { Code, Smartphone, Users, User, Bot, Globe, Home, ArrowLeft, ArrowRight, Terminal as TerminalIcon } from 'lucide-react';
import { summarizeChatHistory } from '@/ai/flows/summarize-chat-history';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import Terminal from '@/components/Terminal';

type AppState = 'consulting' | 'choice' | 'building_mobile' | 'building_web';
type BuildingMode = 'team' | 'individual';

const MobileWorkstation = ({ projectSummary, onBack }: { projectSummary: string | null, onBack: () => void }) => {
  const [buildingMode, setBuildingMode] = useState<BuildingMode>('team');
  const [selectedAvatar, setSelectedAvatar] = useState<Avatar | null>(AVATARS.find(a => a.id === 'frontend-fiona') || null);
  const [generatedCode, setGeneratedCode] = useState<string>("");
  const [previewKey, setPreviewKey] = useState(Date.now());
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

  return (
    <motion.div
      key="building-content-mobile"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      transition={{ duration: 0.5 }}
      className="flex-grow flex flex-col min-h-0 gap-4"
    >
      <div className="flex items-center justify-between gap-2">
        <Button onClick={onBack} variant="outline">
          <ArrowLeft className="w-4 h-4 mr-2" /> Back
        </Button>
        <div className="flex items-center justify-center gap-2">
           <Button onClick={() => setBuildingMode('team')} variant={buildingMode === 'team' ? 'default' : 'outline'}>
            <Users className="w-4 h-4 mr-2" /> Team Mode
          </Button>
          <Button onClick={() => setBuildingMode('individual')} variant={buildingMode === 'individual' ? 'default' : 'outline'}>
            <User className="w-4 h-4 mr-2" /> Solo Mode
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 flex-grow min-h-0">
        <div className="lg:col-span-1 flex flex-col min-h-0">
          {buildingMode === 'team' ? (
            <Card className="w-full shadow-lg rounded-xl overflow-hidden border-2 border-border flex-grow bg-card/50 backdrop-blur-sm min-h-0 flex flex-col">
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
            <div className="flex flex-col gap-4 h-full min-h-0">
              <AvatarCarousel
                avatars={AVATARS.filter(a => a.id !== 'pm-nexly')}
                selectedAvatar={selectedAvatar}
                onSelectAvatar={setSelectedAvatar}
              />
              <Card className="w-full shadow-lg rounded-xl overflow-hidden border-2 border-border flex-grow bg-card/50 backdrop-blur-sm min-h-0 flex flex-col">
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
          <Tabs defaultValue="preview" className="w-full flex-grow flex flex-col min-h-0">
             <Card className="w-full shadow-lg rounded-xl overflow-hidden border-2 border-border flex flex-col flex-grow bg-card/50 backdrop-blur-sm min-h-0 h-full">
                <TabsList className="grid w-full grid-cols-2 bg-card/80 rounded-b-none rounded-t-lg">
                    <TabsTrigger value="preview">
                        <Smartphone className="w-4 h-4 mr-2" />
                        Live Preview
                        {errorToFix && (
                            <motion.div initial={{ opacity: 0, scale: 0.5 }} animate={{ opacity: 1, scale: 1 }} className="ml-2">
                                <Button variant="destructive" size="sm" onClick={handleFixError} className="h-6 px-2 py-1 text-xs">
                                <Bot className="w-3 h-3 mr-1" />
                                Fix
                                </Button>
                            </motion.div>
                        )}
                    </TabsTrigger>
                    <TabsTrigger value="code"><Code className="w-4 h-4 mr-2" /> Code Editor</TabsTrigger>
                </TabsList>
                <TabsContent value="preview" className="flex-grow m-0 min-h-0 h-full">
                    <CardContent className="p-0 h-full">
                        <MobilePreview iframeKey={previewKey} code={generatedCode} />
                    </CardContent>
                </TabsContent>
                <TabsContent value="code" className="flex-grow m-0 min-h-0 h-full">
                    <CardContent className="p-0 h-full">
                        <CodeEditor code={generatedCode} />
                    </CardContent>
                </TabsContent>
            </Card>
          </Tabs>
        </div>
      </div>
    </motion.div>
  );
};


const WebWorkstation = ({ projectSummary, onBack }: { projectSummary: string | null, onBack: () => void }) => {
    const [generatedCode, setGeneratedCode] = useState<string>("");
    const [previewKey, setPreviewKey] = useState(Date.now());
    const projectManager = WEB_AVATARS.find(a => a.id === 'pm-mlyonix')!;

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
            !lowerCaseCode.includes('i can help with that')
          ) {
            extractedCode = code;
          }
        }

        if (extractedCode) {
            setGeneratedCode(extractedCode);
            setTimeout(() => {
              setPreviewKey(Date.now());
            }, 1000);
        }
    }, []);

    return (
      <motion.div
        key="building-content-web"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -20 }}
        transition={{ duration: 0.5 }}
        className="h-full flex flex-col gap-4"
    >
      <div className="flex items-center justify-between gap-2">
         <Button onClick={onBack} variant="outline">
            <ArrowLeft className="w-4 h-4 mr-2" /> Back
          </Button>
      </div>
       <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 flex-grow min-h-0">
          <div className="lg:col-span-2 flex flex-col min-h-0 h-full">
              <Card className="w-full shadow-lg rounded-xl overflow-hidden border-2 border-border flex flex-col bg-card/50 backdrop-blur-sm h-full">
                  <CardContent className="p-0 flex-grow h-full">
                      <WebPreview iframeKey={previewKey} code={generatedCode} onRefresh={() => setPreviewKey(Date.now())}/>
                  </CardContent>
              </Card>
          </div>

          <div className="lg:col-span-1 flex flex-col min-h-0 gap-4">
              <Card className="w-full shadow-lg rounded-xl border-2 border-border flex flex-col bg-card/50 backdrop-blur-sm overflow-hidden h-1/2 min-h-0">
                  <CardContent className="p-0 h-full">
                      <TeamChat
                          projectManager={projectManager}
                          team={WEB_AVATARS}
                          projectSummary={projectSummary}
                          onCodeGenerated={handleCodeGenerated}
                          errorToFix={null}
                          isFixing={false}
                          onFixHandled={() => {}}
                      />
                  </CardContent>
              </Card>
              <Tabs defaultValue="code" className="w-full flex-grow flex flex-col min-h-0 h-1/2">
                <Card className="w-full shadow-lg rounded-xl overflow-hidden border-2 border-border flex flex-col flex-grow bg-card/50 backdrop-blur-sm min-h-0 h-full">
                  <TabsList className="grid w-full grid-cols-2 bg-card/80 rounded-b-none rounded-t-lg">
                    <TabsTrigger value="code"><Code className="w-4 h-4 mr-2" /> Code</TabsTrigger>
                    <TabsTrigger value="terminal"><TerminalIcon className="w-4 h-4 mr-2" /> Terminal</TabsTrigger>
                  </TabsList>
                  <TabsContent value="code" className="flex-grow m-0 min-h-0 h-full">
                      <CardContent className="p-0 h-full">
                        <CodeEditor code={generatedCode} />
                      </CardContent>
                  </TabsContent>
                  <TabsContent value="terminal" className="flex-grow m-0 min-h-0 h-full">
                    <CardContent className="p-0 h-full">
                      <Terminal />
                    </CardContent>
                  </TabsContent>
                </Card>
              </Tabs>
          </div>
      </div>
    </motion.div>
    );
};

const ConsultingContent = ({ onSummaryComplete }: { onSummaryComplete: (summary: string) => void }) => {
  const [isSummarizing, setIsSummarizing] = useState(false);

  const handleStartBuilding = async (chatHistory: string) => {
    setIsSummarizing(true);
    try {
      const result = await summarizeChatHistory({
        chatHistory: chatHistory,
        avatarRole: 'Universal Product Manager',
      });
      onSummaryComplete(result.summary);
    } catch (error) {
      console.error("Error summarizing history:", error);
      onSummaryComplete("The user wants to build an app. The summary failed.");
    } finally {
      setIsSummarizing(false);
    }
  };

  return (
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
          <CardContent className="flex-grow flex flex-col">
            <MobilePreview iframeKey={Date.now()} />
          </CardContent>
        </Card>
      </div>
    </motion.div>
  );
};


const ChoiceContent = ({ onSelect, onBack }: { onSelect: (choice: 'web' | 'mobile') => void, onBack: () => void }) => {
  return (
     <motion.div
      key="choice-phase"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      transition={{ duration: 0.5 }}
      className="h-full flex flex-col items-center justify-center text-center"
    >
      <div className="flex flex-col items-center">
        <h1 className="text-5xl md:text-7xl font-black font-headline tracking-tight text-glow">
          Ready to Build.
        </h1>
        <p className="text-muted-foreground mt-2 text-xl font-body max-w-2xl">
          Excellent! We have a solid plan. Now, which team should take the lead?
        </p>
        <div className="flex flex-col sm:flex-row items-center gap-8 mt-8">
            <Button size="lg" variant="outline" className="w-64 h-24 text-lg" onClick={() => onSelect('web')}>
                <Globe className="w-8 h-8 mr-4" />
                Web App Builder
            </Button>
             <Button size="lg" className="w-64 h-24 text-lg" onClick={() => onSelect('mobile')}>
                <Smartphone className="w-8 h-8 mr-4" />
                Mobile App Builder
             </Button>
        </div>
        <Button onClick={onBack} variant="link" className="mt-8">
            <ArrowLeft className="w-4 h-4 mr-2" /> Go back and refine the plan
        </Button>
      </div>
    </motion.div>
  )
}

export default function AppStudioPage() {
  const [appState, setAppState] = useState<AppState>('consulting');
  const [projectSummary, setProjectSummary] = useState<string | null>(null);

  const handleSummaryComplete = (summary: string) => {
    setProjectSummary(summary);
    setAppState('choice');
  };

  const handleChoice = (choice: 'web' | 'mobile') => {
    if (choice === 'web') {
      setAppState('building_web');
    } else {
      setAppState('building_mobile');
    }
  };
  
  const handleBack = () => {
    setAppState('consulting');
    setProjectSummary(null);
  }

  const renderContent = () => {
    switch (appState) {
      case 'consulting':
        return <ConsultingContent onSummaryComplete={handleSummaryComplete} />;
      case 'choice':
        return <ChoiceContent onSelect={handleChoice} onBack={handleBack} />;
      case 'building_web':
        return <WebWorkstation projectSummary={projectSummary} onBack={handleBack} />;
      case 'building_mobile':
        return <MobileWorkstation projectSummary={projectSummary} onBack={handleBack} />;
      default:
        return <ConsultingContent onSummaryComplete={handleSummaryComplete} />;
    }
  }

  return (
    <main
      className={cn(
        "flex w-full flex-col items-center text-foreground transition-all duration-500 ease-in-out h-screen",
        "bg-gradient-to-br from-purple-900/40 via-background to-background relative"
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

       <div className="w-full mx-auto pt-4 md:pt-8 px-4 md:px-8 flex-grow flex flex-col min-h-0 z-10 h-full">
          <AnimatePresence mode="wait">
            {renderContent()}
          </AnimatePresence>
      </div>

      <footer className="w-full text-center text-muted-foreground text-[10px] flex-shrink-0 pt-2 pb-1 font-code z-10">
        made by mlyonet.com copyright 2024
      </footer>
    </main>
  );
}

    