"use client";

import { useEffect } from "react";
import { trackShowcase } from "./track";

/** Conta a abertura da vitrine (uma vez por aba/dia). Só na página pública, nunca na prévia. */
export function ShowcaseViewTracker({ organizationId }: { organizationId: string }) {
  useEffect(() => {
    trackShowcase(organizationId, "visualizacao");
  }, [organizationId]);
  return null;
}
