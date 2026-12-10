import { z } from 'zod';
import { ALLOWED_EMAIL_DOMAINS } from '../constants';

export function emailDomain(email: string): string {
  return email.trim().toLowerCase().split('@')[1] ?? '';
}

export function isInstitutionalEmail(email: string): boolean {
  return (ALLOWED_EMAIL_DOMAINS as readonly string[]).includes(emailDomain(email));
}

export const institutionalEmailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email('Email inválido')
  .refine(isInstitutionalEmail, {
    message: `Use seu email institucional (${ALLOWED_EMAIL_DOMAINS.map((d) => '@' + d).join(', ')})`,
  });

export const passwordSchema = z
  .string()
  .min(8, 'A senha precisa ter ao menos 8 caracteres')
  .regex(/[A-Za-z]/, 'A senha precisa ter letras')
  .regex(/\d/, 'A senha precisa ter números');

export const latLngSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});

export const placeSchema = latLngSchema.extend({
  address: z.string().trim().min(3, 'Endereço obrigatório'),
});
export type Place = z.infer<typeof placeSchema>;

/** Motivo obrigatório (recusa, rejeição, cancelamento). */
export const reasonSchema = z.string().trim().min(3, 'Informe o motivo').max(500);
