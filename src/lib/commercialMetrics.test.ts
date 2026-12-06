import { describe, expect, it } from 'vitest';
import {
  getActiveAppointments,
  getConvertedSimulationIds,
  getValidatedSales,
  getWonProspectIds,
} from './commercialMetrics';

describe('commercial metrics', () => {
  it('counts only active appointments and validated sales', () => {
    expect(getActiveAppointments([
      { statut: 'programme' },
      { statut: 'confirme' },
      { statut: 'a-reprogrammer' },
      { statut: 'realise' },
      { statut: 'annule' },
    ])).toHaveLength(3);

    expect(getValidatedSales([
      { statut: 'validee' },
      { statut: 'brouillon' },
      { statut: 'annulee' },
    ])).toEqual([{ statut: 'validee' }]);
  });

  it('deduplicates converted simulations across legacy statuses and sales', () => {
    expect(getConvertedSimulationIds(
      [
        { id: 'legacy', statutVente: 'acceptee' },
        { id: 'sold', statutVente: undefined },
        { id: 'open', statutVente: undefined },
      ],
      [
        { statut: 'validee', simulationId: 'sold' },
        { statut: 'validee', simulationId: 'sold' },
        { statut: 'brouillon', simulationId: 'open' },
        { statut: 'validee', simulationId: 'missing' },
      ],
    )).toEqual(new Set(['legacy', 'sold']));
  });

  it('counts won prospects from either their status or a validated linked sale', () => {
    expect(getWonProspectIds(
      [
        { id: 'won', statut: 'gagne' },
        { id: 'signed', statut: 'signe' },
        { id: 'sold', statut: 'qualifie' },
        { id: 'cancelled', statut: 'qualifie' },
      ],
      [
        { statut: 'validee', prospectId: 'sold' },
        { statut: 'annulee', prospectId: 'cancelled' },
      ],
    )).toEqual(new Set(['won', 'signed', 'sold']));
  });
});
