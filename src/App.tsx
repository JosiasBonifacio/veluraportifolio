import { useEffect, useRef, useState } from "react";
import { Trans, useTranslation } from "react-i18next";
import * as THREE from "three";
import heroEyeImage from "./assets/hero-eye.png";
import contactEyeImage from "./assets/emerald-eye-moody-light.png";
import contactEyeMobileImage from "./assets/contact-eye-mobile.png";
import LanguageSelector from "./components/LanguageSelector";

type DeviceOrientationConstructor = typeof DeviceOrientationEvent & {
  requestPermission?: () => Promise<"granted" | "denied">;
};
type MotionStatus = "idle" | "enabled" | "unavailable";
const showcaseScenes = ["girar", "provar", "restaurar", "montar", "servir"] as const;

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
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const isMobile = window.matchMedia("(max-width: 800px)").matches;
    const eyeCenterY = isMobile ? 0.43 : 0.48;
    const initialBounds = container.getBoundingClientRect();
    const eyeRadius = (isMobile ? 0.42 : Math.min(0.205, 280 / initialBounds.width)) * initialBounds.width + 24;
    const createScreenPosition = () => {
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
      return { x, y };
    };
    const particles = Array.from(
      { length: isMobile ? 250 : 500 },
      () => ({
        ...createScreenPosition(),
        z: -(100 + Math.random() * 900),
        size: 0.5 + Math.random() * 0.175,
        phase: Math.random() * Math.PI * 2,
        speed: 0.35 + Math.random() * 0.8,
        drift: 0.15 + Math.random() * 0.8,
        pulseSpeed: 0.24 + Math.random() * 0.34,
        brightness: 0.55 + Math.random() * 1.1,
        forwardSpeed: 12 + Math.random() * 34,
      }),
    );
    let width = initialBounds.width;
    let height = initialBounds.height;
    let frame = 0;
    let isVisible = !("IntersectionObserver" in window);
    let previousTimestamp = 0;
    let pointerX = 0;
    let pointerY = 0;
    let targetPointerX = 0;
    let targetPointerY = 0;
    const fov = 60;
    const fieldOfViewScale = 2 * Math.tan(THREE.MathUtils.degToRad(fov / 2));
    const hero = container.parentElement;

    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.domElement.className = "hero-particles-canvas";
    renderer.setClearColor(0x000000, 0);
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(fov, width / height, 0.1, 1200);
    camera.lookAt(0, 0, -1);

    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(particles.length * 3);
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute(
      "aSize",
      new THREE.Float32BufferAttribute(particles.map((particle) => particle.size), 1),
    );
    geometry.setAttribute(
      "aPhase",
      new THREE.Float32BufferAttribute(particles.map((particle) => particle.phase), 1),
    );
    geometry.setAttribute(
      "aSpeed",
      new THREE.Float32BufferAttribute(particles.map((particle) => particle.speed), 1),
    );
    geometry.setAttribute(
      "aDrift",
      new THREE.Float32BufferAttribute(particles.map((particle) => particle.drift), 1),
    );
    geometry.setAttribute(
      "aPulseSpeed",
      new THREE.Float32BufferAttribute(particles.map((particle) => particle.pulseSpeed), 1),
    );
    geometry.setAttribute(
      "aBrightness",
      new THREE.Float32BufferAttribute(particles.map((particle) => particle.brightness), 1),
    );

    const material = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uViewportHeight: { value: height },
        uPixelRatio: { value: 1 },
        uReducedMotion: { value: reducedMotion ? 1 : 0 },
        uEyeCenter: { value: new THREE.Vector2(width / 2, height * (1 - eyeCenterY)) },
        uEyeRadius: { value: eyeRadius + 16 },
      },
      vertexShader: `
        attribute float aSize;
        attribute float aPhase;
        attribute float aSpeed;
        attribute float aDrift;
        attribute float aPulseSpeed;
        attribute float aBrightness;
        uniform float uTime;
        uniform float uViewportHeight;
        uniform float uPixelRatio;
        uniform float uReducedMotion;
        varying float vPulse;
        varying float vBrightness;

        void main() {
          float pulse = uReducedMotion > 0.5
            ? 0.86
            : 0.52 + ((sin(uTime * aPulseSpeed + aPhase) + 1.0) * 0.5) * 0.48;
          vec3 pointPosition = position;
          if (uReducedMotion < 0.5) {
            pointPosition.x += sin(uTime * aSpeed + aPhase) * aDrift;
            pointPosition.y += cos(uTime * aSpeed * 0.8 + aPhase) * aDrift;
          }
          vec4 viewPosition = modelViewMatrix * vec4(pointPosition, 1.0);
          gl_Position = projectionMatrix * viewPosition;
          float perspectiveSize = aSize * uViewportHeight / max(1.0, -viewPosition.z * 1.1547);
          gl_PointSize = clamp(perspectiveSize * (0.8 + pulse * 0.15) * uPixelRatio, 1.0, 36.0);
          vPulse = pulse;
          vBrightness = aBrightness;
        }
      `,
      fragmentShader: `
        varying float vPulse;
        varying float vBrightness;
        uniform vec2 uEyeCenter;
        uniform float uEyeRadius;

        void main() {
          if (distance(gl_FragCoord.xy, uEyeCenter) < uEyeRadius) discard;
          float distanceFromCenter = length(gl_PointCoord - vec2(0.5)) * 2.0;
          float glow = exp(-distanceFromCenter * distanceFromCenter * 5.5);
          float core = exp(-distanceFromCenter * distanceFromCenter * 42.0);
          float alpha = min(1.0, glow * 0.55 + core * 0.85) * vPulse * vBrightness;
          vec3 color = mix(vec3(0.78, 0.84, 1.0), vec3(1.0), core);
          gl_FragColor = vec4(color, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: THREE.AdditiveBlending,
    });
    const points = new THREE.Points(geometry, material);
    points.frustumCulled = false;
    points.renderOrder = 1;
    scene.add(points);

    const meteors = Array.from({ length: 3 }, () => {
      const baseY = Math.random() < 0.5
        ? 0.055 + Math.random() * 0.055
        : 0.89 + Math.random() * 0.055;
      return {
        x: Math.random() * 1.2 - 0.1,
        y: baseY,
        baseY,
        z: -(250 + Math.random() * 700),
        direction: Math.random() < 0.5 ? -1 : 1,
        directionY: (Math.random() - 0.5) * 0.035,
        speed: 0.18 + Math.random() * 0.14,
        length: 9 + Math.random() * 8,
        brightness: 0.45 + Math.random() * 0.4,
      };
    });
    const meteorGeometry = new THREE.BufferGeometry();
    meteorGeometry.setAttribute(
      "position",
      new THREE.BufferAttribute(new Float32Array(meteors.length * 3), 3),
    );
    meteorGeometry.setAttribute(
      "aLength",
      new THREE.Float32BufferAttribute(
        meteors.map((meteor) => (meteor.length * -meteor.z * fieldOfViewScale) / height),
        1,
      ),
    );
    meteorGeometry.setAttribute(
      "aDirection",
      new THREE.Float32BufferAttribute(
        meteors.flatMap((meteor) => [meteor.direction, -meteor.directionY]),
        2,
      ),
    );
    meteorGeometry.setAttribute(
      "aBrightness",
      new THREE.Float32BufferAttribute(meteors.map((meteor) => meteor.brightness), 1),
    );
    const meteorSizeAttribute = meteorGeometry.getAttribute("aLength");
    const meteorMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uViewportHeight: { value: height },
        uPixelRatio: { value: 1 },
        uEyeCenter: { value: new THREE.Vector2(width / 2, height * (1 - eyeCenterY)) },
        uEyeRadius: { value: eyeRadius + 16 },
      },
      vertexShader: `
        attribute float aLength;
        attribute vec2 aDirection;
        attribute float aBrightness;
        uniform float uViewportHeight;
        uniform float uPixelRatio;
        varying vec2 vDirection;
        varying float vBrightness;

        void main() {
          vec4 viewPosition = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * viewPosition;
          float perspectiveSize = aLength * uViewportHeight / max(1.0, -viewPosition.z * 1.1547);
          gl_PointSize = clamp(perspectiveSize * uPixelRatio, 6.0, 40.0);
          vDirection = aDirection;
          vBrightness = aBrightness;
        }
      `,
      fragmentShader: `
        uniform vec2 uEyeCenter;
        uniform float uEyeRadius;
        varying vec2 vDirection;
        varying float vBrightness;

        void main() {
          if (distance(gl_FragCoord.xy, uEyeCenter) < uEyeRadius) discard;
          vec2 uv = gl_PointCoord * 2.0 - 1.0;
          vec2 direction = normalize(vDirection);
          float along = dot(uv, direction);
          float across = abs(dot(uv, vec2(-direction.y, direction.x)));
          float trail = (1.0 - smoothstep(0.055, 0.18, across))
            * smoothstep(-1.0, -0.72, along)
            * (1.0 - smoothstep(0.22, 1.0, along));
          float head = exp(-((along - 0.2) * (along - 0.2) * 55.0 + across * across * 90.0));
          float alpha = min(1.0, trail * 0.62 + head * 0.9) * vBrightness;
          gl_FragColor = vec4(vec3(0.86, 0.93, 1.0), alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: THREE.AdditiveBlending,
    });
    const meteorPoints = new THREE.Points(meteorGeometry, meteorMaterial);
    meteorPoints.frustumCulled = false;
    meteorPoints.renderOrder = 2;
    scene.add(meteorPoints);

    const updateStarPosition = (index: number) => {
      const particle = particles[index];
      const distance = -particle.z;
      const halfHeight = distance * Math.tan(THREE.MathUtils.degToRad(fov / 2));
      const halfWidth = halfHeight * (width / height);
      geometry.attributes.position.setXYZ(
        index,
        (particle.x * 2 - 1) * halfWidth,
        (1 - particle.y * 2) * halfHeight,
        particle.z,
      );
    };
    const updateMeteorPositions = (delta: number) => {
      meteors.forEach((meteor, index) => {
        meteor.x += meteor.direction * meteor.speed * delta;
        meteor.y += meteor.directionY * meteor.speed * delta;
        if (meteor.direction > 0 && meteor.x > 1.12) {
          meteor.x = -0.12;
          meteor.y = meteor.baseY;
        }
        if (meteor.direction < 0 && meteor.x < -0.12) {
          meteor.x = 1.12;
          meteor.y = meteor.baseY;
        }

        const distance = -meteor.z;
        const halfHeight = distance * Math.tan(THREE.MathUtils.degToRad(fov / 2));
        const halfWidth = halfHeight * (width / height);
        meteorGeometry.attributes.position.setXYZ(
          index,
          (meteor.x * 2 - 1) * halfWidth,
          (1 - meteor.y * 2) * halfHeight,
          meteor.z,
        );
      });
      meteorGeometry.attributes.position.needsUpdate = true;
    };
    const resetStar = (particle: (typeof particles)[number]) => {
      const screenPosition = createScreenPosition();
      particle.x = screenPosition.x;
      particle.y = screenPosition.y;
      particle.z = -(850 + Math.random() * 300);
    };

    const animate = (timestamp: number) => {
      const time = timestamp / 1000;
      const delta = previousTimestamp === 0 ? 0 : Math.min((timestamp - previousTimestamp) / 1000, 0.05);
      previousTimestamp = timestamp;

      pointerX += (targetPointerX - pointerX) * 0.035;
      pointerY += (targetPointerY - pointerY) * 0.035;
      camera.position.x = pointerX * 8 + Math.sin(time * 0.18) * 1.5;
      camera.position.y = -pointerY * 5 + Math.cos(time * 0.14) * 1.1;
      camera.lookAt(camera.position.x, camera.position.y, -1);

      particles.forEach((particle, index) => {
        particle.z += particle.forwardSpeed * delta;
        if (particle.z > -32) resetStar(particle);
        updateStarPosition(index);
      });
      geometry.attributes.position.needsUpdate = true;
      updateMeteorPositions(delta);
      material.uniforms.uTime.value = time;
      renderer.render(scene, camera);
      if (!reducedMotion && isVisible && document.visibilityState === "visible") {
        frame = window.requestAnimationFrame(animate);
      } else {
        frame = 0;
      }
    };
    const syncAnimation = () => {
      if (frame) window.cancelAnimationFrame(frame);
      frame = 0;
      previousTimestamp = 0;
      if (isVisible && document.visibilityState === "visible") {
        if (reducedMotion) {
          material.uniforms.uTime.value = 0;
          renderer.render(scene, camera);
        }
        else frame = window.requestAnimationFrame(animate);
      }
    };
    const resize = () => {
      const bounds = container.getBoundingClientRect();
      const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
      width = bounds.width;
      height = bounds.height;
      renderer.setPixelRatio(pixelRatio);
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      particles.forEach((_particle, index) => updateStarPosition(index));
      geometry.attributes.position.needsUpdate = true;
      updateMeteorPositions(0);
      meteors.forEach((meteor, index) => {
        meteorSizeAttribute.setX(index, (meteor.length * -meteor.z * fieldOfViewScale) / height);
      });
      meteorSizeAttribute.needsUpdate = true;
      material.uniforms.uPixelRatio.value = pixelRatio;
      material.uniforms.uViewportHeight.value = height;
      meteorMaterial.uniforms.uPixelRatio.value = pixelRatio;
      meteorMaterial.uniforms.uViewportHeight.value = height;
      const currentEyeRadius = (isMobile ? 0.42 : Math.min(0.205, 280 / width)) * width + 24;
      const eyeCenter = new THREE.Vector2(width * pixelRatio / 2, height * (1 - eyeCenterY) * pixelRatio);
      material.uniforms.uEyeCenter.value.copy(eyeCenter);
      material.uniforms.uEyeRadius.value = (currentEyeRadius + 16) * pixelRatio;
      meteorMaterial.uniforms.uEyeCenter.value.copy(eyeCenter);
      meteorMaterial.uniforms.uEyeRadius.value = (currentEyeRadius + 16) * pixelRatio;
      if (reducedMotion) {
        material.uniforms.uTime.value = 0;
        renderer.render(scene, camera);
      }
    };
    const observer = "IntersectionObserver" in window
      ? new IntersectionObserver(([entry]) => {
          isVisible = entry.isIntersecting;
          syncAnimation();
        })
      : null;
    const handlePointerMove = (event: PointerEvent) => {
      targetPointerX = Math.max(-1, Math.min(1, (event.clientX / window.innerWidth - 0.5) * 2));
      targetPointerY = Math.max(-1, Math.min(1, (event.clientY / window.innerHeight - 0.5) * 2));
    };

    resize();
    observer?.observe(container);
    syncAnimation();
    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", syncAnimation);
    hero?.addEventListener("pointermove", handlePointerMove);

    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      observer?.disconnect();
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", syncAnimation);
      hero?.removeEventListener("pointermove", handlePointerMove);
      geometry.dispose();
      material.dispose();
      meteorGeometry.dispose();
      meteorMaterial.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  return <div ref={containerRef} className="hero-particles" aria-hidden="true" />;
}

export default function App() {
  const { t, i18n } = useTranslation();
  const [menuOpen, setMenuOpen] = useState(false);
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
    document.body.classList.toggle("is-locked", menuOpen);
    return () => document.body.classList.remove("is-locked");
  }, [menuOpen]);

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

  const navigationItems = [
    ["01", t("navigation.home"), "#top"],
    ["02", t("navigation.work"), "#girar"],
    ["03", t("navigation.studio"), "#montar"],
    ["04", t("navigation.capabilities"), "#servir"],
    ["05", t("navigation.contact"), "#contact"],
  ];

  return (
    <main>
      <div className="grain" aria-hidden="true" />
      <div className="progress" style={{ transform: `scaleX(${progress})` }} />

      <header className="site-header">
        <a className="brand" href="#top" aria-label={t("brand.homeLabel")}>
          <span className="brand-mark"><Mark /></span>
          <span>Monllue<sup>®</sup></span>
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
          <h1 aria-label="Monllue">
            {"Monllue".split("").map((letter, index) => (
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

      <div className="showcase" aria-label={t("showcase.ariaLabel")}>
        {showcaseScenes.map((scene, index) => (
          <section
            id={scene}
            className={`showcase-section showcase-${scene}`}
            key={scene}
            aria-labelledby={`${scene}-heading`}
          >
            <div className="showcase-stage">
              <div className="showcase-copy">
                <span className="showcase-index">{["I", "II", "III", "IV", "V"][index]}</span>
                <p className="showcase-tagline scroll-arrive">{t(`showcase.${scene}.tagline`)}</p>
                {scene !== "provar" && scene !== "restaurar" && (
                  <p className="showcase-caption">{t(`showcase.${scene}.caption`)}</p>
                )}
              </div>
              <h2 id={`${scene}-heading`} className="showcase-heading scroll-arrive from-right">
                {t(`showcase.${scene}.title`)}
              </h2>
              <div className="showcase-artwork" aria-hidden="true">
                <span />
                <span />
                <span />
              </div>
              <p className="showcase-credit">{t(`showcase.${scene}.credit`)}</p>
            </div>
          </section>
        ))}
      </div>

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
          <span>Monllue<sup>®</sup></span>
        </a>
        <p>{t("footer.descriptionFirst")}<br />{t("footer.descriptionSecond")}</p>
        <p>{t("footer.copyright")}<br />{t("footer.imageNote")}</p>
        <a href="#top">{t("footer.backToTop")} ↑</a>
      </footer>

    </main>
  );
}
