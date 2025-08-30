
"use client";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ArrowLeft, ArrowRight, Folder, RefreshCw, Settings, Share2 } from "lucide-react";

interface WebPreviewProps {
  className?: string;
  code?: string;
  iframeKey?: number;
  onRefresh: () => void;
}

export default function WebPreview({ className, code, iframeKey, onRefresh }: WebPreviewProps) {
  const iframeSrc = `/app-preview?code=${encodeURIComponent(code || '')}`;

  return (
    <div className={cn("h-full w-full bg-background/10 flex flex-col", className)}>
      {/* Header */}
      <div className="flex-shrink-0 bg-card/80 backdrop-blur-sm border-b border-border/50 px-2 py-1.5 flex items-center gap-2">
        <Button variant="ghost" size="icon" className="h-7 w-7">
          <ArrowLeft className="w-4 h-4" />
        </Button>
        <Button variant="ghost" size="icon" className="h-7 w-7">
          <ArrowRight className="w-4 h-4" />
        </Button>
        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={onRefresh}>
          <RefreshCw className="w-4 h-4" />
        </Button>
        <div className="flex-grow px-2">
            <Input 
                className="h-7 bg-background/50 text-muted-foreground text-xs w-full" 
                value="https://localhost:3000/preview" 
                disabled 
            />
        </div>
        <Button variant="ghost" size="icon" className="h-7 w-7">
          <Share2 className="w-4 h-4" />
        </Button>
        <Button variant="ghost" size="icon" className="h-7 w-7">
            <Folder className="w-4 h-4" />
        </Button>
        <Button variant="ghost" size="icon" className="h-7 w-7">
          <Settings className="w-4 h-4" />
        </Button>
      </div>
      
      {/* Iframe Content */}
      <div className="flex-grow w-full h-full overflow-auto">
        <iframe
          key={iframeKey}
          src={iframeSrc}
          className="h-full w-full bg-white"
          title="Web App Preview"
          sandbox="allow-scripts allow-same-origin"
        />
      </div>
    </div>
  );
}
