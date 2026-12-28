import type { Metadata } from "next";
import { AuthLayout } from "@/components/auth/AuthLayout";
import { LoginForm } from "@/components/auth/LoginForm";

export const metadata: Metadata = {
  title: "Entrar",
};

type Props = { searchParams: Promise<{ next?: string }> };

export default async function LoginPage({ searchParams }: Props) {
  const { next } = await searchParams;

  return (
    <AuthLayout title="Que bom ter você de volta." subtitle="Entre para acessar seus imóveis, favoritos e mensagens.">
      <LoginForm next={next} />
    </AuthLayout>
  );
}
