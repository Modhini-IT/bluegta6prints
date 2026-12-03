"use client";

import { useEffect, useRef } from "react";
import styles from "./CompetitionBriefing.module.css";

export default function CompetitionBriefing() {
  const section = useRef<HTMLElement>(null);
  const folder = useRef<HTMLDivElement>(null);
  const cover = useRef<HTMLDivElement>(null);
  const photo = useRef<HTMLImageElement>(null);
  const shade = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const scene = section.current;
    const dossier = folder.current;
    const lid = cover.current;
    const background = photo.current;
    const tint = shade.current;
    if (!scene || !dossier || !lid || !background || !tint) return;

    let disposed = false;
    let media: ReturnType<typeof import("gsap").gsap.matchMedia> | undefined;
    const setup = async () => {
      const [{ gsap }, { ScrollTrigger }] = await Promise.all([
        import("gsap"), import("gsap/ScrollTrigger"),
      ]);
      if (disposed) return;
      gsap.registerPlugin(ScrollTrigger);
      media = gsap.matchMedia(scene);
      media.add({
        motion: "(prefers-reduced-motion: no-preference)",
        compact: "(max-width: 640px)",
      }, ({ conditions }) => {
        if (!conditions?.motion) return;
        const compact = conditions.compact;
        gsap.set(lid, { visibility: "visible" });

        gsap.timeline({
          defaults: { ease: "none" },
          scrollTrigger: {
            id: "blueprints-about-dossier",
            trigger: scene,
            start: "top top",
            end: "+=58%",
            scrub: true,
            refreshPriority: -1,
          },
        })
          .fromTo(background, { filter: "blur(0px)" },
            { filter: `blur(${compact ? 4 : 6}px)`, duration: 0.88 }, 0.12)
          .fromTo(tint, { opacity: 0.12 }, { opacity: 0.39, duration: 0.88 }, 0.12)
          .fromTo(dossier, { y: compact ? 36 : 56 },
            { y: 0, duration: 0.68, ease: "power1.out" }, 0.12)
          .fromTo(lid, { rotationX: 0 },
            { rotationX: 96, duration: 0.52, ease: "power1.inOut" }, 0.42)
          .to(lid, { autoAlpha: 0, duration: 0.12 }, 0.84);
      });
    };

    let observer: IntersectionObserver | undefined;
    if ("IntersectionObserver" in window) {
      observer = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting) return;
        observer?.disconnect();
        void setup().catch(() => media?.revert());
      }, { rootMargin: "900px 0px" });
      observer.observe(scene);
    } else {
      void setup().catch(() => media?.revert());
    }
    return () => {
      disposed = true;
      observer?.disconnect();
      media?.revert();
    };
  }, []);

  return (
    <section ref={section} id="about" className={styles.scene} aria-labelledby="briefing-heading">
      <div className={styles.backdrop} aria-hidden="true">
        <img ref={photo} src="/images/blueprints27-about-room.webp" width={1448} height={1086} alt="" loading="lazy" decoding="async" />
        <div ref={shade} className={styles.shade} />
      </div>

      <div className={styles.lead}>
        <p>DSC SVCE <span aria-hidden="true">/</span> BLUEPRINTS’27</p>
      </div>

      <div ref={folder} className={styles.folder}>
        <div className={styles.paper}>
          <header className={styles.title}>
            <span>Club &amp; hackathon dossier</span>
            <h2 id="briefing-heading">The people behind BLUEPRINTS’27</h2>
          </header>
          <div className={styles.entries}>
            <section className={styles.entry}>
              <h3>About DSC SVCE</h3>
              <p>
                The Developer Student Community at Sri Venkateswara College of Engineering helps students grow as developers. Through peer mentorship, coding bootcamps, technical workshops and open-source sprints, members build practical skills and learn from one another.
              </p>
            </section>
            <section className={styles.entry}>
              <h3>About BLUEPRINTS’27</h3>
              <p>
                BLUEPRINTS’27 is Developer Student Community SVCE’s flagship hackathon. It brings student developers together to tackle real problems sourced with industry partners and turn their ideas into working software.
              </p>
            </section>
            <section className={styles.entry}>
              <h3>The Hackathon Experience</h3>
              <p>
                Participants submit an abstract, then tackle technical challenges with mentorship and build a prototype for evaluation at the in-person finale.
              </p>
              <ol>
                <li>Abstract submission</li>
                <li>24-hour in-person Grand Finale</li>
              </ol>
            </section>
            <section className={styles.entry}>
              <h3>Our Vision</h3>
              <p>
                We want students to build reliable systems, explain their engineering decisions, and support others as they learn. BLUEPRINTS’27 puts that into practice by asking participants to solve an industry problem and show how their prototype works.
              </p>
            </section>
          </div>
        </div>
        <div ref={cover} className={styles.cover} aria-hidden="true">
          <div>
            <span>Developer Student Community · SVCE</span>
            <strong>BLUEPRINTS’27</strong>
            <span>Club &amp; hackathon dossier</span>
          </div>
        </div>
      </div>
    </section>
  );
}
