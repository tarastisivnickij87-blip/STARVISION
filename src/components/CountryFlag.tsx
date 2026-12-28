interface CountryFlagProps {
  code: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZES = {
  sm: 'w-6 h-4',
  md: 'w-9 h-6',
  lg: 'w-12 h-8',
};

/**
 * Crisp inline SVG national flags so countries render identically across all OS/browser environments.
 */
export function CountryFlag({ code, size = 'md', className = '' }: CountryFlagProps) {
  const iso = (code || '').toUpperCase().trim();
  const dim = SIZES[size];

  const renderSvg = () => {
    switch (iso) {
      case 'TR':
        return (
          <svg viewBox="0 0 36 24" className="w-full h-full">
            <rect width="36" height="24" fill="#E30A17" />
            <circle cx="14.5" cy="12" r="6" fill="#FFFFFF" />
            <circle cx="16" cy="12" r="4.8" fill="#E30A17" />
            <polygon
              points="22.8,8.8 23.7,11.1 26.2,11.1 24.2,12.6 24.9,14.9 22.8,13.5 20.7,14.9 21.4,12.6 19.4,11.1 21.9,11.1"
              fill="#FFFFFF"
              transform="rotate(-12 22.8 12)"
            />
          </svg>
        );
      case 'UA':
        return (
          <svg viewBox="0 0 36 24" className="w-full h-full">
            <rect width="36" height="12" fill="#005BBB" />
            <rect y="12" width="36" height="12" fill="#FFD500" />
          </svg>
        );
      case 'SE':
        return (
          <svg viewBox="0 0 36 24" className="w-full h-full">
            <rect width="36" height="24" fill="#006AA7" />
            <rect x="10" width="4.5" height="24" fill="#FECC00" />
            <rect y="9.75" width="36" height="4.5" fill="#FECC00" />
          </svg>
        );
      case 'IT':
        return (
          <svg viewBox="0 0 36 24" className="w-full h-full">
            <rect width="12" height="24" fill="#008C45" />
            <rect x="12" width="12" height="24" fill="#F4F5F0" />
            <rect x="24" width="12" height="24" fill="#CD212A" />
          </svg>
        );
      case 'NO':
        return (
          <svg viewBox="0 0 36 24" className="w-full h-full">
            <rect width="36" height="24" fill="#BA0C2F" />
            <rect x="9" width="6" height="24" fill="#FFFFFF" />
            <rect y="9" width="36" height="6" fill="#FFFFFF" />
            <rect x="10.5" width="3" height="24" fill="#00205B" />
            <rect y="10.5" width="36" height="3" fill="#00205B" />
          </svg>
        );
      case 'FR':
        return (
          <svg viewBox="0 0 36 24" className="w-full h-full">
            <rect width="12" height="24" fill="#002395" />
            <rect x="12" width="12" height="24" fill="#FFFFFF" />
            <rect x="24" width="12" height="24" fill="#ED2939" />
          </svg>
        );
      case 'FI':
        return (
          <svg viewBox="0 0 36 24" className="w-full h-full">
            <rect width="36" height="24" fill="#FFFFFF" />
            <rect x="9.5" width="5.5" height="24" fill="#003580" />
            <rect y="9.25" width="36" height="5.5" fill="#003580" />
          </svg>
        );
      case 'ES':
        return (
          <svg viewBox="0 0 36 24" className="w-full h-full">
            <rect width="36" height="6" fill="#AA151B" />
            <rect y="6" width="36" height="12" fill="#F1BF00" />
            <rect y="18" width="36" height="6" fill="#AA151B" />
            <rect x="8.5" y="9" width="3.5" height="6" rx="1" fill="#AA151B" />
          </svg>
        );
      case 'PL':
        return (
          <svg viewBox="0 0 36 24" className="w-full h-full">
            <rect width="36" height="12" fill="#FFFFFF" />
            <rect y="12" width="36" height="12" fill="#DC143C" />
          </svg>
        );
      case 'GR':
        return (
          <svg viewBox="0 0 36 24" className="w-full h-full">
            <rect width="36" height="24" fill="#0D5EAF" />
            <rect y="2.66" width="36" height="2.66" fill="#FFFFFF" />
            <rect y="8" width="36" height="2.66" fill="#FFFFFF" />
            <rect y="13.33" width="36" height="2.66" fill="#FFFFFF" />
            <rect y="18.66" width="36" height="2.66" fill="#FFFFFF" />
            <rect width="13.3" height="13.3" fill="#0D5EAF" />
            <rect x="5.3" width="2.7" height="13.3" fill="#FFFFFF" />
            <rect y="5.3" width="13.3" height="2.7" fill="#FFFFFF" />
          </svg>
        );
      case 'GB':
      case 'UK':
        return (
          <svg viewBox="0 0 36 24" className="w-full h-full">
            <rect width="36" height="24" fill="#012169" />
            <path d="M0,0 L36,24 M36,0 L0,24" stroke="#FFFFFF" strokeWidth="4.2" />
            <path d="M0,0 L36,24 M36,0 L0,24" stroke="#C8102E" strokeWidth="2.2" />
            <rect x="14.5" width="7" height="24" fill="#FFFFFF" />
            <rect y="8.5" width="36" height="7" fill="#FFFFFF" />
            <rect x="15.8" width="4.4" height="24" fill="#C8102E" />
            <rect y="9.8" width="36" height="4.4" fill="#C8102E" />
          </svg>
        );
      case 'AT':
        return (
          <svg viewBox="0 0 36 24" className="w-full h-full">
            <rect width="36" height="8" fill="#ED2939" />
            <rect y="8" width="36" height="8" fill="#FFFFFF" />
            <rect y="16" width="36" height="8" fill="#ED2939" />
          </svg>
        );
      case 'CH':
        return (
          <svg viewBox="0 0 36 24" className="w-full h-full">
            <rect width="36" height="24" fill="#D52B1E" />
            <rect x="15.5" y="4.5" width="5" height="15" fill="#FFFFFF" />
            <rect x="10.5" y="9.5" width="15" height="5" fill="#FFFFFF" />
          </svg>
        );
      case 'HR':
        return (
          <svg viewBox="0 0 36 24" className="w-full h-full">
            <rect width="36" height="8" fill="#FF0000" />
            <rect y="8" width="36" height="8" fill="#FFFFFF" />
            <rect y="16" width="36" height="8" fill="#171796" />
            <rect x="14.5" y="7.5" width="7" height="9" rx="1" fill="#FFFFFF" stroke="#FF0000" strokeWidth="0.8" />
            <rect x="15" y="8" width="2" height="2" fill="#FF0000" />
            <rect x="19" y="8" width="2" height="2" fill="#FF0000" />
            <rect x="17" y="10" width="2" height="2" fill="#FF0000" />
            <rect x="15" y="12" width="2" height="2" fill="#FF0000" />
            <rect x="19" y="12" width="2" height="2" fill="#FF0000" />
          </svg>
        );
      case 'DE':
        return (
          <svg viewBox="0 0 36 24" className="w-full h-full">
            <rect width="36" height="8" fill="#000000" />
            <rect y="8" width="36" height="8" fill="#DD0000" />
            <rect y="16" width="36" height="8" fill="#FFCE00" />
          </svg>
        );
      case 'NL':
        return (
          <svg viewBox="0 0 36 24" className="w-full h-full">
            <rect width="36" height="8" fill="#AE1C28" />
            <rect y="8" width="36" height="8" fill="#FFFFFF" />
            <rect y="16" width="36" height="8" fill="#21468B" />
          </svg>
        );
      case 'BE':
        return (
          <svg viewBox="0 0 36 24" className="w-full h-full">
            <rect width="12" height="24" fill="#000000" />
            <rect x="12" width="12" height="24" fill="#FAE042" />
            <rect x="24" width="12" height="24" fill="#ED2939" />
          </svg>
        );
      case 'PT':
        return (
          <svg viewBox="0 0 36 24" className="w-full h-full">
            <rect width="14" height="24" fill="#006600" />
            <rect x="14" width="22" height="24" fill="#FF0000" />
            <circle cx="14" cy="12" r="4.5" fill="#FFCC00" />
            <circle cx="14" cy="12" r="2.6" fill="#FF0000" />
          </svg>
        );
      case 'AZ':
        return (
          <svg viewBox="0 0 36 24" className="w-full h-full">
            <rect width="36" height="8" fill="#00B5E2" />
            <rect y="8" width="36" height="8" fill="#EF3340" />
            <rect y="16" width="36" height="8" fill="#509E2F" />
            <circle cx="17" cy="12" r="3" fill="#FFFFFF" />
            <circle cx="18" cy="12" r="2.4" fill="#EF3340" />
          </svg>
        );
      case 'GE':
        return (
          <svg viewBox="0 0 36 24" className="w-full h-full">
            <rect width="36" height="24" fill="#FFFFFF" />
            <rect x="15.5" width="5" height="24" fill="#FF0000" />
            <rect y="9.5" width="36" height="5" fill="#FF0000" />
          </svg>
        );
      case 'IE':
        return (
          <svg viewBox="0 0 36 24" className="w-full h-full">
            <rect width="12" height="24" fill="#169B62" />
            <rect x="12" width="12" height="24" fill="#FFFFFF" />
            <rect x="24" width="12" height="24" fill="#FF883E" />
          </svg>
        );
      case 'CY':
        return (
          <svg viewBox="0 0 36 24" className="w-full h-full">
            <rect width="36" height="24" fill="#FFFFFF" />
            <ellipse cx="18" cy="11" rx="8" ry="4" fill="#D57800" />
            <path d="M12,17 Q18,19 24,17" stroke="#4E5B31" strokeWidth="1.5" fill="none" />
          </svg>
        );
      case 'VN':
        return (
          <svg viewBox="0 0 36 24" className="w-full h-full">
            <rect width="36" height="24" fill="#DA251D" />
            <polygon
              points="18,4.6 19.7,9.9 25.3,9.9 20.8,13.1 22.5,18.4 18,15.1 13.5,18.4 15.2,13.1 10.7,9.9 16.3,9.9"
              fill="#FFCD00"
            />
          </svg>
        );
      case 'CZ':
        return (
          <svg viewBox="0 0 36 24" className="w-full h-full">
            <rect width="36" height="12" fill="#FFFFFF" />
            <rect y="12" width="36" height="12" fill="#D7141A" />
            <polygon points="0,0 18,12 0,24" fill="#11457E" />
          </svg>
        );
      case 'RO':
        return (
          <svg viewBox="0 0 36 24" className="w-full h-full">
            <rect width="12" height="24" fill="#002B7F" />
            <rect x="12" width="12" height="24" fill="#FCD116" />
            <rect x="24" width="12" height="24" fill="#CE1126" />
          </svg>
        );
      case 'MD':
        return (
          <svg viewBox="0 0 36 24" className="w-full h-full">
            <rect width="12" height="24" fill="#0046AE" />
            <rect x="12" width="12" height="24" fill="#FFD200" />
            <rect x="24" width="12" height="24" fill="#CC092F" />
            <rect x="16" y="9" width="4" height="6" rx="1" fill="#8B5A2B" />
          </svg>
        );
      case 'AM':
        return (
          <svg viewBox="0 0 36 24" className="w-full h-full">
            <rect width="36" height="8" fill="#D90012" />
            <rect y="8" width="36" height="8" fill="#0033A0" />
            <rect y="16" width="36" height="8" fill="#F2A800" />
          </svg>
        );
      case 'IL':
        return (
          <svg viewBox="0 0 36 24" className="w-full h-full">
            <rect width="36" height="24" fill="#FFFFFF" />
            <rect y="3" width="36" height="3" fill="#0038B8" />
            <rect y="18" width="36" height="3" fill="#0038B8" />
            <polygon points="18,8 21.5,14 14.5,14" fill="none" stroke="#0038B8" strokeWidth="1.2" />
            <polygon points="18,16 21.5,10 14.5,10" fill="none" stroke="#0038B8" strokeWidth="1.2" />
          </svg>
        );
      case 'EE':
        return (
          <svg viewBox="0 0 36 24" className="w-full h-full">
            <rect width="36" height="8" fill="#0072CE" />
            <rect y="8" width="36" height="8" fill="#000000" />
            <rect y="16" width="36" height="8" fill="#FFFFFF" />
          </svg>
        );
      case 'LV':
        return (
          <svg viewBox="0 0 36 24" className="w-full h-full">
            <rect width="36" height="24" fill="#9E3039" />
            <rect y="9.6" width="36" height="4.8" fill="#FFFFFF" />
          </svg>
        );
      case 'LT':
        return (
          <svg viewBox="0 0 36 24" className="w-full h-full">
            <rect width="36" height="8" fill="#FDB913" />
            <rect y="8" width="36" height="8" fill="#006A44" />
            <rect y="16" width="36" height="8" fill="#C1272D" />
          </svg>
        );
      case 'DK':
        return (
          <svg viewBox="0 0 36 24" className="w-full h-full">
            <rect width="36" height="24" fill="#C60C30" />
            <rect x="10" width="4" height="24" fill="#FFFFFF" />
            <rect y="10" width="36" height="4" fill="#FFFFFF" />
          </svg>
        );
      case 'IS':
        return (
          <svg viewBox="0 0 36 24" className="w-full h-full">
            <rect width="36" height="24" fill="#02529C" />
            <rect x="9" width="6" height="24" fill="#FFFFFF" />
            <rect y="9" width="36" height="6" fill="#FFFFFF" />
            <rect x="10.5" width="3" height="24" fill="#DC1E35" />
            <rect y="10.5" width="36" height="3" fill="#DC1E35" />
          </svg>
        );
      case 'HU':
        return (
          <svg viewBox="0 0 36 24" className="w-full h-full">
            <rect width="36" height="8" fill="#CD2A3E" />
            <rect y="8" width="36" height="8" fill="#FFFFFF" />
            <rect y="16" width="36" height="8" fill="#436F4D" />
          </svg>
        );
      case 'BG':
        return (
          <svg viewBox="0 0 36 24" className="w-full h-full">
            <rect width="36" height="8" fill="#FFFFFF" />
            <rect y="8" width="36" height="8" fill="#00966E" />
            <rect y="16" width="36" height="8" fill="#D62612" />
          </svg>
        );
      case 'RS':
        return (
          <svg viewBox="0 0 36 24" className="w-full h-full">
            <rect width="36" height="8" fill="#C6363C" />
            <rect y="8" width="36" height="8" fill="#0C4076" />
            <rect y="16" width="36" height="8" fill="#FFFFFF" />
          </svg>
        );
      case 'SK':
        return (
          <svg viewBox="0 0 36 24" className="w-full h-full">
            <rect width="36" height="8" fill="#FFFFFF" />
            <rect y="8" width="36" height="8" fill="#0B4EA2" />
            <rect y="16" width="36" height="8" fill="#EE1C25" />
            <rect x="7" y="7" width="6" height="9" rx="2" fill="#EE1C25" stroke="#FFFFFF" strokeWidth="1" />
          </svg>
        );
      case 'SI':
        return (
          <svg viewBox="0 0 36 24" className="w-full h-full">
            <rect width="36" height="8" fill="#FFFFFF" />
            <rect y="8" width="36" height="8" fill="#005DA4" />
            <rect y="16" width="36" height="8" fill="#ED1C24" />
            <rect x="6.5" y="4.5" width="5" height="6" rx="1.5" fill="#005DA4" stroke="#FFFFFF" strokeWidth="0.8" />
          </svg>
        );
      case 'AL':
        return (
          <svg viewBox="0 0 36 24" className="w-full h-full">
            <rect width="36" height="24" fill="#E41E20" />
            <path d="M13,10 L18,14 L23,10 M15,17 L18,13 L21,17" stroke="#000000" strokeWidth="2.2" fill="none" strokeLinecap="round" />
            <circle cx="18" cy="10" r="2.2" fill="#000000" />
          </svg>
        );
      case 'ME':
        return (
          <svg viewBox="0 0 36 24" className="w-full h-full">
            <rect width="36" height="24" fill="#C40308" />
            <rect x="1.5" y="1.5" width="33" height="21" fill="none" stroke="#D4AF3A" strokeWidth="1.8" />
            <circle cx="18" cy="12" r="4" fill="#D4AF3A" />
          </svg>
        );
      case 'MK':
        return (
          <svg viewBox="0 0 36 24" className="w-full h-full">
            <rect width="36" height="24" fill="#D20000" />
            <path d="M0,0 L18,12 L0,24 M36,0 L18,12 L36,24 M18,0 L18,24 M0,12 L36,12" stroke="#FFE600" strokeWidth="2.8" />
            <circle cx="18" cy="12" r="4.2" fill="#FFE600" stroke="#D20000" strokeWidth="1" />
          </svg>
        );
      case 'BA':
        return (
          <svg viewBox="0 0 36 24" className="w-full h-full">
            <rect width="36" height="24" fill="#002395" />
            <polygon points="8,0 28,0 28,24" fill="#FECB00" />
          </svg>
        );
      case 'LU':
        return (
          <svg viewBox="0 0 36 24" className="w-full h-full">
            <rect width="36" height="8" fill="#EF3340" />
            <rect y="8" width="36" height="8" fill="#FFFFFF" />
            <rect y="16" width="36" height="8" fill="#00A2E1" />
          </svg>
        );
      case 'MT':
        return (
          <svg viewBox="0 0 36 24" className="w-full h-full">
            <rect width="18" height="24" fill="#FFFFFF" />
            <rect x="18" width="18" height="24" fill="#CF142B" />
            <rect x="3" y="3" width="4" height="4" fill="#CCCCCC" stroke="#999999" strokeWidth="0.6" />
          </svg>
        );
      case 'AU':
        return (
          <svg viewBox="0 0 36 24" className="w-full h-full">
            <rect width="36" height="24" fill="#00008B" />
            <path d="M0,0 L18,12 M18,0 L0,12" stroke="#FFFFFF" strokeWidth="2.6" />
            <path d="M0,0 L18,12 M18,0 L0,12" stroke="#FF0000" strokeWidth="1.2" />
            <rect x="7" width="4" height="12" fill="#FFFFFF" />
            <rect y="4" width="18" height="4" fill="#FFFFFF" />
            <rect x="8" width="2" height="12" fill="#FF0000" />
            <rect y="5" width="18" height="2" fill="#FF0000" />
            <circle cx="27" cy="7" r="1.2" fill="#FFFFFF" />
            <circle cx="30" cy="11" r="1.1" fill="#FFFFFF" />
            <circle cx="27" cy="17" r="1.3" fill="#FFFFFF" />
            <circle cx="9" cy="18" r="1.8" fill="#FFFFFF" />
          </svg>
        );
      case 'CA':
        return (
          <svg viewBox="0 0 36 24" className="w-full h-full">
            <rect width="9" height="24" fill="#FF0000" />
            <rect x="9" width="18" height="24" fill="#FFFFFF" />
            <rect x="27" width="9" height="24" fill="#FF0000" />
            <polygon points="18,6 20,11 23,11 20,14 19,18 17,18 16,14 13,11 16,11" fill="#FF0000" />
          </svg>
        );
      case 'US':
        return (
          <svg viewBox="0 0 36 24" className="w-full h-full">
            <rect width="36" height="24" fill="#FFFFFF" />
            {[0, 4, 8, 12, 16, 20].map((y) => (
              <rect key={y} y={y} width="36" height="2" fill="#B22234" />
            ))}
            <rect width="16" height="12" fill="#3C3B6E" />
            <circle cx="4" cy="4" r="0.9" fill="#FFFFFF" />
            <circle cx="8" cy="4" r="0.9" fill="#FFFFFF" />
            <circle cx="12" cy="4" r="0.9" fill="#FFFFFF" />
            <circle cx="6" cy="8" r="0.9" fill="#FFFFFF" />
            <circle cx="10" cy="8" r="0.9" fill="#FFFFFF" />
          </svg>
        );
      case 'JP':
        return (
          <svg viewBox="0 0 36 24" className="w-full h-full">
            <rect width="36" height="24" fill="#FFFFFF" />
            <circle cx="18" cy="12" r="6.2" fill="#BC002D" />
          </svg>
        );
      case 'KR':
        return (
          <svg viewBox="0 0 36 24" className="w-full h-full">
            <rect width="36" height="24" fill="#FFFFFF" />
            <path d="M12,12 A6,6 0 0,1 24,12 Z" fill="#CD2E3A" />
            <path d="M12,12 A6,6 0 0,0 24,12 Z" fill="#0047A0" />
          </svg>
        );
      case 'CN':
        return (
          <svg viewBox="0 0 36 24" className="w-full h-full">
            <rect width="36" height="24" fill="#DE2910" />
            <polygon points="8,4 9.1,7.3 12.6,7.3 9.7,9.3 10.8,12.6 8,10.5 5.2,12.6 6.3,9.3 3.4,7.3 6.9,7.3" fill="#FFDE00" />
          </svg>
        );
      case 'TH':
        return (
          <svg viewBox="0 0 36 24" className="w-full h-full">
            <rect width="36" height="4" fill="#A51931" />
            <rect y="4" width="36" height="4" fill="#F4F5F8" />
            <rect y="8" width="36" height="8" fill="#2D2A4A" />
            <rect y="16" width="36" height="4" fill="#F4F5F8" />
            <rect y="20" width="36" height="4" fill="#A51931" />
          </svg>
        );
      case 'ID':
        return (
          <svg viewBox="0 0 36 24" className="w-full h-full">
            <rect width="36" height="12" fill="#CE1126" />
            <rect y="12" width="36" height="12" fill="#FFFFFF" />
          </svg>
        );
      case 'PH':
        return (
          <svg viewBox="0 0 36 24" className="w-full h-full">
            <rect width="36" height="12" fill="#0038A8" />
            <rect y="12" width="36" height="12" fill="#CE1126" />
            <polygon points="0,0 15,12 0,24" fill="#FFFFFF" />
            <circle cx="5.5" cy="12" r="2.2" fill="#FCD116" />
          </svg>
        );
      case 'KZ':
        return (
          <svg viewBox="0 0 36 24" className="w-full h-full">
            <rect width="36" height="24" fill="#00AFCA" />
            <circle cx="18" cy="11" r="4" fill="#FEC50C" />
          </svg>
        );
      case 'UZ':
        return (
          <svg viewBox="0 0 36 24" className="w-full h-full">
            <rect width="36" height="8" fill="#1EB53A" />
            <rect y="8" width="36" height="8" fill="#FFFFFF" />
            <rect y="16" width="36" height="8" fill="#0099B5" />
            <rect y="7.4" width="36" height="1.2" fill="#CE1126" />
            <rect y="15.4" width="36" height="1.2" fill="#CE1126" />
          </svg>
        );
      case 'BR':
        return (
          <svg viewBox="0 0 36 24" className="w-full h-full">
            <rect width="36" height="24" fill="#009B3A" />
            <polygon points="18,3 32,12 18,21 4,12" fill="#FEDF00" />
            <circle cx="18" cy="12" r="4.8" fill="#002776" />
          </svg>
        );
      case 'MX':
        return (
          <svg viewBox="0 0 36 24" className="w-full h-full">
            <rect width="12" height="24" fill="#006847" />
            <rect x="12" width="12" height="24" fill="#FFFFFF" />
            <rect x="24" width="12" height="24" fill="#CE1126" />
            <circle cx="18" cy="12" r="2.5" fill="#8B5A2B" />
          </svg>
        );
      case 'AR':
        return (
          <svg viewBox="0 0 36 24" className="w-full h-full">
            <rect width="36" height="8" fill="#74ACDF" />
            <rect y="8" width="36" height="8" fill="#FFFFFF" />
            <rect y="16" width="36" height="8" fill="#74ACDF" />
            <circle cx="18" cy="12" r="2.4" fill="#F6B40E" />
          </svg>
        );
      case 'BY':
        return (
          <svg viewBox="0 0 36 24" className="w-full h-full">
            <rect width="36" height="16" fill="#C8313E" />
            <rect y="16" width="36" height="8" fill="#4AA657" />
            <rect width="5" height="24" fill="#FFFFFF" />
          </svg>
        );
      default:
        return (
          <div className="w-full h-full flex items-center justify-center bg-[#124a33] text-[#e2bd5d] font-mono text-[10px] font-semibold">
            {iso.slice(0, 2) || '??'}
          </div>
        );
    }
  };

  return (
    <span
      className={`inline-flex overflow-hidden rounded-[3px] border border-white/20 shrink-0 shadow-sm ${dim} ${className}`}
      title={iso}
    >
      {renderSvg()}
    </span>
  );
}
