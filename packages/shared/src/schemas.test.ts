import { describe, expect, it } from 'vitest';
import {
  formatCents,
  parseBRLToCents,
  plateSchema,
  publishRideSchema,
  signUpSchema,
} from './index';

const signUp = (email: string, password: string) =>
  signUpSchema.safeParse({ fullName: 'Ana Teste', email, password, confirmPassword: password });

describe('cadastro', () => {
  it('aceita @ufrj.br e @poli.ufrj.br', () => {
    expect(signUp('ana@ufrj.br', 'Carona123').success).toBe(true);
    expect(signUp('Ana@POLI.ufrj.br', 'Carona123').success).toBe(true);
  });
  it('recusa outros domínios', () => {
    expect(signUp('ana@cos.ufrj.br', 'Carona123').success).toBe(false);
    expect(signUp('ana@gmail.com', 'Carona123').success).toBe(false);
    expect(signUp('ana@ufrj.br.evil.com', 'Carona123').success).toBe(false);
  });
  it('exige senha com letras e números', () => {
    expect(signUp('ana@ufrj.br', 'SenhaSemNumero').success).toBe(false);
    expect(signUp('ana@ufrj.br', '12345678').success).toBe(false);
  });
});

describe('veículo', () => {
  it('normaliza placa antiga e Mercosul', () => {
    expect(plateSchema.parse('abc-1234')).toBe('ABC1234');
    expect(plateSchema.parse('abc 1d23')).toBe('ABC1D23');
    expect(plateSchema.safeParse('AB12345').success).toBe(false);
  });
});

describe('dinheiro', () => {
  it('formata e interpreta reais', () => {
    expect(formatCents(650).replace(/\s/g, ' ')).toBe('R$ 6,50');
    expect(parseBRLToCents('6,50')).toBe(650);
    expect(parseBRLToCents('R$ 7')).toBe(700);
    expect(parseBRLToCents('')).toBeNull();
  });
});

describe('publicar carona', () => {
  const base = {
    vehicleId: '30000000-0000-4000-8000-000000000001',
    direction: 'ida',
    campusId: '10000000-0000-4000-8000-000000000001',
    origin: { address: 'Praça Afonso Pena', lat: -22.92, lng: -43.22 },
    destination: { address: 'CT - Fundão', lat: -22.86, lng: -43.23 },
    waypoints: [],
    routePolyline: null,
    distanceKm: null,
    durationMin: null,
    seatsTotal: 3,
    priceCents: 600,
  };
  it('exige saída no futuro', () => {
    expect(
      publishRideSchema.safeParse({ ...base, departureAt: new Date(Date.now() + 3600e3) }).success,
    ).toBe(true);
    expect(
      publishRideSchema.safeParse({ ...base, departureAt: new Date(Date.now() - 60e3) }).success,
    ).toBe(false);
  });
});
