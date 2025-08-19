"use client";

import { useState } from 'react';
import type { Avatar } from '@/lib/types';
import { AVATARS } from '@/lib/constants';
import AvatarCarousel from '@/components/AvatarCarousel';
import ChatInterface from '@/components/ChatInterface';
import { Card, CardContent } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';

export default function Home() {
  const [selectedAvatar, setSelectedAvatar] = useState<Avatar | null>(null);

  return (
    <main className="flex min-h-screen w-full flex-col items-center bg-background text-foreground">
      <div className="w-full max-w-5xl mx-auto p-4 md:p-8">
        <header className="text-center mb-8">
          <h1 className="text-4xl md:text-5xl font-bold font-headline bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent tracking-tight">
            AvatarChat
          </h1>
          <p className="text-muted-foreground mt-2 text-lg">
            Select an avatar and start a conversation!
          </p>
        </header>

        <section className="mb-8">
          <AvatarCarousel
            avatars={AVATARS}
            selectedAvatar={selectedAvatar}
            onSelectAvatar={setSelectedAvatar}
          />
        </section>
        
        <Separator className="my-8 bg-border" />
        
        <section className="w-full">
          <Card className="w-full shadow-lg rounded-xl overflow-hidden border-2 border-border">
            <CardContent className="p-0">
              <ChatInterface key={selectedAvatar?.id} avatar={selectedAvatar} />
            </CardContent>
          </Card>
        </section>
      </div>
    </main>
  );
}
