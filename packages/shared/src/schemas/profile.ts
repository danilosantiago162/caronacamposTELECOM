import { z } from 'zod';

export const profileSchema = z.object({
  fullName: z.string().trim().min(3, 'Informe seu nome completo').max(120),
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
    .transform((s) => s.replace(/[\s()-]/g, ''))
    .refine((s) => s === '' || /^\+?\d{10,13}$/.test(s), 'Telefone inválido (com DDD)')
    .optional(),
});
export type PrivateProfileInput = z.infer<typeof privateProfileSchema>;

/** Tela "Meus dados": perfil público + dados privados. */
export const profileFormSchema = profileSchema.merge(privateProfileSchema);
export type ProfileFormInput = z.infer<typeof profileFormSchema>;
