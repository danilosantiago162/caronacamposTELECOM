import { useState } from 'react';
import type { z } from 'zod';

/** Formulário mínimo validado por um schema Zod do @carona/shared. */
export function useZodForm<S extends z.ZodTypeAny>(schema: S, initial: z.input<S>) {
  const [values, setValues] = useState<z.input<S>>(initial);
  const [errors, setErrors] = useState<Partial<Record<string, string>>>({});

  const set =
    <K extends keyof z.input<S>>(key: K) =>
    (value: z.input<S>[K]) => {
      setValues((v) => ({ ...v, [key]: value }));
      setErrors((e) => ({ ...e, [key as string]: undefined }));
    };

  /** Valida; devolve os dados já transformados ou null (e preenche os erros por campo). */
  const validate = (): z.output<S> | null => {
    const result = schema.safeParse(values);
    if (result.success) {
      setErrors({});
      return result.data;
    }
    const next: Record<string, string> = {};
    for (const issue of result.error.issues) {
      const key = String(issue.path[0] ?? 'form');
      next[key] ??= issue.message;
    }
    setErrors(next);
    return null;
  };

  return { values, errors, set, validate };
}
