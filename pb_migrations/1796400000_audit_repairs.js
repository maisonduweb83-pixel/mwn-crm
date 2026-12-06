/// <reference path="../pb_data/types.d.ts" />

migrate((app) => {
  const textField = (id, name) => new Field({
    autogeneratePattern: '',
    help: '',
    hidden: false,
    id,
    max: 0,
    min: 0,
    name,
    pattern: '',
    presentable: false,
    primaryKey: false,
    required: false,
    system: false,
    type: 'text',
  });

  const numberField = (id, name) => new Field({
    help: '',
    hidden: false,
    id,
    max: null,
    min: null,
    name,
    onlyInt: false,
    presentable: false,
    required: false,
    system: false,
    type: 'number',
  });

  const boolField = (id, name) => new Field({
    help: '',
    hidden: false,
    id,
    name,
    presentable: false,
    required: false,
    system: false,
    type: 'bool',
  });

  const jsonField = (id, name) => new Field({
    help: '',
    hidden: false,
    id,
    maxSize: 0,
    name,
    presentable: false,
    required: false,
    system: false,
    type: 'json',
  });

  const fileField = (id, name, maxSize = 31457280) => new Field({
    help: '',
    hidden: false,
    id,
    maxSelect: 1,
    maxSize,
    mimeTypes: [],
    name,
    presentable: false,
    protected: false,
    required: false,
    system: false,
    thumbs: [],
    type: 'file',
  });

  const addIfMissing = (col, field) => {
    if (!col.fields.getByName(field.name)) {
      col.fields.add(field);
    }
  };

  // 1. prospects
  const prospects = app.findCollectionByNameOrId('prospects');
  addIfMissing(prospects, textField('txt_pr_commune', 'commune'));
  addIfMissing(prospects, numberField('num_pr_lat', 'lat'));
  addIfMissing(prospects, numberField('num_pr_lng', 'lng'));
  addIfMissing(prospects, textField('txt_pr_locstat', 'locationStatus'));
  addIfMissing(prospects, textField('txt_pr_simid', 'simulationId'));
  addIfMissing(prospects, textField('txt_pr_compname', 'companyName'));
  addIfMissing(prospects, jsonField('jsn_pr_consent', 'consent'));
  app.save(prospects);

  // 2. simulation
  const simulation = app.findCollectionByNameOrId('simulation');
  addIfMissing(simulation, numberField('num_sim_lat', 'lat'));
  addIfMissing(simulation, numberField('num_sim_lng', 'lng'));
  addIfMissing(simulation, textField('txt_sim_locstat', 'locationStatus'));
  addIfMissing(simulation, textField('txt_sim_pacvar', 'pacVariant'));
  addIfMissing(simulation, boolField('bol_sim_draft', 'draft'));
  addIfMissing(simulation, jsonField('jsn_sim_consent', 'consent'));
  addIfMissing(simulation, numberField('num_sim_lastsaved', 'lastSavedAt'));
  addIfMissing(simulation, boolField('bol_sim_aides', 'souhaiteAidesEtat'));
  addIfMissing(simulation, numberField('num_sim_rfr', 'revenuFiscalReference'));
  addIfMissing(simulation, jsonField('jsn_sim_photos', 'photos'));
  addIfMissing(simulation, jsonField('jsn_sim_photopaths', 'photoPaths'));
  addIfMissing(simulation, jsonField('jsn_sim_videos', 'videos'));
  addIfMissing(simulation, jsonField('jsn_sim_videopaths', 'videoPaths'));
  app.save(simulation);

  // 3. prospection_passages
  const passages = app.findCollectionByNameOrId('prospection_passages');
  addIfMissing(passages, textField('txt_pp_commid', 'commercialId'));
  addIfMissing(passages, textField('txt_pp_commnom', 'commercialNom'));
  addIfMissing(passages, numberField('num_pp_lat', 'lat'));
  addIfMissing(passages, numberField('num_pp_lng', 'lng'));
  addIfMissing(passages, textField('txt_pp_adresse', 'adresse'));
  addIfMissing(passages, textField('txt_pp_statut', 'statut'));
  addIfMissing(passages, textField('txt_pp_note', 'note'));
  addIfMissing(passages, textField('txt_pp_photo', 'photo'));
  addIfMissing(passages, fileField('fil_pp_photofile', 'photoFile'));
  addIfMissing(passages, textField('txt_pp_photopath', 'photoPath'));
  addIfMissing(passages, textField('txt_pp_ownerid', 'ownerId'));
  addIfMissing(passages, textField('txt_pp_prospectid', 'prospectId'));
  addIfMissing(passages, numberField('num_pp_createdat', 'createdAt'));
  addIfMissing(passages, numberField('num_pp_updatedat', 'updatedAt'));
  app.save(passages);

  // 4. memberships (GPS + presence + timestamps)
  const memberships = app.findCollectionByNameOrId('memberships');
  addIfMissing(memberships, numberField('num_mem_lat', 'lastLat'));
  addIfMissing(memberships, numberField('num_mem_lng', 'lastLng'));
  addIfMissing(memberships, numberField('num_mem_acc', 'locationAccuracy'));
  addIfMissing(memberships, numberField('num_mem_posat', 'lastPositionAt'));
  addIfMissing(memberships, numberField('num_mem_seenat', 'lastSeenAt'));
  addIfMissing(memberships, boolField('bol_mem_online', 'isOnline'));
  addIfMissing(memberships, numberField('num_mem_createdat', 'createdAt'));
  addIfMissing(memberships, numberField('num_mem_updatedat', 'updatedAt'));
  app.save(memberships);

  // 5. audit_logs
  const auditLogs = app.findCollectionByNameOrId('audit_logs');
  addIfMissing(auditLogs, numberField('num_aud_ts', 'timestamp'));
  addIfMissing(auditLogs, numberField('num_aud_createdat', 'createdAt'));
  addIfMissing(auditLogs, textField('txt_aud_userid', 'userId'));
  addIfMissing(auditLogs, textField('txt_aud_email', 'userEmail'));
  addIfMissing(auditLogs, textField('txt_aud_role', 'userRole'));
  addIfMissing(auditLogs, textField('txt_aud_action', 'action'));
  addIfMissing(auditLogs, textField('txt_aud_entity', 'entity'));
  addIfMissing(auditLogs, textField('txt_aud_entityid', 'entityId'));
  addIfMissing(auditLogs, textField('txt_aud_result', 'result'));
  addIfMissing(auditLogs, jsonField('jsn_aud_meta', 'metadata'));
  app.save(auditLogs);

  // 6. consent_records
  const consentRecords = app.findCollectionByNameOrId('consent_records');
  addIfMissing(consentRecords, textField('txt_cr_prospectid', 'prospectId'));
  addIfMissing(consentRecords, textField('txt_cr_simid', 'simulationId'));
  addIfMissing(consentRecords, textField('txt_cr_cname', 'clientName'));
  addIfMissing(consentRecords, textField('txt_cr_cemail', 'clientEmail'));
  addIfMissing(consentRecords, textField('txt_cr_cphone', 'clientPhone'));
  addIfMissing(consentRecords, boolField('bol_cr_cgu', 'cguAccepted'));
  addIfMissing(consentRecords, textField('txt_cr_cguver', 'cguVersion'));
  addIfMissing(consentRecords, boolField('bol_cr_contact', 'contactAccepted'));
  addIfMissing(consentRecords, textField('txt_cr_contactver', 'contactVersion'));
  addIfMissing(consentRecords, textField('txt_cr_text', 'consentText'));
  addIfMissing(consentRecords, textField('txt_cr_source', 'source'));
  addIfMissing(consentRecords, textField('txt_cr_ua', 'userAgent'));
  addIfMissing(consentRecords, textField('txt_cr_acceptedat', 'acceptedAt'));
  addIfMissing(consentRecords, textField('txt_cr_createdby', 'createdBy'));
  addIfMissing(consentRecords, numberField('num_cr_createdat', 'createdAt'));
  app.save(consentRecords);

  // 7. licenses
  const licenses = app.findCollectionByNameOrId('licenses');
  addIfMissing(licenses, textField('txt_lic_socid', 'societeId'));
  addIfMissing(licenses, textField('txt_lic_commid', 'commercialId'));
  addIfMissing(licenses, textField('txt_lic_email', 'email'));
  addIfMissing(licenses, textField('txt_lic_statut', 'statut'));
  addIfMissing(licenses, numberField('num_lic_assignedat', 'assignedAt'));
  addIfMissing(licenses, numberField('num_lic_revokedat', 'revokedAt'));
  addIfMissing(licenses, numberField('num_lic_createdat', 'createdAt'));
  addIfMissing(licenses, numberField('num_lic_updatedat', 'updatedAt'));
  addIfMissing(licenses, textField('txt_lic_plancode', 'planCode'));
  addIfMissing(licenses, numberField('num_lic_maxseats', 'maxSeats'));
  app.save(licenses);

  // 8. invitations
  const invitations = app.findCollectionByNameOrId('invitations');
  addIfMissing(invitations, textField('txt_inv_socid', 'societeId'));
  addIfMissing(invitations, textField('txt_inv_licid', 'licenceId'));
  addIfMissing(invitations, textField('txt_inv_email', 'email'));
  addIfMissing(invitations, textField('txt_inv_role', 'role'));
  addIfMissing(invitations, textField('txt_inv_token', 'token'));
  addIfMissing(invitations, textField('txt_inv_statut', 'statut'));
  addIfMissing(invitations, numberField('num_inv_expiresat', 'expiresAt'));
  addIfMissing(invitations, numberField('num_inv_acceptedat', 'acceptedAt'));
  addIfMissing(invitations, textField('txt_inv_acceptedby', 'acceptedBy'));
  addIfMissing(invitations, numberField('num_inv_revokedat', 'revokedAt'));
  addIfMissing(invitations, numberField('num_inv_createdat', 'createdAt'));
  addIfMissing(invitations, numberField('num_inv_updatedat', 'updatedAt'));
  addIfMissing(invitations, textField('txt_inv_createdby', 'createdBy'));
  invitations.listRule = '@request.auth.id != "" && (companyId = @request.auth.companyId || email = @request.auth.email)';
  invitations.viewRule = '@request.auth.id != "" && (companyId = @request.auth.companyId || email = @request.auth.email)';
  invitations.updateRule = '@request.auth.id != "" && (companyId = @request.auth.companyId || email = @request.auth.email)';
  app.save(invitations);

  // 9. signup_intents
  const signupIntents = app.findCollectionByNameOrId('signup_intents');
  addIfMissing(signupIntents, textField('txt_si_uid', 'uid'));
  addIfMissing(signupIntents, textField('txt_si_email', 'email'));
  addIfMissing(signupIntents, textField('txt_si_first', 'firstName'));
  addIfMissing(signupIntents, textField('txt_si_last', 'lastName'));
  addIfMissing(signupIntents, numberField('num_si_seats', 'seatsRequested'));
  addIfMissing(signupIntents, textField('txt_si_source', 'source'));
  signupIntents.createRule = '@request.auth.id != "" && uid = @request.auth.id';
  app.save(signupIntents);

  // 10. documents
  const documents = app.findCollectionByNameOrId('documents');
  addIfMissing(documents, fileField('fil_doc_file', 'file'));
  addIfMissing(documents, textField('txt_doc_path', 'path'));
  addIfMissing(documents, numberField('num_doc_createdat', 'createdAt'));
  app.save(documents);

  // 11. users rules (allow company admins to view/list/update company users)
  const users = app.findCollectionByNameOrId('users');
  users.listRule = 'id = @request.auth.id || (@request.auth.companyId != "" && companyId = @request.auth.companyId && @request.auth.role = "admin") || @request.auth.isPlatformAdmin = true';
  users.viewRule = 'id = @request.auth.id || (@request.auth.companyId != "" && companyId = @request.auth.companyId && @request.auth.role = "admin") || @request.auth.isPlatformAdmin = true';
  users.updateRule = 'id = @request.auth.id || (@request.auth.companyId != "" && companyId = @request.auth.companyId && @request.auth.role = "admin") || @request.auth.isPlatformAdmin = true';
  app.save(users);
}, (app) => {
  const removeByNames = (colName, names) => {
    const col = app.findCollectionByNameOrId(colName);
    for (const n of names) {
      const f = col.fields.getByName(n);
      if (f) col.fields.removeById(f.id);
    }
    app.save(col);
  };

  removeByNames('prospects', ['commune', 'lat', 'lng', 'locationStatus', 'simulationId', 'companyName', 'consent']);
  removeByNames('simulation', ['lat', 'lng', 'locationStatus', 'pacVariant', 'draft', 'consent', 'lastSavedAt', 'souhaiteAidesEtat', 'revenuFiscalReference', 'photos', 'photoPaths', 'videos', 'videoPaths']);
  removeByNames('prospection_passages', ['commercialId', 'commercialNom', 'lat', 'lng', 'adresse', 'statut', 'note', 'photo', 'photoFile', 'photoPath', 'ownerId', 'prospectId', 'createdAt', 'updatedAt']);
  removeByNames('memberships', ['lastLat', 'lastLng', 'locationAccuracy', 'lastPositionAt', 'lastSeenAt', 'isOnline', 'createdAt', 'updatedAt']);
  removeByNames('audit_logs', ['timestamp', 'createdAt', 'userId', 'userEmail', 'userRole', 'action', 'entity', 'entityId', 'result', 'metadata']);
  removeByNames('consent_records', ['prospectId', 'simulationId', 'clientName', 'clientEmail', 'clientPhone', 'cguAccepted', 'cguVersion', 'contactAccepted', 'contactVersion', 'consentText', 'source', 'userAgent', 'acceptedAt', 'createdBy', 'createdAt']);
  removeByNames('licenses', ['societeId', 'commercialId', 'email', 'statut', 'assignedAt', 'revokedAt', 'createdAt', 'updatedAt', 'planCode', 'maxSeats']);
  removeByNames('invitations', ['societeId', 'licenceId', 'email', 'role', 'token', 'statut', 'expiresAt', 'acceptedAt', 'acceptedBy', 'revokedAt', 'createdAt', 'updatedAt', 'createdBy']);
  removeByNames('signup_intents', ['uid', 'email', 'firstName', 'lastName', 'seatsRequested', 'source']);
  removeByNames('documents', ['file', 'path', 'createdAt']);

  const invitations = app.findCollectionByNameOrId('invitations');
  invitations.listRule = '@request.auth.id != "" && companyId = @request.auth.companyId';
  invitations.viewRule = '@request.auth.id != "" && companyId = @request.auth.companyId';
  invitations.updateRule = '@request.auth.id != "" && companyId = @request.auth.companyId';
  app.save(invitations);

  const signupIntents = app.findCollectionByNameOrId('signup_intents');
  signupIntents.createRule = '@request.auth.id != "" && companyId = @request.auth.companyId';
  app.save(signupIntents);

  const users = app.findCollectionByNameOrId('users');
  users.listRule = 'id = @request.auth.id';
  users.viewRule = 'id = @request.auth.id';
  users.updateRule = 'id = @request.auth.id';
  app.save(users);
});
