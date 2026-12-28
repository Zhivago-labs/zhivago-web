import Link from "next/link";
import Image from "next/image";
import { getSessionUser } from "@/lib/session";
import { HeaderNav } from "@/components/HeaderNav";
import logoImage from "../../public/images/system/logo-440.webp";
import styles from "./SiteHeader.module.css";

export async function SiteHeader() {
  const user = await getSessionUser();

  return (
    <header className={styles.header}>
      <div className={styles.container}>
        {/* Com login, "/" levaria ao painel; o logo mantém o perfil em uso nesta aba. */}
        <Link href={user ? "/imoveis" : "/"} className={styles.logo}>
          <Image
            src={logoImage} unoptimized
            alt="Zhivago, início"
            width={146}
            height={44}
            className={styles.logoImage}
            priority
          />
        </Link>

        <HeaderNav user={user} />
      </div>
    </header>
  );
}


