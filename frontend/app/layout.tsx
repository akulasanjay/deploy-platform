import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "DeployPlatform",
  description: "Self-service deployment portal",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-gray-50 min-h-screen">
        <nav className="bg-white border-b border-gray-200 px-6 py-4">
          <div className="max-w-7xl mx-auto flex items-center justify-between">
            <a href="/" className="text-xl font-bold text-gray-900">
              🚀 DeployPlatform
            </a>
            <div className="flex gap-6">
              <a href="/" className="text-sm text-gray-600 hover:text-gray-900">Dashboard</a>
              <a href="/apps/new" className="text-sm text-gray-600 hover:text-gray-900">Register App</a>
              <a href="/approvals" className="text-sm text-gray-600 hover:text-gray-900">Approvals</a>
            </div>
          </div>
        </nav>
        <main className="max-w-7xl mx-auto px-6 py-8">{children}</main>
      </body>
    </html>
  );
}
