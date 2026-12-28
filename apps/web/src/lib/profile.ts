/**
 * Perfil em uso: a mesma conta como pessoa ou como integrante da imobiliária.
 *
 * Quem decide é o endereço: a área da imobiliária é sempre profissional; reservas, favoritos, painel e
 * anúncios próprios são sempre pessoais. Só as páginas neutras (busca, imóvel, configurações) seguem o
 * último perfil usado NAQUELA aba — por isso duas abas podem estar em perfis diferentes. Isto só escolhe
 * a tela: quem autoriza é o servidor, pelo vínculo ativo, a cada chamada.
 */
export type Profile = "personal" | "organization";

const under = (path: string, base: string) => path === base || path.startsWith(`${base}/`);

/** `inWorkspace`: a página está dentro da área da imobiliária (as rotas de equipe também servem a quem não tem vínculo). */
export function profileOfPath(path: string, inWorkspace: boolean): Profile | null {
  if (under(path, "/empresa")) return "organization";
  if (["/dashboard", "/inbox", "/favoritos", "/minhas-reservas", "/imoveis-comprados", "/meus-anuncios"].some((base) => under(path, base))) return "personal";
  if (inWorkspace && (path === "/imobiliaria" || ["/imobiliaria/leads", "/equipe", "/anuncios", "/configuracoes/imobiliaria"].some((base) => under(path, base)))) return "organization";
  return null;
}

/** Sem vínculo ativo não existe perfil profissional, diga o que disser a aba. */
export function activeProfile(path: string, inWorkspace: boolean, stored: Profile, isMember: boolean): Profile {
  return profileOfPath(path, inWorkspace) ?? (isMember ? stored : "personal");
}

// ─── Perfil da aba (sessionStorage: não passa para outras abas nem para outra visita) ───────────
const KEY = "zhivago_profile";
const listeners = new Set<() => void>();

export function readTabProfile(): Profile {
  try { return sessionStorage.getItem(KEY) === "organization" ? "organization" : "personal"; } catch { return "personal"; }
}
export function writeTabProfile(profile: Profile) {
  if (readTabProfile() === profile) return;
  try { if (profile === "personal") sessionStorage.removeItem(KEY); else sessionStorage.setItem(KEY, profile); } catch { /* sem armazenamento: vale o pessoal */ }
  listeners.forEach((listener) => listener());
}
export function subscribeTabProfile(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
