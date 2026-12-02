import { useEffect, useRef, useState } from "react";
import { Trans, useTranslation } from "react-i18next";
import placeholderImage from "./assets/falta-colocar.svg";
import heroEyeImage from "./assets/hero-eye.png";
import contactEyeImage from "./assets/emerald-eye-moody-light.png";
import contactEyeMobileImage from "./assets/contact-eye-mobile.png";
import LanguageSelector from "./components/LanguageSelector";

type DeviceOrientationConstructor = typeof DeviceOrientationEvent & {
  requestPermission?: () => Promise<"granted" | "denied">;
};
type MotionStatus = "idle" | "enabled" | "unavailable";
type CategoryKey = "web" | "motion" | "threeD" | "digitalArt" | "characters" | "experimental";
type FilterCategory = "all" | CategoryKey;

type Project = {
  id: string;
  category: CategoryKey;
  number: string;
  format: "wide" | "tall" | "square";
};

const categories: FilterCategory[] = [
  "all",
  "web",
  "motion",
  "threeD",
  "digitalArt",
  "characters",
  "experimental",
];
const projects: Project[] = [
  { id: "softSystems", category: "threeD", number: "001", format: "tall" },
  { id: "nocturne", category: "web", number: "002", format: "wide" },
  { id: "afterimage", category: "motion", number: "003", format: "square" },
  { id: "liminal", category: "characters", number: "004", format: "tall" },
  { id: "field", category: "experimental", number: "005", format: "wide" },
  { id: "relic", category: "digitalArt", number: "006", format: "square" },
];

const capabilities = ["web", "motion", "threeD", "digitalArt"] as const;

function Mark() {
  return (
    <svg viewBox="0 0 40 40" aria-hidden="true">
      <path d="M5 7 20 34 35 7M11 7l9 17 9-17" fill="none" stroke="currentColor" strokeWidth="1.2" />
    </svg>
  );
}

function Arrow({ diagonal = false }: { diagonal?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        d={diagonal ? "M5 19 19 5M8 5h11v11" : "M4 12h16m-5-5 5 5-5 5"}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
      />
    </svg>
  );
}

function HeroParticles() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const isMobile = window.matchMedia("(max-width: 800px)").matches;
    const eyeCenterY = isMobile ? 0.43 : 0.48;
    const initialBounds = canvas.getBoundingClientRect();
    const eyeRadius = (isMobile ? 0.42 : Math.min(0.205, 280 / initialBounds.width)) * initialBounds.width + 24;
    const particles = Array.from(
      { length: isMobile ? 56 : 96 },
      () => {
        let x = 0;
        let y = 0;
        let attempts = 0;
        do {
          x = Math.random();
          y = Math.random();
          attempts += 1;
        } while (
          attempts < 100 &&
          Math.hypot(
            x * initialBounds.width - initialBounds.width / 2,
            y * initialBounds.height - eyeCenterY * initialBounds.height,
          ) < eyeRadius
        );
        return {
          x,
          y,
          size: 0.55 + Math.random() * 0.65,
          phase: Math.random() * Math.PI * 2,
          speed: 0.55 + Math.random() * 0.55,
          drift: 12 + Math.random() * 18,
          pulseSpeed: 0.24 + Math.random() * 0.34,
        };
      },
    );
    let width = 0;
    let height = 0;
    let frame = 0;
    let isVisible = !("IntersectionObserver" in window);

    const draw = (time: number) => {
      context.clearRect(0, 0, width, height);
      particles.forEach((particle) => {
        const pulse = reducedMotion ? 0.86 : 0.52 + ((Math.sin(time * particle.pulseSpeed + particle.phase) + 1) / 2) * 0.48;
        const x = particle.x * width + Math.sin(time * particle.speed + particle.phase) * particle.drift;
        const y = particle.y * height + Math.cos(time * particle.speed * 0.8 + particle.phase) * particle.drift;
        const glowRadius = particle.size * 2.3;

        const glow = context.createRadialGradient(x, y, 0, x, y, glowRadius);
        glow.addColorStop(0, `rgba(255, 255, 255, ${pulse * 0.68})`);
        glow.addColorStop(1, "rgba(255, 255, 255, 0)");
        context.fillStyle = glow;
        context.beginPath();
        context.arc(x, y, glowRadius, 0, Math.PI * 2);
        context.fill();

        context.fillStyle = `rgba(255, 255, 255, ${pulse})`;
        context.beginPath();
        context.arc(x, y, particle.size * (0.8 + pulse * 0.15), 0, Math.PI * 2);
        context.fill();
      });
    };

    const animate = (timestamp: number) => {
      draw(timestamp / 1000);
      if (!reducedMotion && isVisible && document.visibilityState === "visible") {
        frame = window.requestAnimationFrame(animate);
      } else {
        frame = 0;
      }
    };
    const syncAnimation = () => {
      if (frame) window.cancelAnimationFrame(frame);
      frame = 0;
      if (isVisible && document.visibilityState === "visible") {
        if (reducedMotion) draw(0);
        else frame = window.requestAnimationFrame(animate);
      }
    };
    const resize = () => {
      const bounds = canvas.getBoundingClientRect();
      const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
      width = bounds.width;
      height = bounds.height;
      canvas.width = Math.round(width * pixelRatio);
      canvas.height = Math.round(height * pixelRatio);
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
      if (reducedMotion) draw(0);
    };
    const observer = "IntersectionObserver" in window
      ? new IntersectionObserver(([entry]) => {
          isVisible = entry.isIntersecting;
          syncAnimation();
        })
      : null;

    resize();
    observer?.observe(canvas);
    syncAnimation();
    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", syncAnimation);

    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      observer?.disconnect();
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", syncAnimation);
    };
  }, []);

  return <canvas ref={canvasRef} className="hero-particles" aria-hidden="true" />;
}

export default function App() {
  const { t, i18n } = useTranslation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeCategory, setActiveCategory] = useState<FilterCategory>("all");
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [progress, setProgress] = useState(0);
  const [motionStatus, setMotionStatus] = useState<MotionStatus>("idle");
  const heroRef = useRef<HTMLElement>(null);
  const language = i18n.resolvedLanguage ?? i18n.language;

  useEffect(() => {
    document.documentElement.lang = language;
    document.title = t("page.title");

    const description = t("page.description");
    document
      .querySelector<HTMLMetaElement>('meta[name="description"]')
      ?.setAttribute("content", description);
    document
      .querySelector<HTMLMetaElement>('meta[property="og:description"]')
      ?.setAttribute("content", description);
  }, [language, t]);

  useEffect(() => {
    const update = () => {
      const range = document.documentElement.scrollHeight - window.innerHeight;
      setProgress(range > 0 ? window.scrollY / range : 0);
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);

  useEffect(() => {
    const arrivingWords = document.querySelectorAll(".scroll-arrive");
    if (!("IntersectionObserver" in window)) {
      arrivingWords.forEach((word) => word.classList.add("is-visible"));
      return;
    }

    const observer = new IntersectionObserver(
      (entries, currentObserver) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-visible");
          currentObserver.unobserve(entry.target);
        });
      },
      { threshold: 0.35, rootMargin: "0px 0px -10% 0px" },
    );

    arrivingWords.forEach((word) => observer.observe(word));
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    document.body.classList.toggle("is-locked", menuOpen || Boolean(selectedProject));
    return () => document.body.classList.remove("is-locked");
  }, [menuOpen, selectedProject]);

  useEffect(() => {
    if (motionStatus !== "enabled") return;

    let initialBeta: number | null = null;
    let initialGamma: number | null = null;
    const handleOrientation = (event: DeviceOrientationEvent) => {
      if (event.beta === null || event.gamma === null || !heroRef.current) return;
      if (initialBeta === null || initialGamma === null) {
        initialBeta = event.beta;
        initialGamma = event.gamma;
      }

      const x = Math.max(-1, Math.min(1, (event.gamma - initialGamma) / 30));
      const y = Math.max(-1, Math.min(1, (event.beta - initialBeta) / 30));
      heroRef.current.style.setProperty("--mx", x.toFixed(3));
      heroRef.current.style.setProperty("--my", y.toFixed(3));
    };

    window.addEventListener("deviceorientation", handleOrientation);
    return () => window.removeEventListener("deviceorientation", handleOrientation);
  }, [motionStatus]);

  const enableMotion = async () => {
    if (!("DeviceOrientationEvent" in window)) {
      setMotionStatus("unavailable");
      return;
    }

    const orientationConstructor = window.DeviceOrientationEvent as DeviceOrientationConstructor;
    if (typeof orientationConstructor.requestPermission === "function") {
      try {
        const permission = await orientationConstructor.requestPermission();
        if (permission !== "granted") {
          setMotionStatus("unavailable");
          return;
        }
      } catch {
        setMotionStatus("unavailable");
        return;
      }
    }

    setMotionStatus("enabled");
  };

  const onPointerMove = (event: React.PointerEvent<HTMLElement>) => {
    if (!heroRef.current || motionStatus === "enabled") return;
    const x = (event.clientX / window.innerWidth - 0.5) * 2;
    const y = (event.clientY / window.innerHeight - 0.5) * 2;
    heroRef.current.style.setProperty("--mx", x.toFixed(3));
    heroRef.current.style.setProperty("--my", y.toFixed(3));
  };

  const visibleProjects =
    activeCategory === "all"
      ? projects
      : projects.filter((project) => project.category === activeCategory);

  const navigationItems = [
    ["01", t("navigation.home"), "#top"],
    ["02", t("navigation.work"), "#work"],
    ["03", t("navigation.studio"), "#studio"],
    ["04", t("navigation.capabilities"), "#capabilities"],
    ["05", t("navigation.contact"), "#contact"],
  ];

  return (
    <main>
      <div className="grain" aria-hidden="true" />
      <div className="progress" style={{ transform: `scaleX(${progress})` }} />

      <header className="site-header">
        <a className="brand" href="#top" aria-label={t("brand.homeLabel")}>
          <span className="brand-mark"><Mark /></span>
          <span>VELURA<sup>®</sup></span>
        </a>
        <span className="header-note">
          {t("header.note")}<br />{t("header.location")}
        </span>
        <div className="header-actions">
          <LanguageSelector />
          <button className="menu-trigger" onClick={() => setMenuOpen(true)}>
            <span>{t("header.explore")}</span><i />
          </button>
        </div>
      </header>

      <div className={`menu-overlay ${menuOpen ? "is-open" : ""}`} aria-hidden={!menuOpen}>
        <div className="menu-top">
          <span>{t("navigation.index")}</span>
          <button onClick={() => setMenuOpen(false)}>
            {t("navigation.close")} <span>×</span>
          </button>
        </div>
        <nav aria-label={t("navigation.ariaLabel")}>
          {navigationItems.map(([number, label, href]) => (
            <a href={href} key={number} onClick={() => setMenuOpen(false)}>
              <sup>{number}</sup><span>{label}</span><Arrow diagonal />
            </a>
          ))}
        </nav>
        <div className="menu-foot">
          <span>{t("navigation.location")}</span>
          <span>Instagram&nbsp;&nbsp; Are.na&nbsp;&nbsp; Behance</span>
        </div>
      </div>

      <section id="top" className="hero" ref={heroRef} onPointerMove={onPointerMove}>
        <HeroParticles />
        <div className="hero-image-wrap">
          <img src={heroEyeImage} alt={t("hero.eyeAlt")} />
        </div>
        <div className="hero-copy">
          <p>
            <span>{t("hero.creativeDirection")}</span>
            <span>{t("hero.digitalMatter")}</span>
            <span>{t("hero.motionCode")}</span>
          </p>
          <h1 aria-label="VELURA">
            {"VELURA".split("").map((letter, index) => (
              <span key={index} style={{ "--i": index } as React.CSSProperties}>{letter}</span>
            ))}
          </h1>
          <div className="hero-bottom">
            <p>{t("hero.statementLeftFirst")}<br />{t("hero.statementLeftSecond")}</p>
            <p>{t("hero.statementRightFirst")}<br />{t("hero.statementRightSecond")}</p>
          </div>
        </div>
        <button
          type="button"
          className="motion-toggle"
          onClick={enableMotion}
          disabled={motionStatus !== "idle"}
          aria-live="polite"
        >
          {motionStatus === "enabled"
            ? t("hero.motionEnabled")
            : motionStatus === "unavailable"
              ? t("hero.motionUnavailable")
              : t("hero.motionEnable")}
        </button>
        <a className="scroll-cue" href="#manifesto">
          <span>{t("hero.enterField")}</span>
          <i><Arrow /></i>
        </a>
      </section>

      <section id="manifesto" className="manifesto">
        <div className="section-label">
          <span>01</span><span>{t("sectionLabels.position")}</span><span>{t("sectionLabels.studioMark")}</span>
        </div>
        <p className="manifesto-kicker">
          {t("manifesto.kickerFirst")}<br />{t("manifesto.kickerSecond")}
        </p>
        <h2>
          <Trans i18nKey="manifesto.statement" components={{ em: <em className="scroll-arrive from-left" /> }} />
        </h2>
        <div className="manifesto-aside">
          <span className="round-mark"><Mark /></span>
          <p>{t("manifesto.aside")}</p>
        </div>
      </section>

      <section className="portal" aria-label={t("portal.ariaLabel")}>
        <div className="portal-sticky">
          <div className="portal-frame">
            <img className="image-placeholder" src={placeholderImage} alt={t("hero.artworkAlt")} />
          </div>
          <p>{t("portal.statementFirst")}<br />{t("portal.statementSecond")}</p>
          <span>{t("portal.scrollCue")}</span>
        </div>
      </section>

      <section id="work" className="work">
        <div className="section-label light">
          <span>02</span><span>{t("sectionLabels.selectedWork")}</span><span>{t("sectionLabels.workPeriod")}</span>
        </div>
        <div className="work-heading">
          <h2>{t("work.headingFirst")}<br /><em className="scroll-arrive from-right">{t("work.headingSecond")}</em></h2>
          <p>{t("work.description")}</p>
        </div>
        <div className="filters" role="group" aria-label={t("work.filtersLabel")}>
          {categories.map((category) => {
            const count =
              category === "all"
                ? projects.length
                : projects.filter((project) => project.category === category).length;

            return (
              <button
                key={category}
                className={activeCategory === category ? "active" : ""}
                aria-pressed={activeCategory === category}
                onClick={() => setActiveCategory(category)}
              >
                {t(`categories.${category}`)}<sup>{count}</sup>
              </button>
            );
          })}
        </div>
        <div className="project-grid">
          {visibleProjects.map((project) => (
            <button
              className={`project-card ${project.format}`}
              key={project.id}
              onClick={() => setSelectedProject(project)}
              aria-label={t("work.openProject", { title: t(`projects.${project.id}.title`) })}
            >
              <div className="project-visual">
                <img className="image-placeholder" src={placeholderImage} alt="" />
                <div className="visual-noise" />
                <span className="view-project">
                  {t("work.viewProject")} <Arrow diagonal />
                </span>
              </div>
              <div className="project-meta">
                <span>{project.number}</span>
                <h3>{t(`projects.${project.id}.title`)}</h3>
                <span>{t(`categories.${project.category}`)}</span>
              </div>
            </button>
          ))}
        </div>
      </section>

      <section className="feature">
        <div className="feature-media">
          <img className="image-placeholder" src={placeholderImage} alt={t("feature.artworkAlt")} />
          <div className="feature-scan" />
          <button aria-label={t("feature.playAriaLabel")}>
            <span>▶</span> {t("feature.play")}
          </button>
        </div>
        <div className="feature-copy">
          <span>{t("feature.label")}</span>
          <h2>{t("feature.titleFirst")}<br />{t("feature.titleSecond")}</h2>
          <div>
            <p>{t("feature.description")}</p>
            <p>{t("feature.credits")}<br />{t("feature.year")}</p>
          </div>
        </div>
      </section>

      <section id="studio" className="studio">
        <div className="section-label">
          <span>03</span><span>{t("sectionLabels.studio")}</span><span>{t("sectionLabels.studioMeta")}</span>
        </div>
        <div className="studio-title">
          <span>{t("studio.introFirst")}</span>
          <h2>{t("studio.title")}</h2>
          <span>{t("studio.introLast")}</span>
        </div>
        <div className="studio-composition">
          <div className="studio-image">
            <img className="image-placeholder" src={placeholderImage} alt={t("hero.artworkAlt")} />
          </div>
          <p>{t("studio.description")}</p>
          <blockquote>{t("studio.quote")}</blockquote>
        </div>
      </section>

      <section id="capabilities" className="capabilities">
        <div className="section-label light">
          <span>04</span><span>{t("sectionLabels.capabilities")}</span><span>{t("sectionLabels.capabilitiesMeta")}</span>
        </div>
        <p className="cap-intro">{t("capabilities.intro")}</p>
        <div className="cap-list">
          {capabilities.map((capability, index) => (
            <div className="cap-row" key={capability}>
              <span>{String(index + 1).padStart(2, "0")}</span>
              <h3>{t(`capabilities.${capability}.title`)}</h3>
              <p>{t(`capabilities.${capability}.description`)}</p>
              <i><Arrow diagonal /></i>
            </div>
          ))}
        </div>
      </section>

      <section className="process">
        <div className="section-label">
          <span>05</span><span>{t("sectionLabels.process")}</span><span>{t("sectionLabels.processMeta")}</span>
        </div>
        <h2>
          {t("process.think")}<br />
          <span className="scroll-arrive from-left">{t("process.disturb")}</span><br />
          {t("process.refine")}
        </h2>
        <div className="process-notes">
          <p><sup>01</sup>{t("process.stepOne")}</p>
          <p><sup>02</sup>{t("process.stepTwo")}</p>
          <p><sup>03</sup>{t("process.stepThree")}</p>
        </div>
      </section>

      <section id="contact" className="contact">
        <picture className="contact-eye">
          <source media="(max-width: 800px)" srcSet={contactEyeMobileImage} />
          <img src={contactEyeImage} alt="" aria-hidden="true" />
        </picture>
        <span className="eyebrow">{t("contact.eyebrow")}</span>
        <h2><span>{t("contact.titleFirst")}</span><em>{t("contact.titleSecond")}</em></h2>
        <a href="mailto:studio@velura.design" aria-label={t("contact.emailLabel")}>
          studio@velura.design <Arrow diagonal />
        </a>
        <div className="contact-foot">
          <span>{t("contact.availability")}</span><span>{t("contact.socials")}</span>
        </div>
      </section>

      <footer>
        <a className="brand" href="#top" aria-label={t("brand.homeLabel")}>
          <span className="brand-mark"><Mark /></span>
          <span>VELURA<sup>®</sup></span>
        </a>
        <p>{t("footer.descriptionFirst")}<br />{t("footer.descriptionSecond")}</p>
        <p>{t("footer.copyright")}<br />{t("footer.imageNote")}</p>
        <a href="#top">{t("footer.backToTop")} ↑</a>
      </footer>

      {selectedProject && (
        <div
          className="project-modal"
          role="dialog"
          aria-modal="true"
          aria-label={t(`projects.${selectedProject.id}.title`)}
        >
          <button className="modal-close" onClick={() => setSelectedProject(null)}>
            {t("modal.close")} <span>×</span>
          </button>
          <div className="modal-visual">
            <img className="image-placeholder" src={placeholderImage} alt="" />
            <div className="visual-noise" />
          </div>
          <div className="modal-copy">
            <span>
              {selectedProject.number} / {t(`categories.${selectedProject.category}`)}
            </span>
            <h2>{t(`projects.${selectedProject.id}.title`)}</h2>
            <p>{t(`projects.${selectedProject.id}.description`)}</p>
            <p className="modal-note">
              {t("modal.projectStudy")}<br />{t("modal.readyForImagery")}
            </p>
          </div>
        </div>
      )}
    </main>
  );
}
