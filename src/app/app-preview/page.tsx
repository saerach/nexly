
"use client";
import React, { useState, useEffect } from 'react';
import ErrorBoundary from "@/components/ErrorBoundary";

// This is the entry point for the live app preview.
// The AI will overwrite this file to build the user's application.

export default function AppPreviewPage({ searchParams }: { searchParams: { code: string } }) {
  const [htmlToRender, setHtmlToRender] = useState(`
      <div class="flex h-screen w-full items-center justify-center bg-gray-100">
        <div class="text-center">
          <h1 class="text-2xl font-bold text-gray-800">Mobile App Preview</h1>
          <p class="text-gray-600">Your generated app will appear here.</p>
        </div>
      </div>
    `);

  useEffect(() => {
    // This code runs only on the client, preventing hydration mismatches.
    // By setting the HTML here, we ensure the server and client have the same
    // initial render. The dynamic code is only applied client-side.
    if (searchParams.code) {
      const decodedCode = decodeURIComponent(searchParams.code);
      setHtmlToRender(decodedCode);
    }
  }, [searchParams.code]);

  return (
    <ErrorBoundary>
       {/* 
        This is a simplified approach for a prototype.
        In a real-world scenario, you would want to use a safer method
        to render dynamic components, like compiling JSX on the fly
        or using a library that safely handles dynamic rendering.
        For this prototype, we accept the risk for the sake of simplicity.
      */}
      <div dangerouslySetInnerHTML={{ __html: htmlToRender }} />
    </ErrorBoundary>
  );
}
