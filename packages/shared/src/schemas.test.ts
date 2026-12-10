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

describe('formulários', () => {
  it('consumo aceita vírgula e usa 10 km/L por padrão', async () => {
    const { vehicleSchema } = await import('./index');
    const base = { plate: 'abc1d23', brand: 'Fiat', model: 'Argo', color: 'Prata' };
    expect(vehicleSchema.parse({ ...base, kmPerLiter: '12,5' }).kmPerLiter).toBe(12.5);
    expect(vehicleSchema.parse(base).kmPerLiter).toBe(10);
    expect(vehicleSchema.safeParse({ ...base, kmPerLiter: 'abc' }).success).toBe(false);
  });
  it('telefone aceita máscara e pode ficar vazio', async () => {
    const { profileFormSchema } = await import('./index');
    const base = { fullName: 'Ana Teste', address: 'Rua A, 100' };
    expect(profileFormSchema.parse({ ...base, phone: '(21) 99999-0000' }).phone).toBe(
      '21999990000',
    );
    expect(profileFormSchema.safeParse({ ...base, phone: '' }).success).toBe(true);
    expect(profileFormSchema.safeParse({ ...base, phone: '123' }).success).toBe(false);
  });
});

describe('polyline', () => {
  it('decodifica o exemplo da documentação do Google', async () => {
    const { decodePolyline } = await import('./index');
    // https://developers.google.com/maps/documentation/utilities/polylinealgorithm
    expect(decodePolyline('_p~iF~ps|U_ulLnnqC_mqNvxq`@')).toEqual([
      { latitude: 38.5, longitude: -120.2 },
      { latitude: 40.7, longitude: -120.95 },
      { latitude: 43.252, longitude: -126.453 },
    ]);
  });
});
