import type { Metadata } from "next";
import { RegisterForm } from "@/components/auth/RegisterForm";

export const metadata: Metadata = {
  title: "Criar conta",
};

type Props = { searchParams: Promise<{ next?: string; tipo?: string }> };

export default async function RegisterPage({ searchParams }: Props) {
  const { next, tipo } = await searchParams;
  // ?tipo=imobiliaria: quem escolheu "Criar conta de imobiliária" já começa no perfil certo.
  return <RegisterForm next={next} initialType={tipo === "imobiliaria" ? "AGENCY" : "INDIVIDUAL"} />;
}
