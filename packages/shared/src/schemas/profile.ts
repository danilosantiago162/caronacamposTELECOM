import { z } from 'zod';

export const profileSchema = z.object({
  fullName: z.string().trim().min(3).max(120),
  course: z.string().trim().max(120).optional().or(z.literal('')),
  pixKey: z.string().trim().max(140).optional().or(z.literal('')),
});
export type ProfileInput = z.infer<typeof profileSchema>;

/** Dados sensíveis — só o dono e admins enxergam. */
export const privateProfileSchema = z.object({
  address: z.string().trim().min(5, 'Informe seu endereço').max(300),
  phone: z
    .string()
    .trim()
    .regex(/^\+?\d{10,13}$/, 'Telefone inválido (só números, com DDD)')
    .optional()
    .or(z.literal('')),
});
export type PrivateProfileInput = z.infer<typeof privateProfileSchema>;
