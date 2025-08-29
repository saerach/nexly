
"use client";

import ErrorBoundary from "@/components/ErrorBoundary";

// This is the entry point for the live app preview.
// The AI will overwrite this file to build the user's application.

export default function AppPreviewPage({ searchParams }: { searchParams: { code: string } }) {
  const codeToRender = searchParams.code ? decodeURIComponent(searchParams.code) : `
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
  const Component = new Function('React', 'return ' + codeToRender)(React);

  return (
    <ErrorBoundary>
      <Component />
    </ErrorBoundary>
  );
}
