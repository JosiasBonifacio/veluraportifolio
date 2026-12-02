import { useTranslation } from "react-i18next";
import brazilFlag from "../assets/flags/pt.svg";
import spainFlag from "../assets/flags/es.png";
import unitedKingdomFlag from "../assets/flags/en.svg";
import i18n, {
  languageStorageKey,
  supportedLanguages,
  type SupportedLanguage,
} from "../i18n";

const languageOptions: {
  code: SupportedLanguage;
  label: string;
  flag: string;
}[] = [
  { code: "en", label: "English", flag: unitedKingdomFlag },
  { code: "pt", label: "Português", flag: brazilFlag },
  { code: "es", label: "Español", flag: spainFlag },
];

export default function LanguageSelector() {
  const { t } = useTranslation();
  const currentLanguage = i18n.resolvedLanguage ?? i18n.language;
  const activeLanguage =
    supportedLanguages.find((language) => language === currentLanguage) ?? "en";

  const selectLanguage = (language: SupportedLanguage) => {
    void i18n.changeLanguage(language);
    window.localStorage.setItem(languageStorageKey, language);
  };

  return (
    <div className="language-selector" role="group" aria-label={t("language.selectorLabel")}>
      {languageOptions.map((option) => (
        <button
          key={option.code}
          type="button"
          className={`language-button${activeLanguage === option.code ? " is-active" : ""}`}
          aria-label={t("language.switchTo", { language: option.label })}
          aria-pressed={activeLanguage === option.code}
          title={t("language.switchTo", { language: option.label })}
          onClick={() => selectLanguage(option.code)}
        >
          <img src={option.flag} alt="" aria-hidden="true" />
        </button>
      ))}
    </div>
  );
}
