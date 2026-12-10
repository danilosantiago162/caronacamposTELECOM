import { z } from 'zod';
import { placeSchema, reasonSchema } from './common';

export const requestSeatSchema = z.object({
  rideId: z.string().uuid(),
  pickup: placeSchema,
});
export type RequestSeatInput = z.infer<typeof requestSeatSchema>;

export const rejectRequestSchema = z.object({
  requestId: z.string().uuid(),
  reason: reasonSchema,
});

export const messageSchema = z.object({
  requestId: z.string().uuid(),
  body: z.string().trim().min(1).max(2000),
});
