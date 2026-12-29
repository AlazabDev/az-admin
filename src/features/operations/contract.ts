export const operationsSections=["organizations","domains","storage","settings"] as const;
export type OperationsSection=typeof operationsSections[number];
export const isOperationsSection=(s:string):s is OperationsSection=>operationsSections.some(x=>x===s);
export type Count={source:string;count:number|null};
export type OverviewData={checkedAt:string;metrics:Record<"applications"|"users"|"servers"|"databases"|"agents"|"integrations",Count>;incidents:Count};
export type InventoryRow=Record<string,string|boolean|null>;
export type OperationsData={checkedAt:string;source:string;available:boolean;hasMore:boolean;rows:InventoryRow[];objects?:Count;owner?:boolean};
