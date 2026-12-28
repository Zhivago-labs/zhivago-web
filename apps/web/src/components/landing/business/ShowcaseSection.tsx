import qrcode from "qrcode-generator";
import shared from "../shared.module.css";
import { ShowcaseDemo } from "./ShowcaseDemo";
import styles from "./ShowcaseSection.module.css";

/** QR Code de verdade (mesma biblioteca do editor), com um texto que avisa que é exemplo. */
function qrPath(text: string) {
  const code = qrcode(0, "M");
  code.addData(text);
  code.make();
  const size = code.getModuleCount();
  let path = "";
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (code.isDark(y, x)) path += `M${x} ${y}h1v1h-1z`;
  return { size, path };
}

export function ShowcaseSection() {
  return (
    <section className={`${shared.section} ${styles.section}`} id="vitrine" aria-labelledby="showcase-title">
      <div className={shared.wrap}>
        <div className={styles.head}>
          <h2 id="showcase-title" className={shared.sectionTitle}>Sua marca, sua vitrine.</h2>
          <p className={shared.sectionSub}>
            Uma página personalizada para a sua imobiliária, com seus imóveis, sua identidade e seu contato. Experimente
            os quatro templates.
          </p>
        </div>
        <ShowcaseDemo qr={qrPath("Exemplo de QR Code da vitrine no Zhivago")} />
      </div>
    </section>
  );
}
