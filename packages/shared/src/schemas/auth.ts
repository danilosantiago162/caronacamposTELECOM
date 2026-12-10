import { z } from 'zod';
import { institutionalEmailSchema, passwordSchema } from './common';

export const signUpSchema = z
  .object({
    fullName: z.string().trim().min(3, 'Informe seu nome completo').max(120),
    email: institutionalEmailSchema,
    password: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((v) => v.password === v.confirmPassword, {
    path: ['confirmPassword'],
    message: 'As senhas não coincidem',
  });
export type SignUpInput = z.infer<typeof signUpSchema>;

export const signInSchema = z.object({
  email: institutionalEmailSchema,
  password: z.string().min(1, 'Informe a senha'),
});
export type SignInInput = z.infer<typeof signInSchema>;

export const otpSchema = z.object({
  email: institutionalEmailSchema,
  token: z.string().regex(/^\d{6}$/, 'O código tem 6 dígitos'),
});
export type OtpInput = z.infer<typeof otpSchema>;
