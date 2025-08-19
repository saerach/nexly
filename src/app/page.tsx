"use client";

import { useState } from 'react';
import type { Avatar } from '@/lib/types';
import { AVATARS } from '@/lib/constants';
import AvatarCarousel from '@/components/AvatarCarousel';
import ChatInterface from '@/components/ChatInterface';
import { Card, CardContent } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { AnimatePresence, motion } from 'framer-motion';
import { cn } from '@/lib/utils';

export default function Home() {
  const [selectedAvatar, setSelectedAvatar] = useState<Avatar | null>(null);

  return (
    <motion.main 
      layout 
      className={cn(
        "flex w-full flex-col items-center text-foreground transition-all duration-500 ease-in-out h-screen",
        selectedAvatar ? 'justify-start' : 'justify-center'
      )}
    >
      <div className="w-full max-w-5xl mx-auto p-4 md:p-8 flex-grow flex flex-col">
        <motion.div layout>
          <header className="text-center mb-4">
            <h1 className="text-4xl md:text-5xl font-bold font-ubuntu tracking-tight text-shine">
              AL-AHMADI
            </h1>
            <p className="text-muted-foreground mt-0.3 text-lg">
              Research Center
            </p>
          </header>

          <section className="mb-4">
            <AvatarCarousel
              avatars={AVATARS}
              selectedAvatar={selectedAvatar}
              onSelectAvatar={setSelectedAvatar}
            />
          </section>
        </motion.div>
        
        <AnimatePresence>
          {selectedAvatar && (
            <motion.div
              initial={{ opacity: 0, y: 50, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 50, scale: 0.9 }}
              transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
              className="flex-grow flex flex-col min-h-0"
            >
              <Separator className="my-4 bg-border" />
              
              <section className="w-full flex-grow flex flex-col min-h-0">
                <Card className="w-full shadow-lg rounded-xl overflow-hidden border-2 border-border flex-grow">
                  <CardContent className="p-0 h-full">
                    <ChatInterface key={selectedAvatar?.id} avatar={selectedAvatar} />
                  </CardContent>
                </Card>
              </section>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
       <footer className="w-full text-center p-4 text-muted-foreground text-sm flex-shrink-0">
        AL-AHMADI TECHNOLOGY COPYRIGHT 2025
      </footer>
    </motion.main>
  );
}
