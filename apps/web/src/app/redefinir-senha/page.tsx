import type { Metadata } from "next";
import { ResetPasswordForm } from "@/components/auth/ResetPasswordForm";

export const metadata: Metadata = {
  title: "Redefinir senha",
};

type Props = { searchParams: Promise<{ email?: string }> };

export default async function ResetPasswordPage({ searchParams }: Props) {
  const { email } = await searchParams;
  return <ResetPasswordForm initialEmail={email} />;
}
