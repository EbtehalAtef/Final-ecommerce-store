export interface IAuditEntry {
  _id: string;
  adminName: string;
  action: string;
  entity: string;
  entityId?: string;
  entityName?: string;
  from?: string;
  to?: string;
  note?: string;
  createdAt: string;
}
