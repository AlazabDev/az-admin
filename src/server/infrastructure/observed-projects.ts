import "server-only";
import type { ProjectObservation,HostObservation } from "@/features/infrastructure/contract";
// Verified through the seven connected Supabase management accounts on 2026-12-27.
// This is a dated inventory observation, NOT a live health signal.
const observedAt="2026-12-27";
const rows=[
 ["bxuhcbfdoaflsgbxiqei","alazab-db","eu-central-2","ACTIVE_HEALTHY"],
 ["zrrffsjbfkphridqyais","uberfix-db","us-east-1","ACTIVE_HEALTHY"],
 ["jijajanwnbdsxekngeve","azwa-clean-db","eu-central-1","ACTIVE_HEALTHY"],
 ["huohlaqhqsiamzcsglrg","azwhatsapp-db","eu-central-1","ACTIVE_HEALTHY"],
 ["fjojyzvulhvqeitnaenv","alazab-bot","eu-central-1","ACTIVE_HEALTHY"],
 ["nnzqptnnrawzhcfzoinn","az-cost-db","eu-central-1","INACTIVE"],
 ["xvtnollwvrzpdojgkcbi","az-projects-db","eu-central-1","INACTIVE"],
 ["jdnbtjplzbatowzbxqis","az-cctv","eu-central-1","INACTIVE"],
 ["refpgfvhfzralhzwnyyi","az-codex-db","eu-central-1","ACTIVE_HEALTHY"]
];
export const observedProjects:ProjectObservation[]=rows.map(([id,name,region,status])=>({id,name,region,status,observedAt,source:"connector_snapshot"}));

// Only hosts supported by actual dated terminal handovers; not a complete cloud inventory.
export const observedHosts:HostObservation[]=[
 {hostname:"az-oci1",observedAt:"2026-12-27",service:"ALAZAB web / Nginx",evidenceUrl:"https://alazab.com/az/sessions/history/2026-12-27T07-20-25-492Z-cf556ddb-e714-459e-ba1a-81861ecf264a.md"},
 {hostname:"az-oci-2",observedAt:"2026-12-26",service:"AZ-Secrets (installation and rollback record)",evidenceUrl:"https://alazab.com/az/sessions/history/2026-12-26T05-02-30-223Z-84d0b312-92de-4542-b7e2-c8c87b52e568.md"},
 {hostname:"alazab-server",observedAt:"2026-12-26",service:"n8n",evidenceUrl:"https://alazab.com/az/sessions/history/2026-12-26T16-12-46-912Z-e74c493a-04ff-4bbc-9776-bef4a01bca6a.md"},
];
