import { ArrowUpRight } from "lucide-react";
import RegistrationAtmosphere from "./RegistrationAtmosphere";
import styles from "./RegistrationEntry.module.css";

const tracks = [
  ["Track A", "Autonomous AI & Systems"],
  ["Track B", "Decentralized Infrastructure"],
  ["Track C", "Sustainable Urban Tech"],
];

export function TrackPanels() {
  return (
    <ul className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-3">
      {tracks.map(([label, title]) => (
        <li key={label} className="border border-[#E5E5E5] bg-white p-3 font-mono">
          <span className="block font-bold text-[#111111]">{label}</span>
          <span className="text-xs text-[#737373]">{title}</span>
        </li>
      ))}
    </ul>
  );
}

export default function RegistrationEntry() {
  return (
    <section id="registration" aria-label="Registration" className="space-y-5">
      <div className="flex items-center justify-between border-b border-[#E5E5E5] pb-3">
        <span className="eyebrow">Featured Edition</span>
        <span className="font-mono text-xs text-[#737373]">Flagship #01</span>
      </div>

      <div className={`editorial-panel featured-art-panel border border-[#E5E5E5] ${styles.panel}`}>
        <RegistrationAtmosphere />
        <div className={styles.layout}>
          <div className={styles.story}>
            <span className="tag-badge">Hackathon · 24-Hour Finale</span>
            <h1 className={styles.headline}>
              <span>One City.</span>{" "}
              <span>24 Hours.</span>{" "}
              <span>Limitless Ideas.</span>
            </h1>
            <h2 className={styles.eventTitle}>Blueprints 2027: National Student Hackathon</h2>
            <p className={styles.description}>
              A multi-stage engineering sprint uniting top student developers, systems designers, and problem solvers across colleges. Tackle mission-critical problem statements with dedicated mentorship and live technical evaluations.
            </p>
          </div>

          <div className={styles.details}>
            <dl className="space-y-4">
              <div>
                <dt>Schedule &amp; Timeline</dt>
                <dd>February 19–20, 2027</dd>
              </div>
              <div>
                <dt>Capacity &amp; Admission</dt>
                <dd>250 Finalist Seats · SVCE Community Quota</dd>
              </div>
            </dl>
            <a href="/events/blueprints-27" className={styles.cta}>
              Apply &amp; Register Now <ArrowUpRight aria-hidden="true" size={16} />
            </a>
          </div>

          <div className={styles.tracks}>
            <h3 className="mb-2 font-mono text-xs uppercase tracking-wider text-[#737373]">Specialized Tracks</h3>
            <TrackPanels />
          </div>
        </div>
      </div>
    </section>
  );
}
