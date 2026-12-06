import type { VettedMeasure } from './types.ts';

/**
 * Vetted library of practical MSME decarbonisation measures (English & Hindi).
 * Deliberately contains NO savings percentages or payback claims — all numeric
 * scenarios come strictly from deterministic code and the user's own assumptions.
 */
export const VETTED_MEASURES: readonly VettedMeasure[] = [
  // --- ELECTRICITY ---
  {
    id: 'elec_compressed_air_leaks',
    title: {
      en: 'Find and fix compressed-air leaks and lower pressure',
      hi: 'कंप्रेस्ड एयर के रिसाव ठीक करें और प्रेशर कम रखें',
    },
    whatToDo: {
      en: 'Walk the shop floor during a quiet break to listen for hissing air hoses, couplings, and valves, and seal every leak you find. Check your compressor setpoint and lower it to the minimum pressure your machines actually need.',
      hi: 'काम रुकने के शांत समय में शॉप फ़्लोर पर घूमकर हवा के पाइप और वाल्व से सीटी जैसी रिसाव आवाज़ सुनें और उन्हें बंद करें। कंप्रेसर का प्रेशर केवल उतना ही सेट करें जितना मशीनों को सच में चाहिए।',
    },
    appliesWhen: {
      type: 'top_two',
      sources: ['grid_electricity'],
      description: {
        en: 'Grid electricity is one of the top two emission sources.',
        hi: 'ग्रिड बिजली शीर्ष दो उत्सर्जन स्रोतों में से एक है।',
      },
    },
    effort: 'Low',
    costBand: 'Low',
    requiresAudit: false,
    whatIfType: 'percentReduction',
    caution: {
      en: 'Only applies if your factory runs air compressors; never lower pressure below the minimum needed for pneumatic tools.',
      hi: 'यह तभी लागू होता है जब फैक्ट्री में एयर कंप्रेसर हो; प्रेशर को मशीन की न्यूनतम ज़रूरत से नीचे न लाएँ।',
    },
  },
  {
    id: 'elec_vfd_motors',
    title: {
      en: 'Add variable frequency drives on pumps, fans and motors',
      hi: 'पंप, पंखों और मोटरों पर VFD (वेरिएबल फ़्रीक्वेंसी ड्राइव) लगाएँ',
    },
    whatToDo: {
      en: 'Identify pumps, blowers, and exhaust fans that run at full speed even when the plant load changes during a shift. Install variable frequency drives so motor speed matches actual demand instead of throttling valves or dampers.',
      hi: 'ऐसे पंप, ब्लोअर और पंखे पहचानें जो लोड कम होने पर भी पूरी रफ़्तार से चलते रहते हैं। इन पर VFD लगाएँ ताकि मोटर की गति वास्तविक ज़रूरत के हिसाब से चले।',
    },
    appliesWhen: {
      type: 'top_two',
      sources: ['grid_electricity'],
      description: {
        en: 'Grid electricity is one of the top two emission sources.',
        hi: 'ग्रिड बिजली शीर्ष दो उत्सर्जन स्रोतों में से एक है।',
      },
    },
    effort: 'Medium',
    costBand: 'Medium',
    requiresAudit: false,
    whatIfType: 'percentReduction',
    caution: {
      en: 'VFDs help most on variable-load fans and pumps; check motor insulation and cooling with a qualified electrician before retrofitting.',
      hi: 'VFD बदलते लोड वाले पंखों और पंपों पर सबसे ज़्यादा उपयोगी होते हैं; लगाने से पहले योग्य इलेक्ट्रीशियन से मोटर की जाँच कराएँ।',
    },
  },
  {
    id: 'elec_power_factor',
    title: {
      en: 'Power factor correction',
      hi: 'पावर फ़ैक्टर सुधार (कैपेसिटर बैंक)',
    },
    whatToDo: {
      en: 'Check the power factor printed on your monthly DISCOM electricity bill and inspect whether existing capacitor banks are working properly. Service or add automatic power factor correction panels to cut reactive losses and avoid utility penalties.',
      hi: 'अपने मासिक बिजली बिल पर लिखा पावर फ़ैक्टर देखें और जाँचें कि मौजूदा कैपेसिटर बैंक सही काम कर रहे हैं या नहीं। बिजली नुकसान और पेनल्टी से बचने के लिए ऑटोमैटिक पावर फ़ैक्टर पैनल की मरम्मत या स्थापना करें।',
    },
    appliesWhen: {
      type: 'top_two',
      sources: ['grid_electricity'],
      description: {
        en: 'Grid electricity is one of the top two emission sources.',
        hi: 'ग्रिड बिजली शीर्ष दो उत्सर्जन स्रोतों में से एक है।',
      },
    },
    effort: 'Low',
    costBand: 'Low',
    requiresAudit: false,
    whatIfType: 'none',
    caution: {
      en: 'Improves electrical efficiency and lowers bill penalties, though direct kWh carbon reduction depends on internal cable and transformer losses.',
      hi: 'इससे बिजली बिल की पेनल्टी कम होती है, लेकिन सीधी kWh कार्बन बचत आपके केबल और ट्रांसफ़ॉर्मर के नुकसान पर निर्भर करती है।',
    },
  },
  {
    id: 'elec_led_lighting',
    title: {
      en: 'Switch to efficient LED lighting',
      hi: 'ऊर्जा-बचत एलईडी (LED) लाइटिंग अपनाएँ',
    },
    whatToDo: {
      en: 'Replace old tube lights, CFLs, and metal-halide high-bay lamps across work areas, godowns, and yards with industrial LED fixtures. Add simple daylight switches or occupancy sensors in storage zones that stay empty between shifts.',
      hi: 'वर्कशॉप, गोदाम और यार्ड में पुरानी ट्यूबलाइट व हैवी लैंप की जगह इंडस्ट्रियल एलईडी लाइटें लगाएँ। जहाँ शिफ्ट के बीच कम आवाजाही हो, वहाँ डे-लाइट या सेंसर स्विच लगाएँ।',
    },
    appliesWhen: {
      type: 'present',
      sources: ['grid_electricity'],
      description: {
        en: 'Factory uses grid electricity.',
        hi: 'फैक्ट्री में ग्रिड बिजली का उपयोग होता है।',
      },
    },
    effort: 'Low',
    costBand: 'Low',
    requiresAudit: false,
    whatIfType: 'percentReduction',
    caution: {
      en: 'Lighting is usually a modest part of total factory power, so keep your assumed percent reduction realistic.',
      hi: 'फैक्ट्री की कुल बिजली में लाइटिंग का हिस्सा आम तौर पर छोटा होता है, इसलिए अनुमानित कमी को व्यावहारिक रखें।',
    },
  },
  {
    id: 'elec_rooftop_solar',
    title: {
      en: 'Install rooftop solar',
      hi: 'छत पर रूफ़टॉप सोलर लगाएँ',
    },
    whatToDo: {
      en: 'Check your usable, shade-free shed roof area and confirm structural strength and DISCOM net-metering rules in your state. Use the What-If Planner with your own generation estimate to test how much grid electricity solar could offset.',
      hi: 'अपनी फैक्ट्री की बिना छाया वाली छत का क्षेत्रफल, छत की मज़बूती और राज्य के नेट-मीटरिंग नियम जाँचें। व्हाट-इफ़ प्लानर में अपना अनुमान डालकर देखें कि सोलर से कितनी ग्रिड बिजली बदल सकती है।',
    },
    appliesWhen: {
      type: 'top_two',
      sources: ['grid_electricity'],
      description: {
        en: 'Grid electricity is one of the top two emission sources.',
        hi: 'ग्रिड बिजली शीर्ष दो उत्सर्जन स्रोतों में से एक है।',
      },
    },
    effort: 'High',
    costBand: 'High',
    requiresAudit: true,
    whatIfType: 'solar',
    caution: {
      en: 'Requires roof structural check, net-metering approval, and regular panel cleaning; talk to an energy auditor before investing.',
      hi: 'इसके लिए छत की मज़बूती की जाँच, नेट-मीटरिंग मंज़ूरी और पैनल की नियमित सफ़ाई ज़रूरी है; निवेश से पहले ऊर्जा ऑडिटर से सलाह लें।',
    },
  },
  {
    id: 'elec_green_power',
    title: {
      en: 'Ask the electricity company about green power options',
      hi: 'बिजली कंपनी से ग्रीन पावर विकल्पों के बारे में पूछें',
    },
    whatToDo: {
      en: 'Contact your state DISCOM to ask whether a green tariff option is offered for commercial and industrial consumers. For larger HT connections, check if group captive or open-access renewable electricity is permitted in your state.',
      hi: 'अपनी राज्य बिजली कंपनी (DISCOM) से पूछें कि क्या औद्योगिक उपभोक्ताओं के लिए ग्रीन टैरिफ़ उपलब्ध है। बड़े HT कनेक्शन के लिए अपने राज्य में ओपन-एक्सेस या ग्रुप कैप्टिव हरित बिजली के नियम जाँचें।',
    },
    appliesWhen: {
      type: 'top_two',
      sources: ['grid_electricity'],
      description: {
        en: 'Grid electricity is one of the top two emission sources.',
        hi: 'ग्रिड बिजली शीर्ष दो उत्सर्जन स्रोतों में से एक है।',
      },
    },
    effort: 'Low',
    costBand: 'Medium',
    requiresAudit: false,
    whatIfType: 'percentReduction',
    caution: {
      en: 'Availability, minimum contract load, and green tariff premiums vary by state DISCOM; keep official renewable certificates if claiming lower emissions.',
      hi: 'ग्रीन टैरिफ़ की उपलब्धता और अतिरिक्त शुल्क हर राज्य में अलग होते हैं; कम उत्सर्जन दर्शाने के लिए आधिकारिक प्रमाण-पत्र संभालकर रखें।',
    },
  },

  // --- FOUNDRY / FURNACE ---
  {
    id: 'foundry_induction_holding',
    title: {
      en: 'Reduce idle holding time and improve melting practice in induction furnaces',
      hi: 'इंडक्शन भट्ठी में खाली होल्डिंग समय घटाएँ और गलाने का तरीका सुधारें',
    },
    whatToDo: {
      en: 'Keep furnace lids closed during melting, charge clean dry scrap in full batches, and synchronise moulding lines so molten metal is poured promptly without long holding. Track kWh per batch on a simple shift log to spot heat loss early.',
      hi: 'गलाते समय भट्ठी का ढक्कन बंद रखें, साफ़ व सूखा स्क्रैप पूरे बैच में डालें और मोल्डिंग लाइन को समय पर तैयार रखें ताकि पिघला लोहा बेकार न रुका रहे। हर बैच की बिजली खपत लॉगबुक में लिखें।',
    },
    appliesWhen: {
      type: 'top_source_min_share',
      sources: ['grid_electricity'],
      minSharePercent: 50,
      description: {
        en: 'Grid electricity is the largest source (at least 50% of emissions), typical of electric furnaces and heavy power workshops.',
        hi: 'ग्रिड बिजली सबसे बड़ा स्रोत है (कम से कम 50% उत्सर्जन), जो इलेक्ट्रिक भट्ठी और भारी बिजली इकाइयों में सामान्य है।',
      },
    },
    effort: 'Low',
    costBand: 'Low',
    requiresAudit: false,
    whatIfType: 'percentReduction',
    caution: {
      en: 'Applies specifically to units running induction or electric melting furnaces; coordinate pouring schedules safely with foundry supervisors.',
      hi: 'यह विशेष रूप से इंडक्शन या इलेक्ट्रिक मेल्टिंग भट्ठी वाली इकाइयों के लिए है; सुरक्षा नियमों के साथ ढलाई समय तय करें।',
    },
  },
  {
    id: 'foundry_lpg_preheating',
    title: {
      en: 'Insulate and tune burners for LPG preheating',
      hi: 'एलपीजी प्रीहीटिंग के लिए इंसुलेशन करें और बर्नर ट्यून कराएँ',
    },
    whatToDo: {
      en: 'Use properly fitted insulated covers when preheating ladles or baking cores so flame heat stays inside the chamber. Have a technician clean nozzles and adjust the air-fuel ratio so the burner runs with a steady blue flame.',
      hi: 'लैडल गरम करते या कोर बेक करते समय सही फिट वाला इंसुलेटेड ढक्कन लगाएँ ताकि गर्मी बाहर न निकले। तकनीशियन से बर्नर नोज़ल साफ़ कराएँ और नीली लौ के लिए हवा-ईंधन अनुपात सेट कराएँ।',
    },
    appliesWhen: {
      type: 'present',
      sources: ['lpg'],
      description: {
        en: 'Factory uses LPG.',
        hi: 'फैक्ट्री में एलपीजी (LPG) का उपयोग होता है।',
      },
    },
    effort: 'Low',
    costBand: 'Low',
    requiresAudit: false,
    whatIfType: 'percentReduction',
    caution: {
      en: 'Always follow gas safety and ventilation rules when tuning LPG burners.',
      hi: 'एलपीजी बर्नर की ट्यूनिंग करते समय हमेशा गैस सुरक्षा और वेंटिलेशन नियमों का पालन करें।',
    },
  },

  // --- COAL BOILER ---
  {
    id: 'coal_steam_traps_insulation',
    title: {
      en: 'Repair steam traps and insulate pipes',
      hi: 'स्टीम ट्रैप ठीक करें और भाप के पाइप पर इंसुलेशन लगाएँ',
    },
    whatToDo: {
      en: 'Inspect steam headers, flanges, and steam traps for leaks or stuck-open bypasses, and fix faulty traps promptly. Lag all bare hot steam pipes, valves, and boiler surfaces with proper thermal insulation.',
      hi: 'भाप के पाइप, फ़्लैंज और स्टीम ट्रैप की जाँच करके लीक या खुले बायपास तुरंत ठीक कराएँ। सभी खुले गर्म पाइपों, वाल्व और बॉयलर की सतह पर सही थर्मल इंसुलेशन लगवाएँ।',
    },
    appliesWhen: {
      type: 'present',
      sources: ['coal'],
      description: {
        en: 'Factory burns coal.',
        hi: 'फैक्ट्री में कोयले का उपयोग होता है।',
      },
    },
    effort: 'Low',
    costBand: 'Low',
    requiresAudit: false,
    whatIfType: 'percentReduction',
    caution: {
      en: 'Ensure insulation stays dry and sealed, as wet lagging loses effectiveness and can corrode steam pipes.',
      hi: 'ध्यान रखें कि इंसुलेशन सूखा और सील रहे, क्योंकि गीला इंसुलेशन बेअसर हो जाता है और पाइप में ज़ंग लग सकता है।',
    },
  },
  {
    id: 'coal_condensate_recovery',
    title: {
      en: 'Recover condensate',
      hi: 'कंडेनसेट (गर्म भाप का पानी) वापस बॉयलर में लाएँ',
    },
    whatToDo: {
      en: 'Route clean hot condensate returning from dyeing vessels or heat exchangers back to the insulated boiler feedwater tank. Using hot return water reduces the coal needed to raise steam and cuts fresh makeup water treatment.',
      hi: 'डाइंग मशीनों या हीट एक्सचेंजर से लौटने वाले साफ़ गर्म पानी (कंडेनसेट) को इंसुलेटेड फ़ीडवॉटर टैंक में वापस भेजें। इससे भाप बनाने में कम कोयला लगेगा और ताज़े पानी का ट्रीटमेंट भी घटेगा।',
    },
    appliesWhen: {
      type: 'top_two',
      sources: ['coal'],
      description: {
        en: 'Coal is one of the top two emission sources.',
        hi: 'कोयला शीर्ष दो उत्सर्जन स्रोतों में से एक है।',
      },
    },
    effort: 'Medium',
    costBand: 'Medium',
    requiresAudit: false,
    whatIfType: 'percentReduction',
    caution: {
      en: 'Check condensate for dye, oil, or chemical contamination before feeding it back to the boiler.',
      hi: 'कंडेनसेट को बॉयलर में वापस भेजने से पहले जाँच लें कि उसमें रंग, तेल या केमिकल न मिला हो।',
    },
  },
  {
    id: 'coal_economiser',
    title: {
      en: 'Add an economiser',
      hi: 'बॉयलर में इकोनॉमाइज़र लगवाएँ',
    },
    whatToDo: {
      en: 'Have a boiler engineer measure your flue-gas exhaust temperature to see how much waste heat is leaving up the stack. An economiser captures part of that exhaust heat to preheat incoming boiler feedwater before it enters the drum.',
      hi: 'बॉयलर इंजीनियर से चिमनी की फ़्लू गैस का तापमान नपवाएँ ताकि बेकार जा रही गर्मी का पता चले। इकोनॉमाइज़र उस गर्मी से बॉयलर में जाने वाले पानी को पहले ही गरम कर देता है।',
    },
    appliesWhen: {
      type: 'top_two',
      sources: ['coal'],
      description: {
        en: 'Coal is one of the top two emission sources.',
        hi: 'कोयला शीर्ष दो उत्सर्जन स्रोतों में से एक है।',
      },
    },
    effort: 'High',
    costBand: 'High',
    requiresAudit: true,
    whatIfType: 'percentReduction',
    caution: {
      en: 'Needs boiler-specific engineering, draft checks, and soot-cleaning access; talk to an energy auditor before investing.',
      hi: 'इसके लिए बॉयलर इंजीनियरिंग, ड्राफ़्ट जाँच और सफ़ाई की व्यवस्था ज़रूरी है; निवेश से पहले ऊर्जा ऑडिटर से बात करें।',
    },
  },
  {
    id: 'coal_switch_to_png',
    title: {
      en: 'Consider switching to piped natural gas where a pipeline exists',
      hi: 'जहाँ पाइपलाइन उपलब्ध हो, वहाँ कोयले से पाइप्ड गैस (PNG) पर जाने पर विचार करें',
    },
    whatToDo: {
      en: 'Check with your local City Gas Distribution (CGD) utility whether an industrial PNG pipeline serves your industrial area. Obtain a boiler conversion or replacement quote and compare emissions in the Fuel Switch planner using supplier fuel quantities.',
      hi: 'अपने क्षेत्र की सिटी गैस कंपनी (CGD) से पता करें कि क्या औद्योगिक PNG पाइपलाइन उपलब्ध है। बॉयलर बदलाव का कोटेशन लें और सप्लायर की गैस मात्रा के साथ फ़्यूल स्विच प्लानर में तुलना करें।',
    },
    appliesWhen: {
      type: 'top_two',
      sources: ['coal'],
      description: {
        en: 'Coal is one of the top two emission sources.',
        hi: 'कोयला शीर्ष दो उत्सर्जन स्रोतों में से एक है।',
      },
    },
    effort: 'High',
    costBand: 'High',
    requiresAudit: true,
    whatIfType: 'fuelSwitch',
    defaultSwitchTo: 'piped_natural_gas',
    caution: {
      en: 'Both coal and PNG factors here are approximate defaults under review, and fuel prices vary by region; talk to an energy auditor before investing.',
      hi: 'कोयला और PNG दोनों के कारक अभी समीक्षाधीन अनुमान हैं और ईंधन के दाम क्षेत्र के अनुसार बदलते हैं; निवेश से पहले ऊर्जा ऑडिटर से सलाह लें।',
    },
  },

  // --- DIESEL GENERATOR ---
  {
    id: 'diesel_power_quality_scheduling',
    title: {
      en: 'Cut running hours by fixing power quality and scheduling loads',
      hi: 'पावर क्वालिटी सुधारकर और लोड शेड्यूल करके डीजी सेट के घंटे घटाएँ',
    },
    whatToDo: {
      en: 'Log when and why the diesel generator starts each week, and fix recurring voltage or tripping issues that trigger unnecessary DG runs. Shift non-urgent heavy batches to reliable grid hours and turn off idle loads during outages.',
      hi: 'हर हफ़्ते लिखें कि डीज़ल जनरेटर कब और क्यों चला, और बार-बार ट्रिपिंग या वोल्टेज की समस्या ठीक कराएँ। भारी काम बिजली रहने के समय करें और कटौती के दौरान बेकार लोड बंद रखें।',
    },
    appliesWhen: {
      type: 'present',
      sources: ['diesel'],
      description: {
        en: 'Factory uses diesel (such as a backup diesel generator).',
        hi: 'फैक्ट्री में डीज़ल (जैसे बैकअप डीजी सेट) का उपयोग होता है।',
      },
    },
    effort: 'Low',
    costBand: 'Low',
    requiresAudit: false,
    whatIfType: 'percentReduction',
    caution: {
      en: 'Never switch off safety-critical ventilation, cooling, or emergency equipment during grid outages.',
      hi: 'बिजली कटौती के दौरान सुरक्षा, वेंटिलेशन या कूलिंग वाले ज़रूरी उपकरण कभी बंद न करें।',
    },
  },
  {
    id: 'diesel_right_size_maintain',
    title: {
      en: 'Right-size and maintain the generator',
      hi: 'जनरेटर का सही आकार चुनें और नियमित सर्विस कराएँ',
    },
    whatToDo: {
      en: 'Service air filters, fuel injectors, and lube oil on schedule so the engine burns diesel cleanly without heavy smoke. If your DG set routinely runs very lightly loaded, review load balancing or right-sizing before purchasing a replacement.',
      hi: 'एयर फ़िल्टर, फ़्यूल इंजेक्टर और इंजन ऑयल की समय पर सर्विस कराएँ ताकि डीज़ल साफ़ जले। यदि डीजी सेट अक्सर बहुत कम लोड पर चलता है, तो नया खरीदने से पहले सही क्षमता की जाँच कराएँ।',
    },
    appliesWhen: {
      type: 'present',
      sources: ['diesel'],
      description: {
        en: 'Factory uses diesel (such as a backup diesel generator).',
        hi: 'फैक्ट्री में डीज़ल (जैसे बैकअप डीजी सेट) का उपयोग होता है।',
      },
    },
    effort: 'Medium',
    costBand: 'High',
    requiresAudit: true,
    whatIfType: 'percentReduction',
    caution: {
      en: 'Routine servicing is low cost, whereas replacing or re-sizing a DG set is a major capital expense; talk to an energy auditor before investing.',
      hi: 'नियमित सर्विस सस्ती है, लेकिन जनरेटर बदलना बड़ा खर्च है; निवेश से पहले ऊर्जा ऑडिटर से बात करें।',
    },
  },

  // --- LPG ---
  {
    id: 'lpg_switch_to_png',
    title: {
      en: 'Switch to piped natural gas where available',
      hi: 'जहाँ उपलब्ध हो, वहाँ एलपीजी से पाइप्ड गैस (PNG) पर जाएँ',
    },
    whatToDo: {
      en: 'Check whether an industrial PNG line reaches your factory gate so you can replace commercial LPG cylinders on stationary burners. Ask your gas provider for expected monthly SCM usage and compare emissions and fuel cost in the planner.',
      hi: 'जाँचें कि क्या आपके कारखाने के गेट तक औद्योगिक PNG लाइन उपलब्ध है ताकि स्थिर बर्नरों पर एलपीजी सिलेंडर बदले जा सकें। गैस कंपनी से मासिक SCM अनुमान लेकर प्लानर में तुलना करें।',
    },
    appliesWhen: {
      type: 'present',
      sources: ['lpg'],
      description: {
        en: 'Factory uses LPG.',
        hi: 'फैक्ट्री में एलपीजी (LPG) का उपयोग होता है।',
      },
    },
    effort: 'Medium',
    costBand: 'High',
    requiresAudit: true,
    whatIfType: 'fuelSwitch',
    defaultSwitchTo: 'piped_natural_gas',
    caution: {
      en: 'PNG only replaces stationary heating loads (not mobile LPG forklifts), and both LPG and PNG factors are under review; talk to an energy auditor before investing.',
      hi: 'PNG केवल स्थिर हीटिंग के लिए काम आती है (मोबाइल एलपीजी फ़ोर्कलिफ़्ट के लिए नहीं), और दोनों कारक समीक्षाधीन हैं; निवेश से पहले ऊर्जा ऑडिटर से सलाह लें।',
    },
  },
] as const;

export function getMeasureById(id: string): VettedMeasure | undefined {
  return VETTED_MEASURES.find((m) => m.id === id);
}
