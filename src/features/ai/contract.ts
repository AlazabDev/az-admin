export type AISection="agents"|"models";
export function isAISection(section:string):section is AISection{return section==="agents"||section==="models";}
export type AIState="available"|"configured"|"partial"|"not_configured"|"access_required"|"rate_limited"|"redirected"|"unavailable"|"invalid_response";
export type AISource={id:string;label:string;state:AIState;httpStatus:number|null;checkedAt:string;count:number;hasMore:boolean};
export type AIAgent={source:string;id:string;name:string;provider:string;providerAgentId:string|null;deployment:string|null;active:boolean|null;version:string|null;voiceId:string|null};
export type AIModel={source:string;id:string;name:string;provider:string;evidence:"configured"|"installed";sizeBytes:number|null;role:string|null};
export const aiLinks=["application_id","system_id","environment_id","project_id"] as const;
export type AILinkField=typeof aiLinks[number];
export type AILinkFields=Record<AILinkField,string|null>&{model_source:string|null;model_id:string|null};
export type AILink=AILinkFields&{source:string;agent_id:string;updated_at:string};
export type AIInventory={agents:AIAgent[];models:AIModel[];sources:AISource[];agentReferences:{id:string;provider:string;roles:string[];registered:boolean}[];settings:{id:number;provider:string|null;environment:string|null;enabled:boolean|null;connectionStatus:string|null;lastCheck:string|null;updatedAt:string|null}[];links:AILink[];relations:Record<AILinkField,{id:string;name:string}[]>;linksAvailable:boolean;hasMoreRelations:boolean;canManage:boolean};
