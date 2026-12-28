"use client";

import Link from "next/link";
import { loginAction } from "@/lib/actions/auth";
import { leaveTo } from "@/lib/leave-to";
import { isValidEmail } from "@/lib/auth-validation";
import { FormAlert, PasswordField, SubmitButton, TextField, useAuthForm } from "./AuthFields";
import { GoogleSignInButton } from "./GoogleSignInButton";
import styles from "./AuthForm.module.css";

export function LoginForm({ next }: { next?: string }) {
  const { errors, alert, setAlert, pending, formProps } = useAuthForm({
    validate: (data) => ({
      ...(!isValidEmail(String(data.get("email"))) ? { email: "Digite um e-mail válido, como nome@email.com." } : {}),
      ...(!data.get("password") ? { password: "Digite sua senha." } : {}),
    }),
    // Em caso de sucesso a action redireciona (destino pedido em `next` ou a área do perfil).
    submit: async (data) => {
      const result = await loginAction(undefined, data);
      if (result && "redirectTo" in result) return leaveTo(result.redirectTo);
      if (result?.error) setAlert(result.error);
    },
  });

  return (
    <form {...formProps} className={styles.form}>
      {next && <input type="hidden" name="next" value={next} />}

      <TextField name="email" label="E-mail" type="email" inputMode="email" autoComplete="email" error={errors.email} />
      <PasswordField name="password" label="Senha" autoComplete="current-password" error={errors.password} />
      <Link href="/esqueci-senha" className={styles.inlineLink}>Esqueceu sua senha?</Link>

      <FormAlert>{alert}</FormAlert>
      <SubmitButton pending={pending} busyLabel="Entrando…">Entrar</SubmitButton>

      <div className={styles.divider}>ou</div>
      <GoogleSignInButton next={next} />

      <p className={styles.switch}>
        Ainda não tem conta?{" "}
        <Link href={next ? `/cadastro?next=${encodeURIComponent(next)}` : "/cadastro"}>Criar conta</Link>
      </p>
    </form>
  );
}
