/**
 * Segue para o destino depois de entrar, com navegação completa do navegador.
 *
 * Não usa o `redirect()` da ação: quando o destino também redireciona (ex.: /anuncios/novo de quem não
 * tem imobiliária), o Next 16 quebra a página ("Rendered more hooks…"). A promessa não termina de
 * propósito, para o botão continuar em "Entrando…" até a próxima página abrir.
 */
export function leaveTo(path: string): Promise<never> {
  window.location.replace(path);
  return new Promise(() => {});
}
