/** Domínios de email aceitos no cadastro. Espelha a tabela `allowed_email_domains` do banco. */
export const ALLOWED_EMAIL_DOMAINS = ['ufrj.br', 'poli.ufrj.br'] as const;

export const APP_ROLES = ['passenger', 'driver', 'admin'] as const;
export type AppRole = (typeof APP_ROLES)[number];

export const DOC_TYPES = ['rg', 'cnh', 'enrollment'] as const;
export type DocType = (typeof DOC_TYPES)[number];

export const DOC_STATUSES = ['pendente', 'aprovado', 'rejeitado'] as const;
export type DocStatus = (typeof DOC_STATUSES)[number];

export const RIDE_DIRECTIONS = ['ida', 'volta'] as const;
export type RideDirection = (typeof RIDE_DIRECTIONS)[number];

export const RIDE_STATUSES = [
  'aberta',
  'lotada',
  'em_andamento',
  'concluida',
  'cancelada',
] as const;
export type RideStatus = (typeof RIDE_STATUSES)[number];

export const REQUEST_STATUSES = [
  'pendente',
  'aceita',
  'recusada',
  'cancelada',
  'concluida',
] as const;
export type RequestStatus = (typeof REQUEST_STATUSES)[number];

/** Solicitações que ocupam (ou podem ocupar) vaga — só pode haver uma por passageiro por carona. */
export const ACTIVE_REQUEST_STATUSES = [
  'pendente',
  'aceita',
] as const satisfies readonly RequestStatus[];

export const DEFAULT_KM_PER_LITER = 10;
export const SIGNED_URL_TTL_SECONDS = 60;
export const MAX_SEATS = 6;

// Garante em tempo de compilação que as constantes batem com os enums do banco.
import type { Database } from './database.types';
type DbEnums = Database['public']['Enums'];
type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;
const _enumsMatch: [
  Same<AppRole, DbEnums['app_role']>,
  Same<DocType, DbEnums['doc_type']>,
  Same<DocStatus, DbEnums['doc_status']>,
  Same<RideDirection, DbEnums['ride_direction']>,
  Same<RideStatus, DbEnums['ride_status']>,
  Same<RequestStatus, DbEnums['request_status']>,
] = [true, true, true, true, true, true];
void _enumsMatch;
