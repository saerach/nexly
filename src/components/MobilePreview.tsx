
"use client";

import { cn } from "@/lib/utils";

interface MobilePreviewProps {
  className?: string;
}

// This component displays the live preview of the app in an iframe.
export default function MobilePreview({ className }: MobilePreviewProps) {
  return (
    <div className={cn("h-full w-full bg-gray-200/5 p-4 flex items-center justify-center", className)}>
      <div className="aspect-[9/19.5] h-full max-h-[800px] bg-white rounded-[3rem] p-4 shadow-2xl ring-4 ring-gray-800">
        <iframe
          src="/app-preview"
          className="h-full w-full rounded-[2rem]"
          title="Mobile App Preview"
        />
      </div>
    </div>
  );
}

    
