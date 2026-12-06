export type ExampleLanguageKey = 'hinglish' | 'hindi' | 'english';

export interface SpeakExampleItem {
  id: string;
  langKey: ExampleLanguageKey;
  text: string;
}

export const TRY_SAYING_EXAMPLES: readonly SpeakExampleItem[] = [
  {
    id: 'hinglish-diesel-bijli',
    langKey: 'hinglish',
    text: 'Is mahine 650 litre diesel aur 14500 unit bijli',
  },
  {
    id: 'hindi-diesel-bijli',
    langKey: 'hindi',
    text: 'इस महीने 650 लीटर डीज़ल और 14500 यूनिट बिजली',
  },
  {
    id: 'english-coal-elec',
    langKey: 'english',
    text: 'November 2026: 18 tonnes coal and 9,000 kWh electricity',
  },
  {
    id: 'hinglish-coal-bijli',
    langKey: 'hinglish',
    text: 'Humne is mahine 3 tonne coal aur 8000 unit bijli use ki',
  },
];
