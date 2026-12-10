import { z } from 'zod';
import { DEFAULT_KM_PER_LITER } from '../constants';

/** Placa antiga (ABC1234) ou Mercosul (ABC1D23). */
export const plateSchema = z
  .string()
  .trim()
  .toUpperCase()
  .transform((s) => s.replace(/[\s-]/g, ''))
  .refine((s) => /^[A-Z]{3}\d[A-Z0-9]\d{2}$/.test(s), 'Placa inválida');

export const vehicleSchema = z.object({
  plate: plateSchema,
  brand: z.string().trim().min(2).max(40),
  model: z.string().trim().min(1).max(60),
  color: z.string().trim().min(3).max(30),
  kmPerLiter: z.number().positive().max(50).default(DEFAULT_KM_PER_LITER),
});
export type VehicleInput = z.infer<typeof vehicleSchema>;
