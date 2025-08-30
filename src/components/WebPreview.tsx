
"use client";

import { cn } from "@/lib/utils";

interface WebPreviewProps {
  className?: string;
  code?: string;
  iframeKey?: number;
}

export default function WebPreview({ className, code, iframeKey }: WebPreviewProps) {
  const iframeSrc = `/app-preview?code=${encodeURIComponent(code || '')}`;

  return (
    <div className={cn("h-full w-full bg-background/10 p-4 flex items-center justify-center flex-grow", className)}>
      <div className="w-full h-full bg-white rounded-lg shadow-2xl ring-1 ring-gray-800/10">
        <iframe
          key={iframeKey}
          src={iframeSrc}
          className="h-full w-full rounded-lg"
          title="Web App Preview"
          sandbox="allow-scripts allow-same-origin"
        />
      </div>
    </div>
  );
}

    