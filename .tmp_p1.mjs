import fs from "fs";
let s = fs.readFileSync("src/screens/admin/PropositionsManager.tsx","utf8");
s = s.replace(
  "import { useEffect, useRef, useState } from 'react';",
  "import { useEffect, useMemo, useRef, useState } from 'react';"
);
const old = `  const cid = user?.companyId ?? user?.societeId;
  useEffect(() => {`;
const neu = `  const cid = user?.companyId ?? user?.societeId;

  const allClients = useMemo(() => {
    return prospects.map((p) => {
      const name = \`\${p.prenom ?? ''} \${p.nom ?? ''}\`.trim() || (p as any).raisonSociale || p.email || 'Client';
      const linkedProposals = items.filter((pr) => pr.prospectId === p.id);
      const linkedSim = simulations.find((s) => s.prospectId === p.id || s.id === (p as any).simulationId);
      const latest = linkedProposals[0];
      return { prospect: p, name, linkedProposals, linkedSim, latestStatus: latest?.status ?? 'aucune proposition' };
    });
  }, [prospects, simulations, items]);
  useEffect(() => {`;
if(!s.includes(old)){ console.log('NOT FOUND'); process.exit(1); }
s = s.replace(old, neu);
fs.writeFileSync("src/screens/admin/PropositionsManager.tsx", s, "utf8");
console.log("ok");
