import { DEFAULT_KM_PER_LITER } from '@carona/shared';
import { router } from 'expo-router';
import { useCreateVehicle } from '@/features/vehicles/api';
import { VehicleForm } from '@/features/vehicles/components/vehicle-form';

export default function NewVehicleScreen() {
  const create = useCreateVehicle();
  return (
    <VehicleForm
      initial={{
        plate: '',
        brand: '',
        model: '',
        color: '',
        kmPerLiter: String(DEFAULT_KM_PER_LITER),
      }}
      submitLabel="Cadastrar veículo"
      submitting={create.isPending}
      error={create.error}
      onSubmit={(input) => create.mutate(input, { onSuccess: () => router.back() })}
    />
  );
}
