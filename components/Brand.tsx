import Image from 'next/image';

export default function Brand({ compact = false, dark = false }: { compact?: boolean; dark?: boolean }) {
  return (
    <div className={`brand ${dark ? 'brandDark' : ''}`} aria-label="Gastronomiebedarf Sharmas GbR">
      <div className="brandLogoWrap">
        <Image
          src="/sharmas-logo.jpg"
          alt="Sharmas Logo"
          width={82}
          height={82}
          priority
          className="brandLogo"
        />
      </div>
      {!compact && (
        <div className="brandText">
          <div className="brandName">SHARMAS</div>
          <div className="brandSub">GASTRONOMIEBEDARF</div>
        </div>
      )}
    </div>
  );
}
