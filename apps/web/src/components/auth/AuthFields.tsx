"use client";

import { useState, useTransition, type ComponentProps, type FormEvent, type ReactNode } from "react";
import { Check, CircleAlert, Eye, EyeOff } from "@/components/icons";
import { PASSWORD_MIN } from "@/lib/auth-validation";
import shared from "@/components/landing/shared.module.css";
import styles from "./AuthForm.module.css";

export type FieldErrors = Record<string, ReactNode>;

type FieldProps = Omit<ComponentProps<"input">, "id" | "name"> & {
  /** Serve de `id` e de `name`. */
  name: string;
  label: string;
  optional?: boolean;
  hint?: ReactNode;
  error?: ReactNode;
  /** Botão sobre o campo (ex.: mostrar senha). */
  adornment?: ReactNode;
};

export function TextField({ name, label, optional, hint, error, adornment, className, ...input }: FieldProps) {
  const describedBy = [error && `${name}-error`, hint && `${name}-hint`].filter(Boolean).join(" ");
  const control = (
    <input
      id={name}
      name={name}
      type="text"
      aria-required={!optional || undefined}
      aria-invalid={error ? true : undefined}
      aria-describedby={describedBy || undefined}
      className={`${styles.input} ${className ?? ""}`}
      {...input}
    />
  );

  return (
    <div className={styles.field}>
      <label htmlFor={name} className={styles.label}>
        {label}
        {optional && <span className={styles.optional}> (opcional)</span>}
      </label>
      {adornment ? <div className={styles.control}>{control}{adornment}</div> : control}
      {error && <p id={`${name}-error`} className={styles.error}><CircleAlert size={16} aria-hidden="true" /><span>{error}</span></p>}
      {hint && <div id={`${name}-hint`} aria-live="polite">{hint}</div>}
    </div>
  );
}

export function PasswordField(props: FieldProps) {
  const [visible, setVisible] = useState(false);
  return (
    <TextField
      {...props}
      type={visible ? "text" : "password"}
      autoCapitalize="none"
      spellCheck={false}
      adornment={
        <button
          type="button"
          className={styles.toggle}
          onClick={() => setVisible(!visible)}
          aria-label={visible ? "Ocultar senha" : "Mostrar senha"}
          aria-controls={props.name}
        >
          {visible ? <EyeOff size={20} aria-hidden="true" /> : <Eye size={20} aria-hidden="true" />}
        </button>
      }
    />
  );
}

/** Senha nova + confirmação, com o requisito real e o aviso de que as duas conferem. */
export function NewPasswordFields({ name, label, errors }: { name: string; label: string; errors: FieldErrors }) {
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const longEnough = password.length >= PASSWORD_MIN;
  const matches = confirmation.length > 0 && confirmation === password;
  // Só acusa diferença quando já dá para saber, sem reclamar a cada letra.
  const differs = confirmation.length > 0 && !matches && (confirmation.length >= password.length || !password.startsWith(confirmation));

  return (
    <>
      <PasswordField
        name={name}
        label={label}
        autoComplete="new-password"
        onChange={(event) => setPassword(event.target.value)}
        error={errors[name]}
        hint={
          <p className={longEnough ? styles.ok : styles.hint}>
            {longEnough && <Check size={16} aria-hidden="true" />}
            Mínimo de {PASSWORD_MIN} caracteres
          </p>
        }
      />
      <PasswordField
        name="confirmPassword"
        label="Confirme a senha"
        autoComplete="new-password"
        onChange={(event) => setConfirmation(event.target.value)}
        error={errors.confirmPassword ?? (differs ? "As senhas não são iguais." : undefined)}
        hint={matches ? <p className={styles.ok}><Check size={16} aria-hidden="true" />As senhas são iguais</p> : undefined}
      />
    </>
  );
}

/** Erros da senha nova, na ordem dos campos. */
export function newPasswordErrors(data: FormData, name: string): FieldErrors {
  const password = String(data.get(name) ?? "");
  const confirmation = String(data.get("confirmPassword") ?? "");
  return {
    ...(password.length < PASSWORD_MIN ? { [name]: password ? `Use pelo menos ${PASSWORD_MIN} caracteres.` : "Crie uma senha." } : {}),
    ...(!confirmation ? { confirmPassword: "Digite a senha outra vez." } : confirmation !== password ? { confirmPassword: "As senhas não são iguais." } : {}),
  };
}

export function ChoiceGroup<T extends string>({ name, legend, value, onChange, options }: {
  name: string;
  legend: string;
  value: T;
  onChange: (value: T) => void;
  options: { value: T; title: string; text?: string }[];
}) {
  return (
    <fieldset className={styles.choices}>
      <legend className={shared.srOnly}>{legend}</legend>
      {options.map((option) => (
        <label key={option.value} className={styles.choice}>
          <input type="radio" name={name} value={option.value} checked={value === option.value} onChange={() => onChange(option.value)} />
          <strong>{option.title}</strong>
          {option.text && <small>{option.text}</small>}
        </label>
      ))}
    </fieldset>
  );
}

export function FormAlert({ children }: { children?: ReactNode }) {
  // A região existe desde o início: leitores de tela só anunciam o que muda dentro dela.
  return (
    <div role="alert" className={styles.alertRegion}>
      {children && <div className={styles.alert}><CircleAlert size={18} aria-hidden="true" /><div>{children}</div></div>}
    </div>
  );
}

export function SubmitButton({ pending, busyLabel, children }: { pending: boolean; busyLabel: string; children: ReactNode }) {
  return (
    <button type="submit" className={`${shared.btnPink} ${styles.submit}`} disabled={pending}>
      {pending ? busyLabel : children}
    </button>
  );
}

/**
 * Envio com conferência nos campos. `validate` devolve os erros na ordem da tela (o primeiro recebe
 * o foco) ou `null` para não enviar agora (ex.: só avançou de etapa).
 *
 * `action` + `onSubmit`: com `action` o React segura um envio feito antes de a página ficar pronta (a
 * senha nunca vai parar no endereço); o `preventDefault` evita que ele limpe os campos se der erro.
 */
export function useAuthForm({ validate, submit }: {
  validate: (data: FormData) => FieldErrors | null;
  submit: (data: FormData) => Promise<void>;
}) {
  const [errors, setErrors] = useState<FieldErrors>({});
  const [alert, setAlert] = useState<ReactNode>(null);
  const [pending, startTransition] = useTransition();

  const formProps = {
    noValidate: true,
    action: () => {},
    onSubmit: (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      if (pending) return;
      const form = event.currentTarget;
      const data = new FormData(form);
      setAlert(null);
      const found = validate(data);
      setErrors(found ?? {});
      if (!found) return;
      const [first] = Object.keys(found);
      if (first) {
        (form.elements.namedItem(first) as HTMLElement | null)?.focus();
        return;
      }
      startTransition(() => submit(data));
    },
    // O erro some assim que a pessoa mexe no campo.
    onInput: (event: FormEvent<HTMLFormElement>) => {
      const { name } = event.target as HTMLInputElement;
      setErrors((current) => {
        if (!(name in current)) return current;
        const rest = { ...current };
        delete rest[name];
        return rest;
      });
    },
  };

  return { errors, setErrors, alert, setAlert, pending, formProps };
}
