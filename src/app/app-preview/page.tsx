
"use client";
import React, { useState, useEffect } from 'react';
import ErrorBoundary from "@/components/ErrorBoundary";

// This is the entry point for the live app preview.
// The AI will overwrite this file to build the user's application.

export default function AppPreviewPage({ searchParams }: { searchParams: { code: string } }) {
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    // This effect runs once on the client after the initial render,
    // ensuring that any logic depending on client-side state or APIs
    // doesn't cause a hydration mismatch.
    setIsMounted(true);
  }, []);

  const placeholderHtml = `
    <div class="flex h-screen w-full items-center justify-center bg-gray-100">
      <div class="text-center">
        <h1 class="text-2xl font-bold text-gray-800">Mobile App Preview</h1>
        <p class="text-gray-600">Your generated app will appear here.</p>
      </div>
    </div>
  `;

  // On the server and the initial client render, return the placeholder.
  if (!isMounted) {
    return (
        <ErrorBoundary>
            <div dangerouslySetInnerHTML={{ __html: placeholderHtml }} />
        </ErrorBoundary>
    );
  }

  // After the component has mounted on the client, we can safely access searchParams
  // and render the dynamic content.
  const decodedCode = searchParams.code ? decodeURIComponent(searchParams.code) : placeholderHtml;

  return (
    <ErrorBoundary>
       {/* 
        This is a simplified approach for a prototype.
        In a real-world scenario, you would want to use a safer method
        to render dynamic components, like compiling JSX on the fly
        or using a library that safely handles dynamic rendering.
        For this prototype, we accept the risk for the sake of simplicity.
      */}
      <div dangerouslySetInnerHTML={{ __html: decodedCode }} />
    </ErrorBoundary>
  );
}
