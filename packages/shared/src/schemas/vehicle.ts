import { z } from 'zod';
import { DEFAULT_KM_PER_LITER } from '../constants';

/** Placa antiga (ABC1234) ou Mercosul (ABC1D23). */
export const plateSchema = z
  .string()
  .trim()
  .toUpperCase()
  .transform((s) => s.replace(/[\s-]/g, ''))
  .refine((s) => /^[A-Z]{3}\d[A-Z0-9]\d{2}$/.test(s), 'Placa inválida (ex.: ABC1D23)');

export const vehicleSchema = z.object({
  plate: plateSchema,
  brand: z.string().trim().min(2, 'Informe a marca').max(40),
  model: z.string().trim().min(1, 'Informe o modelo').max(60),
  color: z.string().trim().min(3, 'Informe a cor').max(30),
  /** Aceita "10,5" vindo de um campo de texto. */
  kmPerLiter: z
    .union([z.number(), z.string()])
    .transform((v) => (typeof v === 'number' ? v : Number(v.replace(',', '.'))))
    .pipe(
      z
        .number({ invalid_type_error: 'Número inválido' })
        .positive('Informe o consumo')
        .max(50, 'Consumo inválido'),
    )
    .default(DEFAULT_KM_PER_LITER),
});
export type VehicleInput = z.infer<typeof vehicleSchema>;
