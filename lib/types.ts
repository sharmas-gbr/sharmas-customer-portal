export type CustomerType = 'private' | 'company';
export type RegistrationStatus = 'Neu' | 'In Prüfung' | 'Freigegeben' | 'Kunde angelegt' | 'Abgelehnt' | 'Abgeschlossen';

export type Registration = {
  id: string;
  reference: string;
  createdAt: string;
  source: string;
  customerType: CustomerType;
  status: RegistrationStatus;
  gender?: string;
  fullName?: string;
  companyName?: string;
  contactPerson?: string;
  email: string;
  mobile: string;
  address: string;
  streetAddress?: string;
  postalCode?: string;
  city?: string;
  vatNumber?: string;
  identityPath?: string;
  businessPath?: string;
  identityFileName?: string;
  businessFileName?: string;
  notes?: string;
  hanwareNumber?: string;
};
