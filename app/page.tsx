'use client';

import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Building2, Check, CheckCircle2, Copy, FileCheck2, LockKeyhole, ShieldCheck, Sparkles, Upload, UserRound } from 'lucide-react';
import Brand from '../components/Brand';
import { supabase } from '../lib/supabase';
import { CustomerType } from '../lib/types';

type FormState = {
  customerType?: CustomerType;
  gender: string;
  fullName: string;
  companyName: string;
  contactPerson: string;
  email: string;
  mobile: string;
  streetAddress: string;
  postalCode: string;
  city: string;
  vatNumber: string;
  identityFile?: File;
  businessFile?: File;
};

const initial: FormState = { gender: '', fullName: '', companyName: '', contactPerson: '', email: '', mobile: '', streetAddress: '', postalCode: '', city: '', vatNumber: '' };

export default function Home() {
  const [step, setStep] = useState(1);
  const [form, setForm] = useState<FormState>(initial);
  const [reference, setReference] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [copied, setCopied] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [isMobile, setIsMobile] = useState(false);
  const [mobileDetailStep, setMobileDetailStep] = useState(0);

  useEffect(() => {
    const media = window.matchMedia('(max-width: 680px)');
    const update = () => setIsMobile(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);

  const title = useMemo(() => {
    if (step === 1) return 'Bitte wählen Sie Ihren Kundentyp';
    if (step === 2) return form.customerType === 'company' ? 'Unternehmensdaten' : 'Persönliche Angaben';
    if (step === 3) return 'Dokumente hochladen';
    if (step === 4) return 'Angaben prüfen';
    return 'Registrierung erfolgreich';
  }, [step, form.customerType]);

  const mobileDetailQuestions = useMemo(() => {
    if (form.customerType === 'company') {
      return ['companyName', 'contactPerson', 'vatNumber', 'email', 'mobile', 'address'] as const;
    }
    return ['gender', 'fullName', 'email', 'mobile', 'address'] as const;
  }, [form.customerType]);

  const mobileDetailLabel = useMemo(() => {
    const key = mobileDetailQuestions[mobileDetailStep];
    const labels: Record<string, string> = {
      gender: 'Anrede',
      fullName: 'Vollständiger Name',
      companyName: 'Firmenname',
      contactPerson: 'Ansprechpartner/in',
      vatNumber: 'USt-IdNr. (optional)',
      email: 'E-Mail-Adresse',
      mobile: 'Mobilnummer',
      address: form.customerType === 'company' ? 'Geschäftsanschrift' : 'Anschrift'
    };
    return labels[key] || 'Angaben';
  }, [mobileDetailQuestions, mobileDetailStep, form.customerType]);

  const canContinueMobileDetail = () => {
    const key = mobileDetailQuestions[mobileDetailStep];
    if (key === 'vatNumber' || key === 'gender') return true;
    if (key === 'address') return Boolean(form.streetAddress && form.postalCode && form.city);
    if (key === 'gender') return Boolean(form.gender);
    if (key === 'fullName') return Boolean(form.fullName);
    if (key === 'companyName') return Boolean(form.companyName);
    if (key === 'contactPerson') return Boolean(form.contactPerson);
    if (key === 'email') return Boolean(form.email);
    if (key === 'mobile') return Boolean(form.mobile);
    return false;
  };

  const goBack = () => {
    if (isMobile && step === 2 && mobileDetailStep > 0) {
      setMobileDetailStep(mobileDetailStep - 1);
      return;
    }
    if (isMobile && step === 3) {
      setStep(2);
      setMobileDetailStep(Math.max(0, mobileDetailQuestions.length - 1));
      return;
    }
    setStep(step - 1);
  };

  const goNext = () => {
    if (isMobile && step === 2) {
      if (mobileDetailStep < mobileDetailQuestions.length - 1) {
        setMobileDetailStep(mobileDetailStep + 1);
      } else {
        setStep(3);
      }
      return;
    }
    if (step === 4) submit();
    else setStep(step + 1);
  };

  const mobileOverallProgress = useMemo(() => {
    const detailCount = mobileDetailQuestions.length;
    const total = 1 + detailCount + 2; // Kundentyp + Detailfragen + Dokumente + Prüfen
    let current = 1;
    if (step === 2) current = 2 + mobileDetailStep;
    else if (step === 3) current = 1 + detailCount + 1;
    else if (step === 4) current = total;
    else if (step >= 5) current = total;
    return { current, total, percent: Math.min(100, (current / total) * 100) };
  }, [step, mobileDetailStep, mobileDetailQuestions.length]);

  const canContinue = () => {
    if (step === 1) return Boolean(form.customerType);
    if (step === 2) {
      const common = form.email && form.mobile && form.streetAddress && form.postalCode && form.city;
      return form.customerType === 'company' ? Boolean(common && form.companyName && form.contactPerson) : Boolean(common && form.fullName);
    }
    if (step === 3) return Boolean(form.identityFile && (form.customerType === 'private' || form.businessFile));
    if (step === 4) return confirmed;
    return true;
  };

  function safeName(name: string) {
    return name.normalize('NFKD').replace(/[^a-zA-Z0-9._-]/g, '-');
  }

  async function uploadDocument(file: File | undefined, reference: string, kind: 'identity' | 'business') {
    if (!file) return null;
    const path = `${reference}/${kind}-${Date.now()}-${safeName(file.name)}`;
    const { error } = await supabase.storage.from('customer-documents').upload(path, file, {
      contentType: file.type || 'application/octet-stream',
      upsert: false
    });
    if (error) throw new Error(`Dokument konnte nicht hochgeladen werden: ${error.message}`);
    return path;
  }

  async function submit() {
    setSubmitting(true);
    setSubmitError('');
    const ref = `SH-${new Date().getFullYear()}-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
    try {
      const identityPath = await uploadDocument(form.identityFile, ref, 'identity');
      const businessPath = await uploadDocument(form.businessFile, ref, 'business');
      const { error } = await supabase.from('registrations').insert({
        reference: ref,
        source: 'Website',
        customer_type: form.customerType,
        status: 'Neu',
        gender: form.gender || null,
        full_name: form.fullName || null,
        company_name: form.companyName || null,
        contact_person: form.contactPerson || null,
        email: form.email,
        mobile: form.mobile,
        address: `${form.streetAddress}, ${form.postalCode} ${form.city}`,
        street_address: form.streetAddress,
        postal_code: form.postalCode,
        city: form.city,
        vat_number: form.vatNumber || null,
        identity_path: identityPath,
        business_path: businessPath
      });
      if (error) throw new Error(`Registrierung konnte nicht gespeichert werden: ${error.message}`);
      setReference(ref);
      setStep(5);
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : 'Die Registrierung konnte nicht abgeschlossen werden.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="shell singleColumnShell">
      <header className="portalHeader">
        <div className="portalHeaderInner">
          <Brand compact />
          <div className="portalTitle">
            <strong>Digitale Kundenaufnahme</strong>
            <span>Schnell, sicher und unkompliziert registrieren</span>
          </div>
          <div className="headerTrust"><ShieldCheck size={17} /> Sicher & vertraulich</div>
        </div>
      </header>

      <section className="formPanel singleFormPanel">
        {isMobile && step < 5 && <div className="mobileProgressWrap">
          <div className="mobileProgressMeta">
            <span>{step === 1 ? 'Kundentyp' : step === 2 ? `Frage ${mobileDetailStep + 1} von ${mobileDetailQuestions.length}` : step === 3 ? 'Dokumente' : 'Prüfen'}</span>
            <strong>{Math.round(mobileOverallProgress.percent)}%</strong>
          </div>
          <div className="progress mobileProgress"><div className="progressFill" style={{ width: `${mobileOverallProgress.percent}%` }} /></div>
        </div>}
        {!isMobile && step > 1 && step < 5 && <>
          <div className="wizardSteps">
            {['Kundentyp', 'Angaben', 'Dokumente', 'Prüfen'].map((label, index) => {
              const position = index + 1;
              return <div key={label} className={`wizardStep ${step >= position ? 'active' : ''} ${step > position ? 'done' : ''}`}>
                <span>{step > position ? <Check size={14} /> : position}</span><small>{label}</small>
              </div>;
            })}
          </div>
          <div className="progress"><div className="progressFill" style={{ width: `${(step / 4) * 100}%` }} /></div>
        </>}
        {step !== 1 && <>
          <div className="stepLabel">{isMobile && step === 2 ? `Ihre Angaben · ${mobileDetailStep + 1}/${mobileDetailQuestions.length}` : step < 5 ? `Schritt ${step} von 4` : 'Abgeschlossen'}</div>
          <h2>{isMobile && step === 2 ? mobileDetailLabel : title}</h2>
        </>}

        {step === 1 && <div className="customerTypeLanding">
          <div className="landingEyebrow">Digitale Kundenregistrierung</div>
          <h1>Kundentyp auswählen</h1>
          <p className="landingIntro">Bitte wählen Sie die passende Registrierungsart.</p>

          <div className="landingChoiceGrid">
            <button className="landingChoiceCard" onClick={() => { setForm({ ...form, customerType: 'private' }); setMobileDetailStep(0); setStep(2); }}>
              <span className="landingIcon"><UserRound size={30} /></span>
              <span className="landingCardText"><strong>Privatkunde</strong><small>Für private Einkäufe</small></span>
              <span className="landingCardAction">Registrierung starten <ArrowRight size={18} /></span>
            </button>
            <button className="landingChoiceCard" onClick={() => { setForm({ ...form, customerType: 'company' }); setMobileDetailStep(0); setStep(2); }}>
              <span className="landingIcon"><Building2 size={30} /></span>
              <span className="landingCardText"><strong>Unternehmen</strong><small>Für Gewerbe, Gastronomie und Wiederverkäufer</small></span>
              <span className="landingCardAction">Registrierung starten <ArrowRight size={18} /></span>
            </button>
          </div>

          <div className="landingTrustRow">
            <span><CheckCircle2 size={17}/> In wenigen Minuten erledigt</span>
            <span><ShieldCheck size={17}/> Sicher und vertraulich</span>
            <span><Upload size={17}/> Dokumente direkt hochladen</span>
          </div>
        </div>}

        {step === 2 && (isMobile ? <div className="mobileQuestionCard">
          {mobileDetailQuestions[mobileDetailStep] === 'gender' && <label>Anrede<select autoFocus value={form.gender} onChange={e => setForm({ ...form, gender: e.target.value })}><option value="">Bitte wählen</option><option>Frau</option><option>Herr</option><option>Divers</option></select></label>}
          {mobileDetailQuestions[mobileDetailStep] === 'fullName' && <label>Vollständiger Name<input autoFocus value={form.fullName} onChange={e => setForm({ ...form, fullName: e.target.value })} placeholder="Vor- und Nachname" /></label>}
          {mobileDetailQuestions[mobileDetailStep] === 'companyName' && <label>Firmenname<input autoFocus value={form.companyName} onChange={e => setForm({ ...form, companyName: e.target.value })} placeholder="Unternehmensname" /></label>}
          {mobileDetailQuestions[mobileDetailStep] === 'contactPerson' && <label>Ansprechpartner/in<input autoFocus value={form.contactPerson} onChange={e => setForm({ ...form, contactPerson: e.target.value })} placeholder="Vor- und Nachname" /></label>}
          {mobileDetailQuestions[mobileDetailStep] === 'vatNumber' && <label>USt-IdNr. <small>(optional)</small><input autoFocus value={form.vatNumber} onChange={e => setForm({ ...form, vatNumber: e.target.value })} placeholder="DE123456789" /></label>}
          {mobileDetailQuestions[mobileDetailStep] === 'email' && <label>E-Mail-Adresse<input autoFocus type="email" inputMode="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} placeholder="name@firma.de" /></label>}
          {mobileDetailQuestions[mobileDetailStep] === 'mobile' && <label>Mobilnummer<input autoFocus type="tel" inputMode="tel" value={form.mobile} onChange={e => setForm({ ...form, mobile: e.target.value })} placeholder="+49 ..." /></label>}
          {mobileDetailQuestions[mobileDetailStep] === 'address' && <label>{form.customerType === 'company' ? 'Geschäftsanschrift' : 'Anschrift'}<span className="mobileAddressFields"><input autoFocus value={form.streetAddress} onChange={e => setForm({ ...form, streetAddress: e.target.value })} placeholder="Straße und Hausnummer" /><span className="mobileAddressRow"><input inputMode="numeric" value={form.postalCode} onChange={e => setForm({ ...form, postalCode: e.target.value })} placeholder="PLZ" /><input value={form.city} onChange={e => setForm({ ...form, city: e.target.value })} placeholder="Ort" /></span></span></label>}
          <p className="mobileQuestionHint">Nur diese Angabe ist jetzt erforderlich. Danach geht es direkt zur nächsten.</p>
        </div> : <div className="fields">
          {form.customerType === 'private' ? <>
            <label>Anrede<select value={form.gender} onChange={e => setForm({ ...form, gender: e.target.value })}><option value="">Bitte wählen</option><option>Frau</option><option>Herr</option><option>Divers</option></select></label>
            <label>Vollständiger Name<input value={form.fullName} onChange={e => setForm({ ...form, fullName: e.target.value })} placeholder="Vor- und Nachname" /></label>
          </> : <>
            <label>Firmenname<input value={form.companyName} onChange={e => setForm({ ...form, companyName: e.target.value })} placeholder="Unternehmensname" /></label>
            <label>Ansprechpartner/in<input value={form.contactPerson} onChange={e => setForm({ ...form, contactPerson: e.target.value })} placeholder="Vor- und Nachname" /></label>
            <label>USt-IdNr. <small>(optional)</small><input value={form.vatNumber} onChange={e => setForm({ ...form, vatNumber: e.target.value })} placeholder="DE123456789" /></label>
          </>}
          <label>E-Mail-Adresse<input type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} placeholder="name@firma.de" /></label>
          <label>Mobilnummer<input value={form.mobile} onChange={e => setForm({ ...form, mobile: e.target.value })} placeholder="+49 ..." /></label>
          <label className="full">{form.customerType === 'company' ? 'Geschäftsanschrift' : 'Anschrift'}<span className="addressGrid"><input value={form.streetAddress} onChange={e => setForm({ ...form, streetAddress: e.target.value })} placeholder="Straße und Hausnummer" /><input value={form.postalCode} onChange={e => setForm({ ...form, postalCode: e.target.value })} placeholder="PLZ" /><input value={form.city} onChange={e => setForm({ ...form, city: e.target.value })} placeholder="Ort" /></span></label>
        </div>)}

        {step === 3 && <div className="uploads">
          <UploadBox label="Personalausweis / Identitätsnachweis" file={form.identityFile} onChange={file => setForm({ ...form, identityFile: file })} />
          {form.customerType === 'company' && <UploadBox label="Gewerbeanmeldung" file={form.businessFile} onChange={file => setForm({ ...form, businessFile: file })} />}
          <p className="hint">Erlaubte Formate: PDF, JPG oder PNG. Bitte achten Sie darauf, dass alle Angaben gut lesbar sind.</p>
          <div className="privacyNote"><LockKeyhole size={17}/><span>Ihre Unterlagen werden vertraulich behandelt und ausschließlich zur Kundenanlage verwendet.</span></div>
        </div>}

        {step === 4 && <div className="review">
          <Review label="Kundentyp" value={form.customerType === 'company' ? 'Unternehmen' : 'Privatkunde'} />
          <Review label={form.customerType === 'company' ? 'Unternehmen' : 'Name'} value={form.customerType === 'company' ? form.companyName : form.fullName} />
          {form.customerType === 'company' && <Review label="Ansprechpartner" value={form.contactPerson} />}
          <Review label="E-Mail" value={form.email} /><Review label="Mobil" value={form.mobile} /><Review label="Straße / Hausnummer" value={form.streetAddress} /><Review label="PLZ" value={form.postalCode} /><Review label="Ort" value={form.city} />
          <Review label="Dokumente" value={[form.identityFile?.name, form.businessFile?.name].filter(Boolean).join(', ')} />
          <label className="confirmationCheck"><input type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)} /><span><strong>Ich bestätige, dass meine Angaben korrekt sind.</strong><small>Bitte prüfen Sie Ihre Daten vor dem verbindlichen Absenden.</small></span></label>
        </div>}

        {step === 5 && <div className="success">
          <div className="successIcon"><Check /></div>
          <span className="successKicker">Vielen Dank</span>
          <h3>Kundentyp auswählen</h3>
          <p>Ihre Registrierung ist erfolgreich bei uns eingegangen. Unser Team prüft jetzt Ihre Angaben und Dokumente.</p>
          <div className="reference"><span>Ihre Referenznummer</span><div className="referenceLine"><strong>{reference}</strong><button type="button" className="copyButton" onClick={async () => { await navigator.clipboard.writeText(reference); setCopied(true); setTimeout(() => setCopied(false), 1800); }}><Copy size={16}/>{copied ? 'Kopiert' : 'Kopieren'}</button></div><small>Bitte halten Sie diese Nummer bei Rückfragen bereit.</small></div>
          <div className="nextSteps">
            <h4>So geht es weiter</h4>
            <div className="stepItem active"><span><CheckCircle2 /></span><div><strong>Registrierung eingegangen</strong><small>Ihre Daten wurden erfolgreich übermittelt.</small></div></div>
            <div className="stepItem"><span><FileCheck2 /></span><div><strong>Unterlagen werden geprüft</strong><small>Unser Team prüft Ihre Angaben und Dokumente.</small></div></div>
            <div className="stepItem"><span><Sparkles /></span><div><strong>Kundenkonto wird angelegt</strong><small>Nach erfolgreicher Prüfung legen wir Ihr Kundenkonto in unserem System an.</small></div></div>
          </div>
          <div className="successTrust"><ShieldCheck size={19}/><div><strong>Ihre Daten sind geschützt</strong><span>Ihre Unterlagen werden ausschließlich zur Kundenanlage verwendet und vertraulich behandelt.</span></div></div>
          <div className="supportBox"><strong>Fragen zur Registrierung?</strong><a href="mailto:grosshandel@sharmas.de">grosshandel@sharmas.de</a></div>
          <a className="primaryButton successButton" href="https://sharmas.de">Zurück zur Website <ArrowRight size={18}/></a>
        </div>}

        {submitError && <div className="documentNotice" style={{color:'#8b1e2d'}}>{submitError}</div>}
        {step > 1 && step < 5 && <div className="actions">
          <button className="ghostButton" onClick={goBack}><ArrowLeft size={18} /> Zurück</button>
          <button className="primaryButton" disabled={(isMobile && step === 2 ? !canContinueMobileDetail() : !canContinue()) || submitting} onClick={goNext}>{submitting ? 'Wird gespeichert …' : step === 4 ? 'Verbindlich absenden' : 'Weiter'} <ArrowRight size={18} /></button>
        </div>}
        <div className="footerLinks"><span>© Gastronomiebedarf Sharmas GbR</span><span>•</span><a href="https://sharmas.de/pages/datenschutz">Datenschutz</a><span>•</span><a href="https://sharmas.de/pages/impressum">Impressum</a></div>
      </section>
    </main>
  );
}

function UploadBox({ label, file, onChange }: { label: string; file?: File; onChange: (file?: File) => void }) {
  return <label className="uploadBox"><input type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={e => onChange(e.target.files?.[0])} /><Upload /><strong>{file ? file.name : label}</strong><span>{file ? 'Datei ausgewählt – klicken zum Ersetzen' : 'Klicken oder Datei hierher ziehen'}</span></label>;
}
function Review({ label, value }: { label: string; value?: string }) { return <div className="reviewRow"><span>{label}</span><strong>{value || '—'}</strong></div>; }
