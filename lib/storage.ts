import { Registration } from './types';

const KEY = 'sharmas-registrations-v1';

export function loadRegistrations(): Registration[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveRegistration(item: Registration) {
  const items = loadRegistrations();
  localStorage.setItem(KEY, JSON.stringify([item, ...items]));
}

export function saveRegistrations(items: Registration[]) {
  localStorage.setItem(KEY, JSON.stringify(items));
}

export function seedDemoData() {
  if (typeof window === 'undefined' || localStorage.getItem(KEY)) return;
  const now = new Date();
  const demo: Registration[] = [
    {
      id: crypto.randomUUID(), reference: 'SH-2026-1042', createdAt: now.toISOString(), source: 'Website', customerType: 'company', status: 'In Prüfung', companyName: 'Muster Gastro GmbH', contactPerson: 'M. Beispiel', email: 'kontakt@muster-gastro.de', mobile: '+49 170 1234567', address: 'Musterstraße 10, 20095 Hamburg', vatNumber: 'DE123456789', identityFileName: 'ausweis.pdf', businessFileName: 'gewerbeanmeldung.pdf'
    },
    {
      id: crypto.randomUUID(), reference: 'SH-2026-1041', createdAt: new Date(now.getTime() - 86400000).toISOString(), source: 'Kasse / QR', customerType: 'private', status: 'Neu', gender: 'Herr', fullName: 'Max Mustermann', email: 'max@example.de', mobile: '+49 171 7654321', address: 'Beispielweg 3, 22041 Hamburg', identityFileName: 'personalausweis.jpg'
    }
  ];
  localStorage.setItem(KEY, JSON.stringify(demo));
}
