
"use client";
import React, { useState, useEffect } from 'react';
import ErrorBoundary from "@/components/ErrorBoundary";
import fs from "fs";
import path from "path";

// This is the entry point for the live app preview.
// The AI will overwrite this file to build the user's application.

// In a real app, you'd fetch this, but for the prototype we'll read it.
// NOTE: This approach is for demonstration purposes in a controlled environment.
// In a production app, you'd handle CSS differently (e.g., PostCSS, styled-components).
let appStyles = '';
try {
  // This is a simplified way to get styles in. For a real app, this would be more robust.
  // We are assuming a consistent directory structure.
  const cssPath = path.join(process.cwd(), 'src', 'app', 'globals.css');
  appStyles = fs.readFileSync(cssPath, 'utf8');
} catch (error) {
  console.error("Could not read globals.css for preview:", error);
  appStyles = `
    body { font-family: sans-serif; background-color: #111; color: white; }
    .error { color: red; }
  `;
}


export default function AppPreviewPage({ searchParams }: { searchParams: { code: string } }) {
  const [isMounted, setIsMounted] = useState(false);
  const [html, setHtml] = useState('');

  useEffect(() => {
    // This effect runs once on the client after the initial render.
    // We set isMounted to true, which will trigger a re-render.
    setIsMounted(true);
  }, []);

  useEffect(() => {
    // This effect runs only on the client, and only after isMounted is true.
    // This is the safe place to access searchParams.
    const decodedCode = searchParams.code ? decodeURIComponent(searchParams.code) : `
      <div class="flex h-screen w-full items-center justify-center bg-gray-100 dark:bg-background">
        <div class="text-center">
          <h1 class="text-4xl font-bold text-gray-800 dark:text-glow dark:font-headline">MATE App Studio</h1>
          <p class="text-gray-600 dark:text-muted-foreground mt-2">Your generated app will appear here.</p>
        </div>
      </div>
    `;
    setHtml(decodedCode);
  }, [searchParams.code]);

  // On the server and the initial client render, return a static placeholder.
  // This ensures the server and client HTML match, preventing hydration errors.
  if (!isMounted) {
    return (
        <ErrorBoundary>
            <div className="flex h-screen w-full items-center justify-center bg-gray-100 dark:bg-background">
              <div className="text-center">
                <h1 className="text-4xl font-bold text-gray-800 dark:text-glow dark:font-headline">MATE App Studio</h1>
                <p className="text-gray-600 dark:text-muted-foreground mt-2">Loading live preview...</p>
              </div>
            </div>
        </ErrorBoundary>
    );
  }

  // After mounting on the client, we can safely render the dynamic content.
  return (
    <ErrorBoundary>
       {/* 
        Inject the application's global styles directly into the preview.
        This ensures that Tailwind CSS utilities and theme variables are available.
      */}
      <style>{appStyles}</style>

       {/* 
        This is a simplified approach for a prototype.
        In a real-world scenario, you would want to use a safer method
        to render dynamic components, like compiling JSX on the fly
        or using a library that safely handles dynamic rendering.
        For this prototype, we accept the risk for the sake of simplicity.
      */}
      <div dangerouslySetInnerHTML={{ __html: html }} />
    </ErrorBoundary>
  );
}
