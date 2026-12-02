import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import en from "./locales/en.json";
import es from "./locales/es.json";
import pt from "./locales/pt.json";

export const supportedLanguages = ["en", "pt", "es"] as const;
export type SupportedLanguage = (typeof supportedLanguages)[number];
export const languageStorageKey = "velura-language";

function getInitialLanguage(): SupportedLanguage {
  const savedLanguage =
    typeof window === "undefined"
      ? null
      : window.localStorage.getItem(languageStorageKey);

  return supportedLanguages.find((language) => language === savedLanguage) ?? "en";
}

void i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    pt: { translation: pt },
    es: { translation: es },
  },
  lng: getInitialLanguage(),
  fallbackLng: "en",
  supportedLngs: [...supportedLanguages],
  load: "languageOnly",
  interpolation: {
    escapeValue: false,
  },
  react: {
    useSuspense: false,
  },
});

export default i18n;
