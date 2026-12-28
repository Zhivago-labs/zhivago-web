"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { MessageCircle } from "@/components/icons";
import { usePersonalAction } from "@/components/profile/PersonalAction";
import { useChatSocket } from "./ChatSocketProvider";
import { getPublicApiUrl } from "@/lib/public-api";
import styles from "./StartChatButton.module.css";
import { authFetch } from "@/lib/browser-token";

// Seção 133/134 da spec: evitar um CTA universal ("Chat" pra tudo) — venda/mensal usam
// "Tenho interesse", só a diária (que tem reserva própria) mantém um rótulo genérico de chat.
export function StartChatButton({ listingId, label = "Chat" }: { listingId: string; label?: string }) {
  const router = useRouter();
  const { token, openSidebar } = useChatSocket();
  const { ensurePersonal, notice, profile } = usePersonalAction();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleClick = async () => {
    if (!token) {
      router.push(`/login?next=/imovel/${listingId}`);
      return;
    }

    if (!ensurePersonal()) return;

    setLoading(true);
    setError(null);

    try {
      const res = await authFetch(`${getPublicApiUrl()}/conversations?context=${profile}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ listingId }),
      });

      const data = await res.json().catch(() => null);

      if (!res.ok) {
        setError(data?.message ?? "Não foi possível iniciar a conversa.");
        return;
      }

      if (data?.id) {
        openSidebar(data.id);
      }
    } catch {
      setError("Erro de conexão. Tente novamente.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={styles.form}>
      <button
        type="button"
        onClick={handleClick}
        className={styles.button}
        disabled={loading}
      >
        <MessageCircle size={18} />
        {loading ? "Abrindo…" : label}
      </button>
      {error && <p className={styles.error} role="alert">{error}</p>}
      {notice}
    </div>
  );
}
