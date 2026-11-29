import type { Metadata } from "next";
import { headers } from "next/headers";
import "./globals.css";

const TITLE = "AI Cognition Sphere | From Capabilities to Conditions";
const DESCRIPTION = "Explore 201 AI concepts and 270 relationships across eight layers of a 3D star chart. Follow the author’s guided tour or map your own path.";

export async function generateMetadata(): Promise<Metadata> {
  const requestHeaders = await headers();
  const host = requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host") ?? "localhost:3000";
  const protocol = requestHeaders.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  const imageUrl = `${protocol}://${host}/og.png`;

  return {
    title: TITLE,
    description: DESCRIPTION,
    icons: {
      icon: "/favicon.svg",
      shortcut: "/favicon.svg",
    },
    openGraph: {
      type: "website",
      locale: "en_US",
      title: TITLE,
      description: DESCRIPTION,
      images: [{ url: imageUrl, width: 1200, height: 630, alt: "The eight-layer AI Cognition Sphere star chart" }],
    },
    twitter: {
      card: "summary_large_image",
      title: TITLE,
      description: DESCRIPTION,
      images: [imageUrl],
    },
  };
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">
        {children}
      </body>
    </html>
  );
}
