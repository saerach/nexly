
"use client";
import React, { use } from 'react';
import ErrorBoundary from "@/components/ErrorBoundary";

// This is the entry point for the live app preview.
// The AI will overwrite this file to build the user's application.

export default function AppPreviewPage({ searchParams }: { searchParams: { code: string } }) {
  const resolvedSearchParams = use(searchParams);
  const codeToRender = resolvedSearchParams.code ? decodeURIComponent(resolvedSearchParams.code) : `
    <div className="flex h-screen w-full items-center justify-center bg-gray-100">
      <div className="text-center">
        <h1 className="text-2xl font-bold text-gray-800">Mobile App Preview</h1>
        <p className="text-gray-600">Your generated app will appear here.</p>
      </div>
    </div>
  `;

  // DANGEROUSLY SET INNER HTML
  // This is a simplified approach for a prototype.
  // In a real-world scenario, you would want to use a safer method
  // to render dynamic components, like compiling JSX on the fly
  // or using a library that safely handles dynamic rendering.
  // For this prototype, we accept the risk for the sake of simplicity.
  const Component = React.useMemo(() => {
    try {
      return new Function('React', 'return ' + codeToRender)(React);
    } catch (error) {
      console.error("Error creating component from code:", error);
      // Return a fallback component
      return () => (
        <div className="p-4 text-red-500">
          <h2>Error Rendering Component</h2>
          <p>{String(error)}</p>
        </div>
      );
    }
  }, [codeToRender]);
  

  return (
    <ErrorBoundary>
      <Component />
    </ErrorBoundary>
  );
}
