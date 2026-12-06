import type { MarketplaceVendor } from './types.ts';

/**
 * Eight illustrative vendors spanning all six categories.
 * Marked with an asterisk (*) and explained by the page footnote.
 */
export const SAMPLE_VENDORS: readonly MarketplaceVendor[] = [
  {
    id: 'demo-vendor-solar-1',
    name: {
      en: 'SunBeam Solar Works',
      hi: 'सनबीम सोलर वर्क्स',
    },
    city: {
      en: 'Pune',
      hi: 'पुणे',
    },
    category: 'solar_installer',
    offer: {
      en: 'Rooftop solar panels (10 to 250 kWp) for factory sheds, with bill meter paperwork.',
      hi: 'फ़ैक्ट्री की छत के लिए 10 से 250 kWp सोलर पैनल और नेट-मीटर कागज़ी काम।',
    },
    greenPromise: {
      en: 'Aim: 25–40% less daytime grid power, checked by site visit and audit',
      hi: 'लक्ष्य: दिन की ग्रिड बिजली में 25–40% कमी, साइट जाँच और ऑडिट से पक्का',
    },
    certifications: {
      en: 'Rooftop solar installer listing · Basic electrical safety checklist',
      hi: 'रूफ़टॉप सोलर इंस्टॉलर सूची · बुनियादी बिजली सुरक्षा जाँच सूची',
    },
    tags: [
      { en: 'Saves money', hi: 'पैसे बचाता है' },
      { en: 'Quick to install', hi: 'जल्दी लगता है' },
      { en: 'Local', hi: 'स्थानीय' },
    ],
  },
  {
    id: 'demo-vendor-solar-2',
    name: {
      en: 'Shakti Rooftop Energy',
      hi: 'शक्ति रूफ़टॉप एनर्जी',
    },
    city: {
      en: 'Surat',
      hi: 'सूरत',
    },
    category: 'solar_installer',
    offer: {
      en: 'Solar panels built for metal factory roofs, plus yearly panel cleaning.',
      hi: 'टिन की छत वाली फ़ैक्ट्री के लिए सोलर पैनल और सालाना पैनल सफ़ाई।',
    },
    greenPromise: {
      en: 'Aim: 110–130 units per kWp each month, checked by shade study',
      hi: 'लक्ष्य: हर महीने प्रति kWp 110–130 यूनिट बिजली, छाया जाँच से पक्का',
    },
    certifications: {
      en: 'Electrical contractor record · Roof weight check sheet',
      hi: 'इलेक्ट्रिकल ठेकेदार रिकॉर्ड · छत भार जाँच पत्रक',
    },
    tags: [
      { en: 'Saves money', hi: 'पैसे बचाता है' },
      { en: 'Easy upkeep', hi: 'आसान देखभाल' },
      { en: 'Local', hi: 'स्थानीय' },
    ],
  },
  {
    id: 'demo-vendor-boiler-1',
    name: {
      en: 'AgniMax Clean Boilers',
      hi: 'अग्निमैक्स क्लीन बॉयलर्स',
    },
    city: {
      en: 'Ludhiana',
      hi: 'लुधियाना',
    },
    category: 'efficient_boilers',
    offer: {
      en: 'Fuel-saving steam boilers, steam trap fixes, and hot water return pipes.',
      hi: 'कम ईंधन वाले स्टीम बॉयलर, स्टीम ट्रैप सुधार और गरम पानी वापसी पाइप।',
    },
    greenPromise: {
      en: 'Aim: 15% less coal used, checked by audit',
      hi: 'लक्ष्य: कोयले के इस्तेमाल में 15% कमी, ऑडिट से पक्का',
    },
    certifications: {
      en: 'Boiler workshop record · Steam safety check log',
      hi: 'बॉयलर कार्यशाला रिकॉर्ड · भाप सुरक्षा जाँच लॉग',
    },
    tags: [
      { en: 'Cuts coal bills', hi: 'कोयला खर्च घटाए' },
      { en: 'Checked by audit', hi: 'ऑडिट से जाँच' },
      { en: 'Local', hi: 'स्थानीय' },
    ],
  },
  {
    id: 'demo-vendor-fuel-1',
    name: {
      en: 'Harit Biomass & PNG Fuels',
      hi: 'हरित बायोमास और PNG ईंधन',
    },
    city: {
      en: 'Ahmedabad',
      hi: 'अहमदाबाद',
    },
    category: 'fuel_supplier',
    offer: {
      en: 'Farm-waste fuel briquettes, pellets, and help switching burners to PNG.',
      hi: 'कृषि-अवशेष ब्रिकेट्स, पेलेट्स और बर्नर को PNG पर बदलने में मदद।',
    },
    greenPromise: {
      en: 'Aim: Move away from heavy coal, checked by fuel test and boiler audit',
      hi: 'लक्ष्य: ज़्यादा धुएँ वाले कोयले से हटना, ईंधन जाँच और बॉयलर ऑडिट से पक्का',
    },
    certifications: {
      en: 'Fuel moisture & heat test sheet · Local supply record',
      hi: 'ईंधन नमी और ताप जाँच पत्रक · स्थानीय आपूर्ति रिकॉर्ड',
    },
    tags: [
      { en: 'Cleaner fuel', hi: 'साफ़ ईंधन' },
      { en: 'Steady supply', hi: 'नियमित सप्लाई' },
      { en: 'Local', hi: 'स्थानीय' },
    ],
  },
  {
    id: 'demo-vendor-auditor-1',
    name: {
      en: 'UrjaCheck Energy Auditors',
      hi: 'ऊर्जाचेक एनर्जी ऑडिटर्स',
    },
    city: {
      en: 'Coimbatore',
      hi: 'कोयंबटूर',
    },
    category: 'energy_auditor',
    offer: {
      en: 'Full factory energy checks for motors, air compressors, and steam boilers.',
      hi: 'मोटर, एयर कंप्रेसर और स्टीम बॉयलर के लिए पूरी फ़ैक्ट्री ऊर्जा जाँच।',
    },
    greenPromise: {
      en: 'Aim: Spot wasted power and verify real savings before big spending',
      hi: 'लक्ष्य: बिजली-ईंधन की बर्बादी पकड़ना और बड़े खर्च से पहले असली बचत पक्का करना',
    },
    certifications: {
      en: 'Energy audit practice record · Meter check log',
      hi: 'ऊर्जा ऑडिट संस्था रिकॉर्ड · मीटर जाँच लॉग',
    },
    tags: [
      { en: 'Finds waste', hi: 'बर्बादी पकड़े' },
      { en: 'Low cost', hi: 'कम खर्च' },
      { en: 'Fast visit', hi: 'जल्द विज़िट' },
    ],
  },
  {
    id: 'demo-vendor-auditor-2',
    name: {
      en: 'VayuLine Efficiency Audits',
      hi: 'वायुलाइन दक्षता ऑडिट्स',
    },
    city: {
      en: 'Jaipur',
      hi: 'जयपुर',
    },
    category: 'energy_auditor',
    offer: {
      en: 'Air-leak detection, power bill checks, and furnace heat loss testing.',
      hi: 'हवा रिसाव जाँच, बिजली बिल जाँच और भट्टी की गर्मी नुकसान की जाँच।',
    },
    greenPromise: {
      en: 'Aim: 8–12% less wasted electricity on checked lines, verified by meters',
      hi: 'लक्ष्य: जाँची गई लाइनों में 8–12% कम बिजली बर्बादी, मीटर से पक्का',
    },
    certifications: {
      en: 'Thermal camera checklist · MSME audit report format',
      hi: 'थर्मल कैमरा जाँच सूची · MSME ऑडिट रिपोर्ट प्रारूप',
    },
    tags: [
      { en: 'Saves money', hi: 'पैसे बचाता है' },
      { en: 'Quick check', hi: 'तेज़ जाँच' },
      { en: 'Local', hi: 'स्थानीय' },
    ],
  },
  {
    id: 'demo-vendor-whr-1',
    name: {
      en: 'Tapas Heat Recovery',
      hi: 'तपस हीट रिकवरी',
    },
    city: {
      en: 'Faridabad',
      hi: 'फ़रीदाबाद',
    },
    category: 'waste_heat_recovery',
    offer: {
      en: 'Captures hot exhaust from boilers, dye baths, and generators to pre-heat water.',
      hi: 'बॉयलर, रंगाई टैंक और जनरेटर की बेकार गर्मी से पानी पहले से गरम करता है।',
    },
    greenPromise: {
      en: 'Aim: 10–18% less boiler or generator fuel, checked by heat meters',
      hi: 'लक्ष्य: बॉयलर या जनरेटर ईंधन में 10–18% कमी, तापमान मीटर से पक्का',
    },
    certifications: {
      en: 'Pressure-pipe safety note · Workshop quality checklist',
      hi: 'प्रेशर-पाइप सुरक्षा नोट · कार्यशाला गुणवत्ता जाँच सूची',
    },
    tags: [
      { en: 'Reuses heat', hi: 'गर्मी का फिर उपयोग' },
      { en: 'Saves fuel', hi: 'ईंधन बचाता है' },
      { en: 'Checked by audit', hi: 'ऑडिट से जाँच' },
    ],
  },
  {
    id: 'demo-vendor-tree-1',
    name: {
      en: 'VanMitra Community Trees',
      hi: 'वनमित्र सामुदायिक वृक्ष',
    },
    city: {
      en: 'Nagpur',
      hi: 'नागपुर',
    },
    category: 'tree_partner',
    offer: {
      en: 'Plants local native trees near factory areas with 3 years of watering and care.',
      hi: 'फ़ैक्ट्री क्षेत्रों के पास देशी पेड़ लगाना और 3 साल तक पानी व देखभाल।',
    },
    greenPromise: {
      en: 'Aim: Native trees with photo updates; trees grow slowly alongside fuel cuts',
      hi: 'लक्ष्य: देशी पेड़ और फ़ोटो अपडेट; पेड़ धीरे बढ़ते हैं और ईंधन कटौती के साथ लगाए जाते हैं',
    },
    certifications: {
      en: 'Community nursery record · Local sapling care log',
      hi: 'सामुदायिक नर्सरी रिकॉर्ड · स्थानीय पौधा देखभाल लॉग',
    },
    tags: [
      { en: 'Native trees', hi: 'देशी पेड़' },
      { en: '3-year care', hi: '3 साल देखभाल' },
      { en: 'Local', hi: 'स्थानीय' },
    ],
  },
];
