import { beforeEach, describe, expect, it } from 'vitest';
import { pb } from './pb';
import { addLicences, assignLicence, listInvitations, listLicences, reassignLicence, revokeLicence } from './licences';

beforeEach(() => {
  localStorage.clear();
  pb.authStore.clear();
});

describe('gestion des places et invitations', () => {
  it('enregistre une attribution et refuse une seconde invitation en attente pour la même adresse', async () => {
    const [licence, secondLicence] = await addLicences(2);
    const invitation = await assignLicence(licence.id, 'client@example.com');

    expect((await listLicences()).find((item) => item.id === licence.id)?.statut).toBe('attribuee');
    expect((await listInvitations()).find((item) => item.id === invitation.id)?.email).toBe('client@example.com');
    await expect(assignLicence(secondLicence.id, 'client@example.com', undefined, 2)).rejects.toThrow('déjà en attente');
  });

  it('révoque l’invitation en attente avec la place', async () => {
    const [licence] = await addLicences(1);
    const invitation = await assignLicence(licence.id, 'client@example.com');

    await revokeLicence(licence.id);

    expect((await listLicences()).find((item) => item.id === licence.id)?.statut).toBe('revoquee');
    expect((await listInvitations()).find((item) => item.id === invitation.id)?.statut).toBe('revoquee');
  });

  it('réattribue la place sans laisser active l’ancienne invitation', async () => {
    const [licence] = await addLicences(1);
    const oldInvitation = await assignLicence(licence.id, 'old@example.com');

    const newInvitation = await reassignLicence(licence.id, 'new@example.com');
    const invitations = await listInvitations();

    expect(invitations.find((item) => item.id === oldInvitation.id)?.statut).toBe('revoquee');
    expect(invitations.find((item) => item.id === newInvitation.id)?.statut).toBe('en_attente');
    expect((await listLicences()).find((item) => item.id === licence.id)?.email).toBe('new@example.com');
  });

  it('refuse une adresse e-mail invalide sans attribuer la place', async () => {
    const [licence] = await addLicences(1);

    await expect(assignLicence(licence.id, 'pas-une-adresse')).rejects.toThrow('adresse e-mail valide');
    expect((await listLicences()).find((item) => item.id === licence.id)?.statut).toBe('disponible');
  });

  it('n’autorise pas deux attributions simultanées pour la même adresse', async () => {
    const licences = await addLicences(2);
    const results = await Promise.allSettled(licences.map((licence) => assignLicence(licence.id, 'same@example.com', undefined, 2)));

    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    expect(results.filter((result) => result.status === 'rejected')).toHaveLength(1);
  });
});
