"use client";

import { recordWhatsAppIntentAction } from "@/lib/actions/leads";

/**
 * Link de WhatsApp do anúncio. Com sessão, o clique fica registrado como intenção no CRM da
 * imobiliária (não conta como atendimento); o link abre normalmente em qualquer caso.
 */
export function WhatsAppContactLink({
  href,
  listingId,
  track,
  className,
  children,
}: {
  href: string;
  listingId: string;
  track: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  const record = () => {
    if (track) void recordWhatsAppIntentAction(listingId).catch(() => {});
  };
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={className} onClick={record} onAuxClick={(event) => { if (event.button === 1) record(); }}>
      {children}
    </a>
  );
}
