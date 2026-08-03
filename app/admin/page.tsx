'use client';

import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Copy, Download, Eye, FileText, LayoutDashboard, LogOut, Search, Settings, ShieldCheck, UsersRound } from 'lucide-react';
import Brand from '../../components/Brand';
import { supabase } from '../../lib/supabase';
import { Registration, RegistrationStatus } from '../../lib/types';

type View = 'uebersicht' | 'registrierungen' | 'dokumente' | 'einstellungen';
type TypeFilter = 'Alle' | 'Privatkunde' | 'Unternehmen';

type PortalSettings = { companyName: string; contactEmail: string; exportSeparator: ';' | ',' };
const SETTINGS_KEY = 'sharmas-portal-settings-v1';
const defaultSettings: PortalSettings = { companyName: 'Gastronomiebedarf Sharmas GbR', contactEmail: 'grosshandel@sharmas.de', exportSeparator: ';' };

function mapRow(row: any): Registration {
  return {
    id: row.id, reference: row.reference, createdAt: row.created_at, source: row.source || 'Website',
    customerType: row.customer_type, status: row.status || 'Neu', gender: row.gender || '', fullName: row.full_name || '',
    companyName: row.company_name || '', contactPerson: row.contact_person || '', email: row.email, mobile: row.mobile,
    address: row.address, streetAddress: row.street_address || '', postalCode: row.postal_code || '', city: row.city || '', vatNumber: row.vat_number || '', identityPath: row.identity_path || undefined,
    businessPath: row.business_path || undefined, identityFileName: row.identity_path?.split('/').pop(),
    businessFileName: row.business_path?.split('/').pop(), notes: row.notes || '', hanwareNumber: row.hanware_number || ''
  };
}

export default function AdminPage() {
  const [sessionReady, setSessionReady] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [email, setEmail] = useState('grosshandel@sharmas.de');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [items, setItems] = useState<Registration[]>([]);
  const [loading, setLoading] = useState(false);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<'Alle' | RegistrationStatus>('Alle');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('Alle');
  const [selected, setSelected] = useState<Registration | null>(null);
  const [view, setView] = useState<View>('uebersicht');
  const [settings, setSettings] = useState<PortalSettings>(defaultSettings);
  const [savedNotice, setSavedNotice] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setAuthenticated(Boolean(data.session)); setSessionReady(true); });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => setAuthenticated(Boolean(session)));
    try { const stored = localStorage.getItem(SETTINGS_KEY); if (stored) setSettings({ ...defaultSettings, ...JSON.parse(stored) }); } catch {}
    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => { if (authenticated) loadData(); }, [authenticated]);

  async function login(e: React.FormEvent) {
    e.preventDefault(); setLoginError('');
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) setLoginError('Anmeldung fehlgeschlagen. Bitte E-Mail und Passwort prüfen.');
  }

  async function loadData() {
    setLoading(true); setMessage('');
    const { data, error } = await supabase.from('registrations').select('*').order('created_at', { ascending: false });
    if (error) setMessage(`Daten konnten nicht geladen werden: ${error.message}`);
    else setItems((data || []).map(mapRow));
    setLoading(false);
  }

  const filtered = useMemo(() => items.filter(x => {
    const matchesStatus = status === 'Alle' || x.status === status;
    const matchesType = typeFilter === 'Alle' || (typeFilter === 'Unternehmen' ? x.customerType === 'company' : x.customerType === 'private');
    const haystack = `${x.reference} ${x.fullName || ''} ${x.companyName || ''} ${x.contactPerson || ''} ${x.email}`.toLowerCase();
    return matchesStatus && matchesType && haystack.includes(query.trim().toLowerCase());
  }), [items, query, status, typeFilter]);

  const count = (s: RegistrationStatus) => items.filter(x => x.status === s).length;
  const allDocuments = useMemo(() => items.flatMap(registration => {
    const result: { key: string; label: string; name: string; path: string; registration: Registration }[] = [];
    if (registration.identityPath) result.push({ key: `${registration.id}-id`, label: 'Identitätsnachweis', name: registration.identityFileName || 'Identitätsnachweis', path: registration.identityPath, registration });
    if (registration.businessPath) result.push({ key: `${registration.id}-business`, label: 'Gewerbeanmeldung', name: registration.businessFileName || 'Gewerbeanmeldung', path: registration.businessPath, registration });
    return result;
  }), [items]);

  const filteredDocuments = useMemo(() => allDocuments.filter(d => {
    const matchesType = typeFilter === 'Alle' || (typeFilter === 'Unternehmen' ? d.registration.customerType === 'company' : d.registration.customerType === 'private');
    const haystack = `${d.label} ${d.name} ${d.registration.reference} ${d.registration.fullName || ''} ${d.registration.companyName || ''} ${d.registration.email}`.toLowerCase();
    return matchesType && haystack.includes(query.trim().toLowerCase());
  }), [allDocuments, query, typeFilter]);

  async function update(next: Registration) {
    setMessage('');
    const { error } = await supabase.from('registrations').update({ status: next.status, notes: next.notes || null, hanware_number: next.hanwareNumber || null }).eq('id', next.id);
    if (error) return setMessage(`Änderungen konnten nicht gespeichert werden: ${error.message}`);
    setItems(current => current.map(x => x.id === next.id ? next : x));
    setSelected(next); setMessage('Änderungen gespeichert.');
  }

  async function documentUrl(path: string, download = false) {
    const { data, error } = await supabase.storage.from('customer-documents').createSignedUrl(path, 60, download ? { download: path.split('/').pop() } : undefined);
    if (error || !data?.signedUrl) { setMessage(`Dokument konnte nicht geöffnet werden: ${error?.message || 'Unbekannter Fehler'}`); return; }
    window.open(data.signedUrl, '_blank', 'noopener,noreferrer');
  }

  function saveSettings() { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); setSavedNotice(true); setTimeout(() => setSavedNotice(false), 1800); }
  function exportCsv() {
    // Hanware-compatible address master export. The visible button name remains "CSV exportieren".
    const headers = ['Anrede','Name 1','Name 2','Strasse','PLZ','Ort','Land','Telefon 1','Mobil','EMail','EU UStID','Notiz','Referenz'];
    const rows = filtered.map(x => {
      const isCompany = x.customerType === 'company';
      return [
        isCompany ? 'Firma' : (x.gender || 'Privat'),
        isCompany ? (x.companyName || '') : (x.fullName || ''),
        isCompany ? (x.contactPerson || '') : '',
        x.streetAddress || x.address || '',
        x.postalCode || '',
        x.city || '',
        'Deutschland',
        '',
        x.mobile || '',
        x.email || '',
        x.vatNumber || '',
        [x.notes, `Portal-Referenz: ${x.reference}`, x.hanwareNumber ? `Hanware-Kundennummer: ${x.hanwareNumber}` : ''].filter(Boolean).join(' | '),
        x.reference
      ];
    });
    const csv = [headers,...rows].map(r => r.map(v => `"${String(v).replaceAll('"','""')}"`).join(settings.exportSeparator)).join('\n');
    const url = URL.createObjectURL(new Blob(['\ufeff'+csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `Sharmas_Kundenregistrierungen_${new Date().toISOString().slice(0,10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function copyText(value: string) {
    if (!value) return;
    await navigator.clipboard.writeText(value);
    setMessage('In die Zwischenablage kopiert.');
    setTimeout(() => setMessage(''), 1400);
  }

  if (!sessionReady) return <main className="adminLogin"><p>Portal wird geladen …</p></main>;
  if (!authenticated) return <main className="adminLogin"><form className="settingsCard" onSubmit={login}><Brand/><h1>Admin-Anmeldung</h1><p>Melden Sie sich mit Ihrem Supabase-Admin-Konto an.</p><label>E-Mail<input type="email" value={email} onChange={e=>setEmail(e.target.value)} required/></label><label>Passwort<input type="password" value={password} onChange={e=>setPassword(e.target.value)} required/></label>{loginError && <div className="documentNotice">{loginError}</div>}<button className="primaryButton" type="submit">Anmelden</button></form></main>;

  return <main className="adminShell">
    <aside className="sidebar"><Brand/><nav>
      <button className={view==='uebersicht'?'active':''} onClick={()=>setView('uebersicht')}><LayoutDashboard size={18}/>Übersicht</button>
      <button className={view==='registrierungen'?'active':''} onClick={()=>setView('registrierungen')}><UsersRound size={18}/>Registrierungen</button>
      <button className={view==='dokumente'?'active':''} onClick={()=>setView('dokumente')}><FileText size={18}/>Dokumente</button>
      <button className={view==='einstellungen'?'active':''} onClick={()=>setView('einstellungen')}><Settings size={18}/>Einstellungen</button>
    </nav><button className="backLink" onClick={()=>supabase.auth.signOut()}><LogOut size={15}/> Abmelden</button></aside>

    <section className="adminContent"><header><div><span className="eyebrow">SHARMAS BUSINESS-PLATTFORM</span><h1>{viewTitle(view)}</h1></div>{view!=='einstellungen'&&<button className="primaryButton" onClick={exportCsv}><Download size={18}/> CSV exportieren</button>}</header>
      {message&&<div className="documentNotice">{message}</div>}{loading&&<div className="documentNotice">Live-Daten werden geladen …</div>}
      {view==='uebersicht'&&<><div className="stats"><Stat label="Gesamt" value={items.length}/><Stat label="Neu" value={count('Neu')}/><Stat label="In Prüfung" value={count('In Prüfung')}/><Stat label="Freigegeben" value={count('Freigegeben')}/></div><h3 className="sectionTitle">Neueste Registrierungen</h3><RegistrationTable items={items.slice(0,8)} onSelect={setSelected}/></>}
      {view==='registrierungen'&&<><Toolbar query={query} setQuery={setQuery} status={status} setStatus={setStatus} typeFilter={typeFilter} setTypeFilter={setTypeFilter} showStatus/><div className="resultCount">{filtered.length} Registrierung{filtered.length===1?'':'en'}</div><RegistrationTable items={filtered} onSelect={setSelected}/></>}
      {view==='dokumente'&&<><Toolbar query={query} setQuery={setQuery} status={status} setStatus={setStatus} typeFilter={typeFilter} setTypeFilter={setTypeFilter}/><div className="resultCount">{filteredDocuments.length} Dokument{filteredDocuments.length===1?'':'e'}</div><div className="documentGrid finalDocumentGrid">{filteredDocuments.map(d=><article key={d.key} className="documentCard finalDocumentCard"><div className="documentIcon"><FileText size={24}/></div><div className="documentMeta"><strong>{d.label}</strong><h3>{d.registration.companyName||d.registration.fullName}</h3><small>{d.registration.reference} · {new Date(d.registration.createdAt).toLocaleDateString('de-DE')}</small><em>{d.name}</em></div><div className="documentButtons"><button onClick={()=>documentUrl(d.path)}><Eye size={17}/>Öffnen</button><button onClick={()=>documentUrl(d.path,true)}><Download size={17}/>Herunterladen</button></div></article>)}{filteredDocuments.length===0&&<div className="empty"><FileText/>Keine Dokumente gefunden.</div>}</div></>}
      {view==='einstellungen'&&<div className="settingsCard finalSettings"><h3>Portal-Einstellungen</h3><div className="settingsGrid"><label>Firmenname<input value={settings.companyName} onChange={e=>setSettings({...settings,companyName:e.target.value})}/></label><label>Kontakt-E-Mail<input value={settings.contactEmail} onChange={e=>setSettings({...settings,contactEmail:e.target.value})}/></label><label>CSV-Trennzeichen<select value={settings.exportSeparator} onChange={e=>setSettings({...settings,exportSeparator:e.target.value as ';'|','})}><option value=";">Semikolon (;)</option><option value=",">Komma (,)</option></select></label><Detail label="Datenspeicherung" value="Supabase Live-System"/></div><button className="primaryButton" onClick={saveSettings}>Einstellungen speichern</button>{savedNotice&&<span> Gespeichert</span>}</div>}
    </section>

    {selected&&<div className="drawerBackdrop" onClick={()=>setSelected(null)}><aside className="drawer" onClick={e=>e.stopPropagation()}><button className="close" onClick={()=>setSelected(null)}>×</button><span className="eyebrow">{selected.reference}</span><h2>{selected.companyName||selected.fullName}</h2><Detail label="Registriert am" value={new Date(selected.createdAt).toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' })}/><Detail label="Kundentyp" value={selected.customerType==='company'?'Unternehmen':'Privatkunde'}/>{selected.contactPerson&&<Detail label="Ansprechpartner/in" value={selected.contactPerson} onCopy={()=>copyText(selected.contactPerson || '')}/>}<Detail label="E-Mail" value={selected.email} onCopy={()=>copyText(selected.email)}/><Detail label="Mobil" value={selected.mobile} onCopy={()=>copyText(selected.mobile)}/><Detail label="Straße / Hausnummer" value={selected.streetAddress || selected.address} onCopy={()=>copyText(selected.streetAddress || selected.address)}/><Detail label="PLZ" value={selected.postalCode || ''} onCopy={()=>copyText(selected.postalCode || '')}/><Detail label="Ort" value={selected.city || ''} onCopy={()=>copyText(selected.city || '')}/>{selected.vatNumber&&<Detail label="USt-IdNr." value={selected.vatNumber} onCopy={()=>copyText(selected.vatNumber || '')}/>}<div className="detail"><span>Dokumente</span><div className="documentActions">{selected.identityPath&&<div className="drawerDocument"><span><FileText size={16}/> Identitätsnachweis</span><button onClick={()=>documentUrl(selected.identityPath!)}><Eye size={16}/> Öffnen</button><button onClick={()=>documentUrl(selected.identityPath!,true)}><Download size={16}/> Herunterladen</button></div>}{selected.businessPath&&<div className="drawerDocument"><span><FileText size={16}/> Gewerbeanmeldung</span><button onClick={()=>documentUrl(selected.businessPath!)}><Eye size={16}/> Öffnen</button><button onClick={()=>documentUrl(selected.businessPath!,true)}><Download size={16}/> Herunterladen</button></div>}</div></div><label>Status<select value={selected.status} onChange={e=>setSelected({...selected,status:e.target.value as RegistrationStatus})}><option>Neu</option><option>In Prüfung</option><option>Freigegeben</option><option>Kunde angelegt</option><option>Abgelehnt</option><option>Abgeschlossen</option></select></label><label>Hanware-Kundennummer<input placeholder="z. B. 25022" value={selected.hanwareNumber||''} onChange={e=>setSelected({...selected,hanwareNumber:e.target.value})}/></label><label>Interne Notizen<textarea placeholder="Notizen für das Team" value={selected.notes||''} onChange={e=>setSelected({...selected,notes:e.target.value})}/></label><button className="primaryButton drawerSave" onClick={()=>update(selected)}>Änderungen speichern</button></aside></div>}
  </main>;
}

function viewTitle(v:View){return v==='uebersicht'?'Übersicht':v==='registrierungen'?'Kundenregistrierungen':v==='dokumente'?'Dokumente':'Einstellungen'}
function Toolbar({query,setQuery,status,setStatus,typeFilter,setTypeFilter,showStatus=false}:any){return <div className="toolbar finalToolbar"><label className="search"><Search size={18}/><input placeholder="Name, Firma, Referenz oder E-Mail" value={query} onChange={e=>setQuery(e.target.value)}/></label><select value={typeFilter} onChange={e=>setTypeFilter(e.target.value)}><option>Alle</option><option>Privatkunde</option><option>Unternehmen</option></select>{showStatus&&<select value={status} onChange={e=>setStatus(e.target.value)}><option>Alle</option><option>Neu</option><option>In Prüfung</option><option>Freigegeben</option><option>Kunde angelegt</option><option>Abgelehnt</option><option>Abgeschlossen</option></select>}</div>}
function RegistrationTable({items,onSelect}:{items:Registration[];onSelect:(x:Registration)=>void}){return <div className="tableWrap"><table><thead><tr><th>Referenz</th><th>Kunde</th><th>Typ</th><th>Eingang</th><th>Status</th></tr></thead><tbody>{items.map(x=><tr key={x.id} onClick={()=>onSelect(x)}><td><strong>{x.reference}</strong></td><td>{x.companyName||x.fullName}<small>{x.email}</small></td><td>{x.customerType==='company'?'Unternehmen':'Privatkunde'}</td><td>{new Date(x.createdAt).toLocaleDateString('de-DE')}</td><td>{x.status}</td></tr>)}{items.length===0&&<tr><td colSpan={5}><div className="empty"><Search/>Keine Registrierungen gefunden.</div></td></tr>}</tbody></table></div>}
function Stat({label,value}:{label:string;value:number}){return <div className="stat"><div><span>{label}</span><strong>{value}</strong></div></div>}
function Detail({label,value,onCopy}:{label:string;value:string;onCopy?:()=>void}){return <div className="detail"><span>{label}</span><div className="detailValue"><strong>{value||'—'}</strong>{onCopy&&value&&<button type="button" className="copyDetail" onClick={onCopy} title="Kopieren"><Copy size={14}/></button>}</div></div>}
