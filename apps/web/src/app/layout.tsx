import type { Metadata } from "next";
import { preconnect } from "react-dom";
import { Geist, Geist_Mono } from "next/font/google";
import { SiteHeader } from "@/components/SiteHeader";
import { ConditionalHeader } from "@/components/ConditionalHeader";
import { ChatSocketProvider } from "@/components/chat/ChatSocketProvider";
import { ChatSidebar } from "@/components/chat/ChatSidebar";
import { FloatingChatButton } from "@/components/chat/FloatingChatButton";
import { getPublicApiUrl } from "@/lib/public-api";
import { getBrowserToken } from "@/lib/session";
import { tokenUserId } from "@/lib/browser-token";
import { FavoritesProvider } from "@/components/favorites/FavoritesContext";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "Zhivago — Imóveis para alugar e comprar",
    template: "%s · Zhivago",
  },
  description: "Encontre imóveis para alugar e comprar no Zhivago.",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // As fotos dos anúncios vêm da API: a conexão já abre com a página, antes da primeira foto.
  preconnect(new URL(getPublicApiUrl()).origin);
  // Só a chave curta vai para a página (o chat ao vivo e as chamadas do navegador usam ela).
  const token = await getBrowserToken();

  return (
    <html lang="pt-BR" className={`${geistSans.variable} ${geistMono.variable}`}>
      <body>
        <FavoritesProvider token={token} userId={token ? tokenUserId(token) : null}>
          <ChatSocketProvider token={token}>
            <ConditionalHeader>
              <SiteHeader />
            </ConditionalHeader>
            {children}
            <FloatingChatButton />
            <ChatSidebar />
          </ChatSocketProvider>
        </FavoritesProvider>
      </body>
    </html>
  );
}
