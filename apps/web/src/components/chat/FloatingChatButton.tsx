"use client";

import { useState, useEffect } from "react";
import { usePathname } from "next/navigation";
import { MessageCircle } from "@/components/icons";
import { useChatSocket } from "./ChatSocketProvider";
import styles from "./FloatingChatButton.module.css";

const HIDDEN_ROUTES = ["/", "/para-imobiliarias", "/login", "/cadastro", "/esqueci-senha", "/redefinir-senha", "/boas-vindas", "/anuncios/novo", "/meus-anuncios/novo", "/admin"];

export function FloatingChatButton() {
  const pathname = usePathname();
  const { openSidebar, unreadCount, isSidebarOpen, profile, membership, workspaceActive } = useChatSocket();
  const label = profile === "organization" ? "Conversas da imobiliária" : membership ? "Mensagens pessoais" : "Mensagens da conta";
  const [photoViewerOpen, setPhotoViewerOpen] = useState(false);

  useEffect(() => {
    const handleViewerState = (e: Event) => {
      const customEvent = e as CustomEvent<{ open: boolean }>;
      setPhotoViewerOpen(Boolean(customEvent.detail?.open));
    };

    window.addEventListener("zhivago:photo-viewer", handleViewerState);
    return () => {
      window.removeEventListener("zhivago:photo-viewer", handleViewerState);
    };
  }, []);

  // Oculta se estiver nas telas de auth, se o chat já estiver aberto ou se o visualizador de fotos estiver ativo
  // O assistente de edição já tem o próprio botão Mensagens na barra de ações (como o cadastro).
  const isListingEditor = /^\/(meus-)?anuncios\/[^/]+\/editar$/.test(pathname);
  // Na área da imobiliária a navegação lateral já tem "Conversas" (com contador).
  const inWorkspace = workspaceActive;
  if (HIDDEN_ROUTES.includes(pathname) || isListingEditor || isSidebarOpen || photoViewerOpen || inWorkspace || pathname === "/empresa/mensagens") {
    return null;
  }

  return (
    <button
      type="button"
      className={styles.fabButton}
      onClick={() => openSidebar()}
      title={label}
      aria-label={`${label}, ${unreadCount} não lidas`}
    >
      <div className={styles.iconWrap}>
        <MessageCircle size={20} />
        {unreadCount > 0 && (
          <span className={styles.badge} aria-label={`${unreadCount} mensagens não lidas`}>
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </div>
      <span className={styles.label}>{label}</span>
    </button>
  );
}
