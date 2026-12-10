/** Chaves do React Query centralizadas (facilita invalidação entre features). */
export const queryKeys = {
  profile: (userId: string) => ['profile', userId] as const,
  privateProfile: (userId: string) => ['profile-private', userId] as const,
  driverStatus: (userId: string) => ['driver-status', userId] as const,
  vehicles: (userId: string) => ['vehicles', userId] as const,
  vehicle: (vehicleId: string) => ['vehicle', vehicleId] as const,
  campuses: ['campuses'] as const,
  myOfferedRides: (userId: string) => ['rides', 'offered', userId] as const,
  rides: ['rides'] as const,
};
