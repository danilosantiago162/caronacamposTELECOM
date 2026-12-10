import { z } from 'zod';
import { MAX_SEATS, RIDE_DIRECTIONS } from '../constants';
import { latLngSchema, placeSchema } from './common';

export const waypointSchema = latLngSchema.extend({
  label: z.string().trim().min(2).max(120),
});

export const publishRideSchema = z
  .object({
    vehicleId: z.string().uuid('Escolha um veículo'),
    direction: z.enum(RIDE_DIRECTIONS),
    campusId: z.string().uuid('Escolha o campus'),
    origin: placeSchema,
    destination: placeSchema,
    waypoints: z.array(waypointSchema).max(8, 'No máximo 8 pontos de passagem'),
    routePolyline: z.string().min(1).nullable(),
    distanceKm: z.number().nonnegative().nullable(),
    durationMin: z.number().int().nonnegative().nullable(),
    departureAt: z.coerce.date(),
    seatsTotal: z.number().int().min(1).max(MAX_SEATS),
    priceCents: z.number().int().min(0).max(100_00),
  })
  .refine((v) => v.departureAt.getTime() > Date.now(), {
    path: ['departureAt'],
    message: 'A saída precisa ser no futuro',
  });
export type PublishRideInput = z.infer<typeof publishRideSchema>;

export const rideFiltersSchema = z.object({
  direction: z.enum(RIDE_DIRECTIONS),
  campusId: z.string().uuid().optional(),
  neighborhood: z.string().trim().optional(),
  date: z.coerce.date().optional(),
});
export type RideFilters = z.infer<typeof rideFiltersSchema>;
