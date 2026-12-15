import { PageState } from "@/components/feedback/PageState";
import styles from "../../imobiliaria/[id]/page.module.css";
export default function NotFound() { return <main className={styles.main}><PageState kind="not-found" title="Vitrine não encontrada" message="Este endereço não corresponde a uma vitrine publicada. Você pode continuar a busca por outros imóveis." href="/imoveis" /></main>; }
