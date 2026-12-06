import type { Appointment, Prospect, Sale, Simulation } from '../types';

const ACTIVE_APPOINTMENT_STATUSES = new Set<Appointment['statut']>([
  'programme',
  'confirme',
  'a-reprogrammer',
]);

export function getActiveAppointments<T extends Pick<Appointment, 'statut'>>(appointments: readonly T[]): T[] {
  return appointments.filter((appointment) => ACTIVE_APPOINTMENT_STATUSES.has(appointment.statut));
}

export function getValidatedSales<T extends Pick<Sale, 'statut'>>(sales: readonly T[]): T[] {
  return sales.filter((sale) => sale.statut === 'validee');
}

export function getConvertedSimulationIds(
  simulations: readonly Pick<Simulation, 'id' | 'statutVente'>[],
  sales: readonly Pick<Sale, 'statut' | 'simulationId'>[],
): Set<string> {
  const simulationIds = new Set(simulations.map((simulation) => simulation.id));
  const converted = new Set(
    simulations
      .filter((simulation) => simulation.statutVente === 'acceptee')
      .map((simulation) => simulation.id),
  );

  for (const sale of getValidatedSales(sales)) {
    if (sale.simulationId && simulationIds.has(sale.simulationId)) converted.add(sale.simulationId);
  }

  return converted;
}

export function getWonProspectIds(
  prospects: readonly Pick<Prospect, 'id' | 'statut'>[],
  sales: readonly Pick<Sale, 'statut' | 'prospectId'>[],
): Set<string> {
  const prospectIds = new Set(prospects.map((prospect) => prospect.id));
  const won = new Set(
    prospects
      .filter((prospect) => prospect.statut === 'gagne' || prospect.statut === 'signe')
      .map((prospect) => prospect.id),
  );

  for (const sale of getValidatedSales(sales)) {
    if (sale.prospectId && prospectIds.has(sale.prospectId)) won.add(sale.prospectId);
  }

  return won;
}
