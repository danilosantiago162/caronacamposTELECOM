import type { RequestStatus } from '@carona/shared';
import type { BadgeTone } from '@/components/ui';

export const requestStatusUi: Record<RequestStatus, { label: string; tone: BadgeTone }> = {
  pendente: { label: 'Aguardando condutor', tone: 'warning' },
  aceita: { label: 'Vaga confirmada', tone: 'success' },
  recusada: { label: 'Recusada', tone: 'danger' },
  cancelada: { label: 'Cancelada', tone: 'neutral' },
  concluida: { label: 'Concluída', tone: 'neutral' },
};
