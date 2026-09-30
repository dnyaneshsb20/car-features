import type { RiskEvent, OpportunityEvent } from '../types/types';

type RiskSeverity = 'low' | 'medium' | 'high' | 'critical';
type OpportunitySeverity = 'fair' | 'good' | 'excellent' | 'outstanding';

/**
 * Predefined Categories for filtering
 */
export const PREDEFINED_CATEGORIES = [
  'Geopolitics',
  'Supply Chain',
  'Manufacturing',
  'Engineering',
  'Market and Customer',
  'Regulation',
  'Commodities and Finance',
  'Technology and Cyber',
  'ESG and Climate',
  'Strategy and Corporate',
  'Aftermarket and Service',
  'Logistics',
  'Quality and Reliability',
  'EV Ecosystem',
  'Competition',
  'Workforce',
] as const;

/**
 * Type for predefined categories
 */
export type PredefinedCategory = typeof PREDEFINED_CATEGORIES[number];

/**
 * Predefined Competitors for filtering
 */
export const PREDEFINED_COMPETITORS = [
  'Volvo',
  'Maruti Suzuki',
  'Hyundai',
  'Mahindra',
  'Kia',
  'MG Motor',
  'Toyota',
  'Honda',
  'Renault',
  'Nissan',
  'Skoda',
  'Volkswagen',
  'BYD',
  'Vinfast',
] as const;

/**
 * Type for predefined competitors
 */
export type PredefinedCompetitor = typeof PREDEFINED_COMPETITORS[number];

/**
 * Predefined Suppliers for filtering
 */
export const PREDEFINED_SUPPLIERS = [
  "S-CCI INDIA PRIVATE LIMITED", "GKN DRIVELINE INDIA LIMITED", "3M INDIA LIMITED", "ILJIN AUTOMOTIVE PVT LTD", "SCHAEFFLER INDIA LIMITED", "A RAYMOND FASTENERS INDIA PVT LTD", "ILJIN GLOBAL INDIA PRIVATE LIMITED", "SCHRADER ELECTRONICS", "AAKAR FOUNDRY PRIVATE LIMITED", "IMPERIAL AUTO INDUSTRIES LTD", "SEG AUTOMOTIVE INDIA PRIVATE LIMITED", "ABHAY GRAPHICS", "IMPERIAL FASTNERS PVT LTD", "SELZER FERTIGUNGSTECHNIK GMBH", "ACEY ENGINEERING PRIVATE LIMITED", "INDIA FORGE & DROP STAMPINGS LTD", "SENSORTEC INNOVATION INDIA PVT LTD", "ADIENT INDIA PRIVATE LIMITED", "INDIA JAPAN LIGHTING PRIVATE LIMITED", "SFC SOLUTIONS INDIA (FLUID) PVT LTD", "ADITYA AUTO PRODUCTS & ENGINEERING", "INDIAN OIL CORPORATION LTD", "SFC SOLUTIONS INDIA (SEALING) PVT LTD", "ADM JOINFLEX INDIA PRIVATE LIMITED", "INTERFACE MICROSYSTEMS", "SFS GROUP INDIA PRIVATE LIMITED", "ADVANTEK FUEL SYSTEMS PVT LTD", "INTEVA PRODUCTS INDIA AUTOMOTIVE", "SHARAD ENGINEERING SOLUTIONS", "AGSA SPRINGS PRIVATE LIMITED", "INVESTMENT & PRECISION CASTINGS LTD", "SHARADA INDUSTRIES", "AISAN INDUSTRY INDIA PRIVATE LIMITED", "IST LIMITED", "SHARDA MOTOR INDUSTRIES LTD", "AISIN AUTOMOTIVE KARNATAKA PVT TLD", "ITW INDIA PVT LTD", "SHIGAN QUANTUM TECHNOLOGIES LIMITED", "AISIN CORPORATION", "IWIS ENGINE SYSTEMS INDIA PVT LTD", "SHIVANI LOCKS PVT LTD", "ALMATS BRANDING SOLUTIONS PVT LTD", "JAIHIND AUTO TECH INDUSTRIES", "SHREE KALYANPURUSH ENGG. PVT LTD", "ALP NISHIKAWA COMPANY PVT LTD", "JAIHIND AUTOMATION PVT. LTD.", "SHRINIWAS ENGINEERING AUTO COMPONEN", "AMARA RAJA BATTERIES LIMITED", "JAMSHEDPUR CONTINUOUS ANNEALING AND", "SHRIRAM PISTONS & RINGS LIMITED", "AMARA RAJA ENERGY AND MOBILITY", "JAY SWITCHES INDIA PVT LTD", "SKF ENGINEERING AND LUBRICATION", "AMI MEDITEX PVT LTD", "JAYA HIND INDUSTRIES PVT LTD", "SKF INDIA LIMITED", "AMZEN MACHINES PVT LTD", "JAYASHREE POLYMER EXPORTS PVT. LTD.", "SKH M INDIA PRIVATE LIMITED", "ANABOND LIMITED", "JAYASHREE POLYMERS PRIVATE LIMITED", "SKH SHEET METALS COMPONENTS PVT", "ANAND CY MYUTEC AUTOMOTIVE PVT LTD", "JBM AUTO LIMITED", "SKS FASTENERS LTD", "ANANDJI HARIDAS & COMPANY PRIVATE", "JK TYRE & INDUSTRIES LIMITED", "SMR AUTOMOTIVE SYSTEMS INDIA LTD", "ANSYSCO ANAND LLP", "JOSTICK ADHESIVE PVT LTD.", "SMRC AUTOMOTIVE PRODUCTS INDIA LTD", "ANTOLIN LIGHTING INDIA PRIVATE", "JPM INDUSTRIES LIMITED", "SOGEFI ENGINE SYSTEMS INDIA PVT LTD", "ANURAG PLASTOCRAFTS PRIVATE LIMITED", "JSW MI STEEL SERVICE CENTER PVT LTD", "SOMIC ZF COMPONENTS PVT LIMITED", "ANUSAYA AUTO PRESS PART PVT LTD", "JSW STEEL LIMITED", "SONA BLW PRECISION FORGINGS LIMITED", "APOLLO TYRES LIMITED", "JTEKT INDIA LIMITED", "SOUND CASTINGS PVT LTD", "APTIV COMPONENTS INDIA PVT LTD", "KALYANI MAXION WHEELS PVT LTD", "SPECIALITY SINTERED PRODUCTS", "APTIV CONNECTION SYSTEMS INDIA PVT", "KALYANI TECHNOFORGE LTD", "SPG AUTO COMPONENTS PVT LTD", "ARCELORMITTAL NEEL TAILORED BLANKS", "KANSAI NEROLAC PAINTS LTD", "SPIROL INDUSTRIES LTD", "ARCELORMITTAL NEEL TT PRIVATE", "KCI BEARING INDIA PVT LTD", "SPM AUTOCOMP SYSTEMS PVT LTD", "ARCELORMITTAL NIPPON STEEL INDIA", "KLIP CO PVT LTD", "SPRING INDIA", "ARTECO COOLANTS INDIA PVT LTD", "KOLEKTOR MOBILITY D.O.O", "SRF LIMITED", "ARVIND ENGINEERING WORKS LTD", "KONGSBERG AUTOMOTIVE INDIA PVT LTD", "STANDARD FIRE SOLUTIONS", "ASAHI INDIA GLASS LIMITED", "KORES INDIA LIMITED", "STANLEY ENGINEERED FASTENING INDIA", "ASV ENGINEERING ASSEMBLIES PVT LTD.", "KSPG AUTOMOTIVE INDIA PRIVATE LIMITED", "STAR AUTO INDUSTRIES PVT LTD", "AUTO TURN INDUSTRIES", "L&L PRODUCTS INDIA PRIVATE LIMITED", "STEEL STRIPS WHEELS LIMITED", "AUTOCOMP CORPORATION PANSE PVT LTD", "LEIBOLD & AMANN  GMBH U.CO. KG", "STUMPP SCHUELE & SOMAPPA SPRINGS PV", "AUTOLINE INDUSTRIES LTD", "LS AUTOMOTIVE INDIA PVT LTD", "SUJAN CONTITECH AVS PVT LTD", "AUTOLIV INDIA PVT LTD", "Lucas TVS Ltd", "SUNDRAM FASTENERS LTD.", "AUTOLIV INFLATORS INDIA PRIVATE LIM", "LUMAX CORNAGLIA AUTO TECHNOLOGIES", "SUNVISORS INDIA PRIVATE LTD", "AUTOMOTIVE STAMPINGS AND ASSEMBLIES", "LUMAX INDUSTRIES LTD", "SUPRAJIT ENGINEERING LIMITED", "AUTONEUM INDIA PRIVATE LTD", "LUMAX MANNOH ALLIED TECHNOLOGIES LI", "SUPREME NONWOVEN INDUSTRIES PVT LTD", "AUTOTURN INDUSTRIES", "M D INDUSTRIES", "SUPREME TREON PRIVATE LIMITED", "AXALTA COATING SYSTEMS INDIA PVT LT", "M M FORGINGS LIMITED", "SUSPA PNEUMATICS INDIA PVT LTD", "BAJAJ CARPET INDUSTRIES LTD", "M/S GOODYEAR SOUTHASIA TYRES (P) LT", "SWIFT ENTERPRISE PVT LTD", "Bajaj Motors Limited", "MAGAL ENGG TECH PVT LTD", "SYNDICATE WIPER SYSTEMS PVT LTD", "BANCO GASKETS (INDIA) LTD", "MAGNA AUTOMOTIVE INDIA PRIVATE", "SYNERGIES CASTINGS LIMITED", "BAOSTEEL INDIA COMPANY PVT LTD", "MAGNETI MARELLI SKH EXHAUST SYSTEMS", "TACO AIR INTERNATIONAL THERMAL SYST", "BASF CATALYSTS INDIA PRIVATE", "MAHABAL METALS PVT LTD", "TACO PRESTOLITE ELECTRIC PVT LTD", "BASF INDIA COATINGS PRIVATE LIMITED", "MAHARANI INNOVATIVE PAINTS PVT LTD", "TACO PUNCH POWERTRAIN", "BEHR HELLA THERMOCONTROL INDIA PVT", "MAHLE ANAND FILTER SYSTEMS PRIVATE", "TALBROS AUTOMOTIVE COMPONENTS LTD", "BETHEL AUTOMOTIVE SAFETY SYSTEMS", "MAHLE ANAND THERMAL SYSTEMS PRIVATE", "TATA AUTOCOMP GOTION GREEN ENERGY", "BHARAT PETROLEUM CORPORATION LTD", "MAHLE ENGINE COMPONENTS INDIA", "TATA AUTOCOMP KATCON EXHAUST SYSTEM", "BHAVANI INDUSTRIES PVT LTD", "MANN AND HUMMEL FILTER PRIVATE LIMITED", "TATA AUTOCOMP SYSTEMS LIMITED", "BIMETAL BEARINGS LIMITED", "MANONIL ENTERPRISES", "TATA FICOSA AUTOMOTIVE SYSTEMS PVT", "BOMBAY FLUID SYSTEM COMPONENTS  PVT", "MARELLI MOTHERSON AUTO SUSPENSION", "TATA MOTORS LIMITED", "BONTAZ AUTOMOTIVE INDIA PVT LTD", "MARELLI MOTHERSON AUTOMOTIVE LIGHTI", "TATA MOTORS PASSENGER VEHICLES LTD", "BORGWARNER EMISSIONS SYSTEMS", "MARELLI POWERTRAIN INDIA PRIVATE LI", "TATA PASSENGER ELECTRIC MOBILITY", "BORGWARNER EMISSIONS TALEGAON PVT L", "MARELLI SKH EXHAUST SYSTEMS PRIVATE", "Tata Steel Ltd", "BORGWARNER RZESZOW SP.Z O.O.", "MARELLI TALBROS CHASSIS SYSTEMS PVT", "TATA TOYO RADIATOR LTD", "BORGWARNER SINGAPORE HOLDINGS PTE L", "MARQUARDT INDIA PRIVATE LIMITED", "TE CONNECTIVITY INDIA PVT LTD", "BOSCH AUTOMOTIVE ELECTRONICS INDIA", "MASK POLYMERS PVT LTD", "TE CONNECTIVITY SOLUTIONS GMBH", "Bosch Chassis Systems India Pvt.Ltd", "MAXION WHEELS ALUMINUM INDIA", "TECHNICO INDUSTRIES LIMITED", "BOSCH LIMITED", "MAYUR INDUSTRIES PRIVATE LIMITED", "TECHNOCRATS ALLIANCE ENGINEERING PV", "BRAKES INDIA PVT LTD", "MEHTA ENTERPRISE", "TECHNOTRADE", "BRIDGESTONE INDIA PRIVATE LIMITED", "MEHTA PRESSING", "TENNECO AUTOMOTIVE INDIA PVT LTD", "BROSE INDIA AUTOMOTIVE SYSTEMS", "MENON BEARINGS LIMITED", "TENNECO CLEAN AIR INDIA PRIVATE LIM", "BULTEN LTD", "MICROSIGN PRODUCTS", "TESA TAPES (INDIA) PVT. LTD.", "BUNDY INDIA LTD", "MIKUNI INDIA PRIVATE LIMITED", "TEXSPIN BEARINGS LIMITED", "C.E. INFO SYSTEMS LIMITED", "MINDA CORPORATION LTD", "TEXTRON INDIA PRIVATE LIMITED", "CAPARO ENGINEERING INDIA LIMITED", "MINDA VAST ACCESS SYSTEMS", "THE SUPREME INDUSTRIES LIMITED", "CASTROL INDIA LIMITED", "MINDA WESTPORT TECHNOLOGIES LIMITED", "THE WEST INDIA POWER EQUIPMENT PVT", "CEAT LIMITED", "MITSUBA  INDIA PRIVATE LIMITED", "TM AUTOMOTIVE SEATING SYSTEMS PRIVATE LIMITED", "CHEMETALL INDIA PVT LTD", "MK TRON AUTOPARTS PRIVATE LIMITED", "TRACTORS AND FARM EQUIPMENT", "CIE AUTOMOTIVE INDIA LTD", "MOSIL LUBRICANTS PVT LTD", "TRELLEBORG INDIA PRIVATE LIMITED", "CIKAUTXO INDIA PRIVATE LIMITED", "MOTHERSON AUTOMOTIVE TECHNOLOGIES", "TRIMOORTY AUTODECO COMPONENTS", "CONTINENTAL AUTOMOTIVE COMPONENTS", "MOTHERSON SUMI WIRING INDIA LIMITED", "TRINITY AUTO COMPONENTS LIMITED", "CONTINENTAL AUTOMOTIVE SYSTEMS SRL", "MRF LIMITED", "TRINITY INDIA FORGETECH PVT LTD", "CONTINENTAL AUTONOMOUS MOBILITY", "MUBEA AUTOMOTIVE COMPONENTS", "TRITON VALVES LIMITED", "CONTINENTAL INDIA PRIVATE LIMITED", "MUNGI ENGINEERS PRIVATE LIMITED", "TUBE INVESTMENTS OF INDIA LIMITED", "CONTITECH INDIA PRIVATE LIMITED", "MUNJAL AUTO INDUSTRIES LIMITED", "TURBO ENERGY PRIVATE LIMITED", "COSMO INDIA PVT LTD", "MUTUAL AUTOMOTIVE PRIVATE LIMITED", "UCAL FUEL SYSTEMS LIMITED", "CUBIC SENSOR AND INSTRUMENT CO LTD", "NATESAN SYNCHROCONES PVT LTD", "UKAY METAL INDUSTRIES PVT LTD", "DAYCO POWER TRANSMISSION PVT LTD", "NEMAK ALUMINIUM CASTINGS INDIA PVT", "UMICORE AUTOCAT INDIA PRIVATE LTD", "DELPHI TVS DIESEL SYSTEMS LTD", "NETWORK ADVERTISING", "UNIPRODUCTS (INDIA) LIMITED", "DELPHI TVS TECHNOLOGIES LIMITED", "NEXTEER AUTOMOTIVE INDIA PRIVATE", "UNIQUE AUTO ASSEMBLIES", "DENSO HARYANA PRIVATE LIMITED", "NHK AUTOMOTIVE COMPONENTS INDIA PVT", "UNO MINDA LIMITED", "DENSO KIRLOSKAR INDUSTRIES PVT LTD", "NHK SPRING INDIA LIMITED", "UNO MINDARIKA PRIVATE LIMITED", "DURA AUTO SYSTEMS INDIA PVT LTD", "NIPPON AUDIOTRONIX PVT LTD", "USUI SUSIRA INTERNATIONAL PVT LTD", "DURA GANXIANG AUTOMOTIVE SYSTEMS", "NIRAV ENGINEERING WORKS", "VALEO INDIA PRIVATE LIMITED", "DUROVALVES INDIA PVT LTD", "NITTO DENKO INDIA PRIVATE LIMITED", "VANAZ ENGINEERS LTD", "EAGLE ENGINEERING CORPORATION", "NOBEL AUTOMOTIVE INDIA PRIVATE", "VARROC ENGINEERING LIMITED", "EFTEC INDIA PRIVATE LIMITED", "NORMA GROUP PRODUCTS INDIA PVT LTD", "VENUS INDUSTRIAL CORPORATION PVT LT", "ELECTRICA ENGINEERS INDIA PVT LTD", "NOVATEUR ELECTRICAL & DIGITAL SYSTEM", "VIBRACOUSITIC (INDIA) PVT LTD", "ELOFIC INDUSTRIES LIMITED", "NPL BLUESKY AUTOMOTIVE PRIVATE LIMI", "VIBS INDIA PRESSING", "ELRINGKLINGER AUTOMOTIVE COMPONENTS", "NRB BEARINGS LIMITED", "VICTOR REINZ INDIA PRIVATE LIMITED", "ENDURANCE TECHNOLOGIES LIMITED", "OCTILLION POWER SYSTEMS INDIA", "VICTORA INDUSTRIES PRIVATE LIMITED", "EURO GLOBAL GAS-CYLINDERS LLP", "OETIKER INDIA PVT LTD", "VISTEON ELECTRONICS INDIA PVT LTD", "EXICOM TELE SYSTEMS LTD", "OHMI INDUSTRIES LIMITED,", "VITESCO AUTOMOTIVE CHANGCHUN CO LTD", "EXIDE INDUSTRIES LIMITED", "OHSUNG INDIA PRIVATE LIMITED", "VITESCO TECHNOLOGIES CZECH REPUBLIC", "FAIR PRODUCTS INDIA", "OSHO TOOLS PVT LTD", "VITESCO TECHNOLOGIES INDIA PVT LTD", "FASTENEX PRIVATE LIMITED", "OSWAL CASTINGS PVT LTD", "VOSS AUTOMOTIVE INDIA PVT LTD", "FEDERAL MOGUL ANAND SEALINGS INDIA", "PACOLINE INDUSTRIES PVT LTD", "VRM METAZINE PRIVATE LIMITED", "FEDERAL-MOGUL ANAND BEARINGS INDIA", "PADMINI VNA MECHATRONICS LIMITED", "WEBASTO ROOFSYSTEMS INDIA PVT LTD", "FEDERAL-MOGUL AUTOMOTIVE   PRODUCTS", "PANORAMA AUTOMOTIVE INDS PVT LTD", "WELSPUN BAPL PRIVATE LIMITED", "FEDERAL-MOGUL BEARINGS INDIA LIMITE", "PARACOAT PRODUCTS LTD", "WHEELS INDIA LIMITED", "FEDERAL-MOGUL GOETZE INDIA LIMITED", "PETRONAS LUBRICANTS INDIA PVT LTD", "YAPP INDIA AUTOMOTIVE SYSTEMS PVT", "FEDERAL-MOGUL IGNITION PRODUCTS IND", "PHINIA DELPHI INDIA PRIVATE LIMITED", "YAZAKI INDIA PRIVATE LIMITED", "FEDERAL-MOGUL SEALINGS INDIA LIMITE", "PLATE MASTERS", "ZF INDIA PRIVATE LIMITED", "FIAT INDIA AUTOMOBILES PVT LTD", "POLYPLASTICS INDUSTRIES ( INDIA )", "ZF RANE AUTOMOTIVE INDIA PVT LTD", "FIE SPHEROTECH", "POOJA CASTINGS PVT LTD", "FORTUNA ENGINEERING PRIVATE LIMITED", "POOJA FORGE LIMITED", "FOURFRONT PRIVATE LIMITED", "POSCO INDIA PROCESSING CENTER PRIVA", "FREUDENBERG NOK PVT LTD", "POSCO MAHARASHTRA STEEL PVT LTD", "FUCHS LUBRICANTS (INDIA) PVT LTD", "PPAP AUTOMOTIVE LIMITED", "G B RUBBER PRODUCTS", "PPG ASIAN PAINTS PVT LTD.", "GABRIEL INDIA LIMITED", "PRADIP PLASTIC MOULDERS PVT LTD", "GANESH AUTO PARTS PVT LTD", "PRADITI PRESSPARTS PVT. LTD.", "GARRETT MOTION TECHNOLOGIES (INDIA)", "PRECISION CAMSHAFTS LIMITED", "GATES UNITTA INDIA CO PVT LTD", "PREMIER SEALS (INDIA) PVT LTD", "GESTAMP AUTOMOTIVE INDIA PVT LTD", "PRICOL ENGINEERING INDUSTRIES PVT LTD", "GKN SINTER METALS PVT LTD", "PRICOL LTD", "GLOBAL AUTOTECH LTD", "PRIMA PRIVATE LIMITED", "GOLDE PUNE AUTOMOTIVE INDIA", "PROSPIRA INDIA AUTOMOTIVE PRODUCTS", "GOODYEAR SOUTH ASIA TYRES PRIVATE", "PROTO D INDUSTRIES PRIVATE LIMITED", "GP PETROLEUMS LTD", "PUNE FOUNDRY CHINCHWAD", "GREENCORE ELECTRONICS PRIVATE LIMIT", "PURFLUX ENGINE SYSTEMS INDIA PRIVAT", "GREENFUEL ENERGY SOLUTIONS  PVT LTD", "PV CLEAN MOBILITY TECHNOLOGIES PVT", "GRUPO ANTOLIN CHAKAN PRIVATE LTD", "QH TALBROS LTD", "GRUPO ANTOLIN INDIA PRIVATE LIMITED", "QH TALBROS PRIVATE LIMITED", "GUJARAT GAS LIMITED", "QUALILUB SPECIALITY PRODUCTS INDIA", "HARMAN INTERNATIONAL INDIA PVT LTD", "RAICAM AUTOMOTIVE PVT LTD (FORMERLY", "HARYANA INDUSTRIES", "RANE ENGINE VALVE LIMITED", "HELLA INDIA AUTOMOTIVE PVT LTD", "RANE MADRAS LTD", "HENKEL ADHESIVES TECHNOLOGIES INDIA", "RAVIKAS AUTOMOTIVE SYSTEMS PVT LTD", "HENKEL ANAND INDIA PVT LTD", "REMSONS INDUSTRIES LTD", "HI LEX INDIA PVT LTD", "RENUKA AUTO COMPONENTS INDIA PVT LTD", "HIGH TENSILE FASTNUTS (I) PVT LTD", "REVENT PRECISION ENGINEERING LIMITE", "HINDUSTAN FASTENERS PRIVATE LIMITED", "REVOCOAT INDIA PVT LTD", "HITACHI ASTEMO GURUGRAM POWERTRAIN", "RICO AUTO INDUSTRIES LIMITED", "HITACHI ASTEMO INDIA PRIVATE LIMITE", "RIGHT TIGHT FASTNERS PRIVATE LIMITE", "HL KLEMOVE CORP", "RIJ ENGINEERING PVT LTD", "HL KLEMOVE INDIA PRIVATE LIMITED", "RING PLUS AQUA LTD", "HL MANDO ANAND INDIA PRIVATE LIMITED", "ROSENBERGER INTERCONNECT INDIA PRIVATE LIMITED", "HODEK VIBRATION TECHNOLOGIES PVT LT", "RSB TRANSMISSIONS INDIA LIMITED", "HUF INDIA PVT LTD", "RUCHA ENGINEERS PRIVATE LIMITED", "HUTCHINSON INDUSTRIAL RUBBER PRODUC", "S CCI INDIA PRIVATE LIMITED", "HYUNDAI TRANSYS INC", "SAHYADRI INDUSTRIES", "I A I INDUSTRIES LTD", "SAINT - GOBAIN INDIA PRIVATE LIMITE", "I D TECHNOLOGIES", "SAMARTH ENTERPRISES", "I P RINGS LTD", "SAMVARDHANA MOTHERSON INTERNATIONAL", "IAI INDUSTRIES LTD", "SANDEN VIKAS INDIA PRIVATE LIMITED", "ICONIC CASTINGS PRIVATE LIMITED", "SANKAR SEALING SYSTEMS P LTD", "IFB INDUSTRIES LTD", "SANSERA ENGINEERING PVT  LTD", "IGUS (INDIA) PVT LTD", "SAVITA OIL TECHNOLOGIES LTD"
] as const;

export const regions = ['all', 'South', 'West', 'North', 'East'];
export const cities = [
  "all",
  "Mumbai",
  "Noida",
  "Pune",
  "Kolkata",
  "Indore",
  "Thiruvananthapuram",
  "Kozhikode",
  "Kollam",
  "Pathanamthitta",
  "Moga",
  "Nawanshar",
  "Chandigarh",
  "Kochi",
  "Idukki",
  "Kapurthala",
  "Patiala",
  "Kannur",
  "Alappuzha",
  "Sangrur",
  "Hoshiarpur",
  "Bhatinda",
  "Lucknow",
  "Bhopal",
  "Chennai",
  "Surat",
  "Ahmedabad",
  "Jaipur",
  "Coimbatore",
  "Faridabad",
  "Ghaziabad",
  "Patna",
  "Thrissur",
  "Gurdaspur",
  "Malappuram",
  "Jalandhar",
  "Amritsar",
  "Ernakulam",
  "Thiruvananthapuram",
  "Gurgaon",
  "Ludhiana",
  "Bengaluru",
  "Palakkad District"
];
export const allOems = [
  "all",
  "Hyundai",
  "Mahindra",
  "Toyota",
  "Kia",
  "Honda",
  "Maruti Suzuki"
];
export const tmlModels = ['all', 'Altroz', 'Punch', 'Nexon', 'Sierra', 'Harrier', 'Safari'];

/**
 * Type for predefined suppliers
 */
export type PredefinedSupplier = typeof PREDEFINED_SUPPLIERS[number];

/**
 * Get severity color classes based on severity level and event type
 */
export const getSeverityColor = (severity: string, isRisk: boolean): string => {
  if (!isRisk) {
    const colors: Record<OpportunitySeverity, string> = {
      outstanding: 'bg-[#005000] text-white border-[#005000]',
      excellent: 'bg-[#007601] text-white border-[#007601]',
      good: 'bg-[#00a000] text-white border-[#00a000]',
      fair: 'bg-[#a6f601] text-gray-900 border-[#a6f601]'
    };
    return colors[severity as OpportunitySeverity] || '';
  }
  const colors: Record<RiskSeverity, string> = {
    critical: 'bg-[#820401] text-white border-[#820401]',
    high: 'bg-[#DE542C] text-white border-[#DE542C]',
    medium: 'bg-[#EE9A2A] text-white border-[#EE9A2A]',
    low: 'bg-[#E7E34E] text-gray-900 border-[#E7E34E]'
  };
  return colors[severity as RiskSeverity] || '';
};

/**
 * Get border color classes for event cards
 */
export const getBorderColor = (severity: string, isRisk: boolean): string => {
  if (!isRisk) {
    const borders: Record<OpportunitySeverity, string> = {
      outstanding: "border-l-4 border-l-[#005000]",
      excellent: "border-l-4 border-l-[#007601]",
      good: "border-l-4 border-l-[#00a000]",
      fair: "border-l-4 border-l-[#a6f601]"
    };
    return borders[severity as OpportunitySeverity] || "";
  }
  const borders: Record<RiskSeverity, string> = {
    critical: "border-l-4 border-l-[#820401]",
    high: "border-l-4 border-l-[#DE542C]",
    medium: "border-l-4 border-l-[#EE9A2A]",
    low: "border-l-4 border-l-[#E7E34E]"
  };
  return borders[severity as RiskSeverity] || "";
};

/**
 * Calculate time difference and return human-readable format
 */
export const getTimeAgo = (timestamp: string): string => {
  const now = new Date();
  const eventTime = new Date(timestamp);
  const diffInDays = Math.floor((now.getTime() - eventTime.getTime()) / (1000 * 60 * 60 * 24));

  if (diffInDays < 1) return "Today";
  if (diffInDays === 1) return "1 day ago";
  if (diffInDays < 7) return `${diffInDays} days ago`;
  if (diffInDays < 30) return `${Math.floor(diffInDays / 7)} weeks ago`;
  if (diffInDays < 180) {
    const months = Math.floor(diffInDays / 30);
    return months === 0 ? `${Math.floor(diffInDays / 7)} weeks ago` : `${months} months ago`;
  }
  return "6+ months ago";
};

/**
 * Get severity range label for display
 */
export const getSeverityRangeLabel = (severity: string, isRisk: boolean): string => {
  if (isRisk) {
    const riskRanges: Record<string, string> = {
      critical: '85-100',
      high: '82-85',
      medium: '78-82',
      low: '0-78'
    };
    return riskRanges[severity] || severity;
  } else {
    const oppRanges: Record<string, string> = {
      outstanding: '78-100',
      excellent: '75-78',
      good: '68-75',
      fair: '0-68'
    };
    return oppRanges[severity] || severity;
  }
};

/**
 * Extract unique categories from API response
 * @param categories - Array of category objects from API
 * @param limit - Maximum number of categories to return (default: 4)
 */
export const getUniqueCategories = (categories: any[] | undefined, limit: number = 4): string[] => {
  if (!categories || !Array.isArray(categories) || categories.length === 0) {
    return ['Uncategorized'];
  }
  const seen = new Set<string>();
  const unique: string[] = [];
  for (const cat of categories) {
    if (cat && cat.category_name && !seen.has(cat.category_name)) {
      seen.add(cat.category_name);
      unique.push(cat.category_name);
      if (unique.length === limit) break;
    }
  }
  return unique.length > 0 ? unique : ['Uncategorized'];
};

/**
 * Get unique strings from array (for KPIs and suggestions)
 */
export const getUniqueStrings = (arr: string[] | undefined): string[] => {
  if (!arr) return [];
  return Array.from(new Set(arr));
};

/**
 * Get unique QnA objects by question and answer
 */
export const getUniqueQnA = (arr: { question: string; answer: string }[] | undefined) => {
  if (!arr) return [];
  const seen = new Set<string>();
  return arr.filter(qna => {
    const key = `${qna.question}||${qna.answer}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};

/**
 * Extract unique competitor names from API response
 */
export const getUniqueCompetitors = (competitors: any[] | undefined): string[] => {
  if (!competitors || !Array.isArray(competitors) || competitors.length === 0) {
    return [];
  }
  const seen = new Set<string>();
  const unique: string[] = [];
  for (const comp of competitors) {
    if (comp && comp.competitor_name && !seen.has(comp.competitor_name)) {
      seen.add(comp.competitor_name);
      unique.push(comp.competitor_name);
    }
  }
  return unique;
};

/**
 * Get unique suppliers from array (for KPIs and suggestions)
 */
export const getUniqueSuppliers = (suppliers: any[] | undefined): string[] => {
  if (!suppliers || suppliers.length === 0) return [];

  const supplierNames = suppliers
    .map(s => {
      if (typeof s === 'string') return s.trim();
      if (s && typeof s === 'object' && 'supplier_name' in s) {
        return String(s.supplier_name).trim();
      }
      return null;
    })
    .filter((name): name is string => !!name && name.length > 0);

  return Array.from(new Set(supplierNames));
};

/**
 * Get source logo from registry
 */
export const getSourceLogo = (sourceName: string, logoRegistry: Record<string, string>): string | null => {
  return logoRegistry[sourceName] || null;
};

/**
 * Extract available sources with logos from event data
 */
export const getAvailableSources = (
  item: RiskEvent | OpportunityEvent,
  logoRegistry: Record<string, string>
): Array<{ name: string; logo: string; url: string }> => {
  const sources: Array<{ name: string; logo: string; url: string }> = [];

  if (item.primarySource?.source_name) {
    const logo = getSourceLogo(item.primarySource.source_name, logoRegistry);
    if (logo) {
      sources.push({
        name: item.primarySource.source_name,
        logo: logo,
        url: item.newsUrl || '#',
      });
    }
  }

  if (item.otherSources && Array.isArray(item.otherSources)) {
    item.otherSources
      .filter(
        (otherSource) =>
          otherSource &&
          typeof otherSource === 'object' &&
          otherSource.source_name &&
          otherSource.source_url
      )
      .slice(0, 4)
      .forEach((otherSource) => {
        const logo = getSourceLogo(otherSource.source_name, logoRegistry);
        if (logo) {
          sources.push({
            name: otherSource.source_name,
            logo: logo,
            url: otherSource.source_url || '#',
          });
        }
      });
  }

  return sources;
};

export const NO_COMPETITOR_SENTINEL = '__NO_COMPETITOR__';
export const NO_SUPPLIER_SENTINEL = '__NO_SUPPLIER__';
export const NO_CATEGORY_SENTINEL = '__NO_CATEGORY__';

// ✅ Calculate Risk Severity Counts - Moved from EventsPanel.tsx
export const calculateRiskSeverityCounts = (riskEvents: RiskEvent[]) => {
  const counts = { critical: 0, high: 0, medium: 0, low: 0 };
  riskEvents.forEach(event => {
    const severity = event.severity;
    if (severity in counts) {
      counts[severity as RiskSeverity]++;
    }
  });
  return counts;
};

// ✅ Calculate Opportunity Severity Counts - Moved from EventsPanel.tsx
export const calculateOpportunitySeverityCounts = (opportunityEvents: OpportunityEvent[]) => {
  const counts = { outstanding: 0, excellent: 0, good: 0, fair: 0 };
  opportunityEvents.forEach(event => {
    const potential = event.potential;
    if (potential in counts) {
      counts[potential as OpportunitySeverity]++;
    }
  });
  return counts;
};