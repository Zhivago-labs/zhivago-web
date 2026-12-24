import type { CSSProperties } from "react";
import { Lora, Montserrat, Playfair_Display } from "next/font/google";
import { accentTextColor, contrastRatio, type ResolvedTheme, type ShowcaseFont } from "./showcase-api";

// Sem preload: o navegador só baixa a fonte que a vitrine aberta realmente usa.
const playfair = Playfair_Display({ subsets: ["latin"], variable: "--font-playfair", preload: false });
const lora = Lora({ subsets: ["latin"], variable: "--font-lora", preload: false });
const montserrat = Montserrat({ subsets: ["latin"], variable: "--font-montserrat", preload: false });

export const FONTS: Record<ShowcaseFont, { label: string; className: string; heading?: string; body?: string }> = {
  padrao: { label: "Padrão", className: "" },
  elegante: { label: "Elegante", className: playfair.variable, heading: "var(--font-playfair), Georgia, serif" },
  classica: { label: "Clássica", className: lora.variable, heading: "var(--font-lora), Georgia, serif", body: "var(--font-lora), Georgia, serif" },
  moderna: { label: "Moderna", className: montserrat.variable, heading: "var(--font-montserrat), sans-serif", body: "var(--font-montserrat), sans-serif" },
};

const hexChannels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
/** `amount` de 0 (só a) a 1 (só b). */
function mix(a: string, b: string, amount: number): string {
  const [from, to] = [hexChannels(a), hexChannels(b)];
  return "#" + from.map((value, i) => Math.round(value + (to[i]! - value) * amount).toString(16).padStart(2, "0")).join("");
}

const SITE = { primary: "#e61e4d", background: "#f8fafc", text: "#0f172a" };

/**
 * O tema vira os MESMOS tokens do site (--background, --foreground, --card-bg…), só dentro da
 * vitrine: cartões, filtros e paginação acompanham sem estilo próprio. Com as cores do Zhivago nada é
 * redefinido, então a vitrine Clássica continua idêntica à de antes dos templates.
 */
export function themeStyle(theme: ResolvedTheme): CSSProperties {
  const { primary, background, text } = theme;
  const vars: Record<string, string> = {};
  const accentText = accentTextColor(primary);
  if (primary !== SITE.primary) {
    vars["--sc-accent"] = primary;
    vars["--sc-accent-text"] = accentText;
  }
  if (primary !== SITE.primary || background !== SITE.background) vars["--sc-accent-soft"] = mix(background === SITE.background ? "#ffffff" : background, primary, 0.12);
  vars["--sc-secondary"] = theme.secondary;

  if (background !== SITE.background || text !== SITE.text) {
    const card = contrastRatio(background, "#ffffff") < 1.6 ? "#ffffff" : mix(background, text, 0.07);
    const softText = mix(text, background, 0.32);
    Object.assign(vars, {
      "--background": background,
      "--foreground": text,
      "--card-bg": card,
      "--input-bg": card,
      "--surface-subtle": mix(background, text, 0.04),
      "--hover-bg": mix(background, text, 0.08),
      "--border": mix(background, text, 0.16),
      "--border-hover": mix(background, text, 0.32),
      // Texto secundário só fica mais claro enquanto continuar legível no fundo e nos cartões.
      "--muted": contrastRatio(softText, background) >= 4.5 && contrastRatio(softText, card) >= 4.5 ? softText : text,
      "--button-secondary-bg": card,
      "--button-secondary-border": mix(background, text, 0.2),
      "--button-secondary-hover-border": mix(background, text, 0.4),
      "--button-primary-bg": primary,
      "--button-primary-hover": primary,
      // Aba, filtro e página selecionados: antes “fundo escuro + texto branco” fixo.
      "--selected-bg": primary,
      "--selected-text": accentText,
      "--brand-pink-light": mix(background, primary, 0.14),
      "--brand-pink-light-hover": mix(background, primary, 0.22),
      "--brand-pink-text": text,
      "--brand-pink-hover": primary,
      // O coração dos favoritos fica sobre um círculo branco.
      ...(contrastRatio(primary, "#ffffff") >= 2 ? { "--brand-pink": primary } : {}),
    });
  }
  const font = FONTS[theme.font];
  if (font.heading) vars["--sc-heading-font"] = font.heading;
  if (font.body) vars["--sc-body-font"] = font.body;
  return vars as CSSProperties;
}
