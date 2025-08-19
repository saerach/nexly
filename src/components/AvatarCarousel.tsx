"use client";

import Image from 'next/image';
import type { Avatar } from '@/lib/types';
import { Card, CardContent, CardTitle } from '@/components/ui/card';
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from '@/components/ui/carousel';
import { cn } from '@/lib/utils';

interface AvatarCarouselProps {
  avatars: Avatar[];
  selectedAvatar: Avatar | null;
  onSelectAvatar: (avatar: Avatar) => void;
}

export default function AvatarCarousel({
  avatars,
  selectedAvatar,
  onSelectAvatar,
}: AvatarCarouselProps) {
  return (
    <Carousel
      opts={{
        align: 'start',
        loop: true,
      }}
      className="w-full max-w-sm sm:max-w-md md:max-w-lg lg:max-w-xl mx-auto"
    >
      <CarouselContent className="-ml-4">
        {avatars.map((avatar) => (
          <CarouselItem key={avatar.id} className="md:basis-1/2 lg:basis-1/3 pl-4 flex">
            <div className="p-1 flex-1">
              <Card
                className={cn(
                  'cursor-pointer transition-all duration-300 ease-in-out hover:shadow-xl hover:-translate-y-1 h-full flex flex-col',
                  selectedAvatar?.id === avatar.id
                    ? 'ring-2 ring-primary ring-offset-2 ring-offset-background shadow-2xl bg-card'
                    : 'ring-0'
                )}
                onClick={() => onSelectAvatar(avatar)}
              >
                <CardContent className="flex flex-col items-center justify-center p-4 flex-1">
                  <div className="w-32 h-32 md:w-40 md:h-40 relative mb-3">
                    <Image
                      src={avatar.image}
                      alt={avatar.name}
                      fill
                      className="rounded-full object-cover border-4 border-muted"
                      data-ai-hint={avatar.dataAiHint}
                      sizes="(max-width: 768px) 128px, 160px"
                    />
                  </div>
                  <CardTitle className="text-lg font-headline">{avatar.name}</CardTitle>
                </CardContent>
              </Card>
            </div>
          </CarouselItem>
        ))}
      </CarouselContent>
      <CarouselPrevious className="text-primary hover:bg-accent hover:text-accent-foreground" />
      <CarouselNext className="text-primary hover:bg-accent hover:text-accent-foreground" />
    </Carousel>
  );
}
