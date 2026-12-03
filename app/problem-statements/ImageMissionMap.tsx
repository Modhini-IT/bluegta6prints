"use client";

import { ArrowLeft, ArrowUpRight, List, MapPin, RotateCcw, RotateCw, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { gsap } from "gsap";
import { assetRoot, images, missionScenes, tileFrame } from "./scene-assets";
import { demoMissions } from "./demo-missions";
import { briefingColumns, type Mission } from "./mission-data";
import styles from "./image-map.module.css";
import { useMapNavigation } from "./useMapNavigation";

type PublishedMission = Pick<Mission, "id" | "missionNumber" | "title" | "track">;

function SceneTile({ kind, scene }: { kind: "locations" | "characters"; scene: Parameters<typeof tileFrame>[1] }) {
  const tile = tileFrame(kind, scene);
  return (
    <div className={styles.shot} data-shot={kind === "locations" ? "location" : "character"}>
      <div className={styles.tile} style={{
        "--ratio": tile.width / tile.height,
        "--focus": scene.horizontalFocus ?? 0.5,
      } as CSSProperties}>
        <img src={`${assetRoot}/${images[kind].file}`} alt={scene.label} draggable={false}
          style={{
            width: `${100 * tile.sheetWidth / tile.width}%`,
            height: `${100 * tile.sheetHeight / tile.height}%`,
            left: `${-100 * tile.left / tile.width}%`,
            top: `${-100 * tile.top / tile.height}%`,
          }} />
      </div>
    </div>
  );
}


// Original PNGs are used directly so the preview displays their original colour and detail.
/* eslint-disable @next/next/no-img-element */
export default function ImageMissionMap({ published }: { published: PublishedMission[] }) {
  const [selected, setSelected] = useState<(typeof demoMissions)[number] | null>(null);
  const [query, setQuery] = useState("");
  const [track, setTrack] = useState("");
  const scene = selected && missionScenes[selected.id];
  const portrait = scene?.character?.name.toLowerCase();
  const [ready, setReady] = useState(false);
  const [stage, setStage] = useState("overview");
  const viewport = useRef<HTMLDivElement>(null);
  const shots = useRef<HTMLDivElement>(null);
  const listToggle = useRef<HTMLButtonElement>(null);
  const dossier = useRef<HTMLDialogElement>(null);
  const list = useRef<HTMLDialogElement>(null);
  const briefingButton = useRef<HTMLButtonElement>(null);
  const overview = useRef<HTMLDivElement>(null);
  const map = useMapNavigation(overview, viewport, Boolean(selected));
  const { overviewTransform, updatePins } = map;
  const returnId = useRef<string | null>(null);
  const returning = useRef(false);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const lastWheel = useRef(-Infinity);
  const ignoreWheelMomentum = useRef(false);
  const search = query.trim().toLowerCase();
  const tracks = [...new Set([...demoMissions, ...published].map((mission) => mission.track))].sort();
  const matchesSearch = (mission: PublishedMission) =>
    (!track || mission.track === track) &&
    `${mission.missionNumber} ${mission.title}`.toLowerCase().includes(search);
  const matches = demoMissions.filter(matchesSearch);
  const publishedMatches = published.filter(matchesSearch);

  useEffect(() => {
    const frame = overview.current;
    if (!frame) return;
    const cinema = shots.current;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let cancelled = false;
    const camera = gsap.timeline();

    if (!selected) {
      const restoreFocus = () => {
        updatePins();
        if (!returnId.current) return;
        const pin = frame.querySelector<HTMLButtonElement>(`[data-mission="${CSS.escape(returnId.current)}"]`);
        const target = pin?.tabIndex === 0 ? pin : listToggle.current;
        target?.focus({ preventScroll: true });
        returnId.current = null;
      };
      const view = overviewTransform();
      if (reduce) {
        gsap.set(frame, view);
        restoreFocus();
      } else {
        camera.to(frame, { ...view, duration: .52, ease: "power2.out", onComplete: restoreFocus });
      }
      return () => { camera.kill(); };
    }

    const [x, y] = missionScenes[selected.id].pin;
    const zoom = Math.max(1.65, 1 / (2 * Math.min(x, 1 - x, y, 1 - y)) + .04);
    const focus = { x: 0, y: 0, rotation: 0, xPercent: (.5 - x) * zoom * 100, yPercent: (.5 - y) * zoom * 100, scale: zoom };
    const layer = cinema?.querySelector<HTMLElement>("[data-shot]");
    const image = layer?.querySelector("img");

    void (async () => {
      const loaded = image ? await image.decode().then(() => true, () => false) : false;
      if (cancelled || returning.current) return;
      const settle = () => {
        setStage(loaded ? layer?.dataset.shot ?? "location" : "location");
        setReady(true);
      };
      if (reduce) {
        gsap.set(frame, focus);
        if (loaded && layer) gsap.set(layer, { visibility: "visible", opacity: 1 });
        settle();
        return;
      }

      camera.to(frame, { ...focus, duration: .46, ease: "power2.inOut" }, 0);
      if (loaded && layer) {
        camera.fromTo(layer, { opacity: 0, visibility: "visible" },
          { opacity: 1, duration: .33, ease: "sine.inOut" }, .1);
      }
      camera.call(settle);
    })();

    return () => {
      cancelled = true;
      camera.kill();
      if (cinema) gsap.killTweensOf(cinema);
    };
  }, [selected, overviewTransform, updatePins]);

  useEffect(() => {
    if (ready && !list.current?.open) briefingButton.current?.focus({ preventScroll: true });
  }, [ready]);

  function openBriefing() {
    if (ready && !returning.current && !dossier.current?.open && !list.current?.open) {
      dossier.current?.showModal();
    }
  }

  function activate(mission: (typeof demoMissions)[number]) {
    list.current?.close();
    if (selected?.id === mission.id) {
      openBriefing();
      return;
    }
    returning.current = false;
    ignoreWheelMomentum.current = false;
    returnId.current = mission.id;
    setStage("travel");
    setReady(false);
    setSelected(mission);
  }

  function showOverview() {
    if (returning.current) return;
    const finish = () => {
      returning.current = false;
      setStage("overview");
      setReady(false);
      setSelected(null);
    };
    const cinema = shots.current;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!cinema || reduce) {
      finish();
      return;
    }
    returning.current = true;
    setReady(false);
    gsap.to(cinema, { opacity: 0, duration: .24, onComplete: finish });
  }

  return (
    <div ref={viewport} className={styles.shell} data-camera-stage={stage}
      onKeyDown={(event) => {
        if (event.key === "Escape" && selected && !dossier.current?.open && !list.current?.open) showOverview();
      }}
      onWheel={(event) => {
        if (event.ctrlKey || !selected) return;
        const now = performance.now();
        const gap = now - lastWheel.current;
        lastWheel.current = now;
        if (ignoreWheelMomentum.current && gap < 220) return;
        ignoreWheelMomentum.current = false;
        if (event.deltaY > 0 && event.deltaY > Math.abs(event.deltaX)) openBriefing();
      }}
      onTouchStart={(event) => {
        const touch = event.touches[0];
        touchStart.current = ready && event.touches.length === 1 && !dossier.current?.open && !list.current?.open
          ? { x: touch.clientX, y: touch.clientY }
          : null;
      }}
      onTouchCancel={() => { touchStart.current = null; }}
      onTouchEnd={(event) => {
        const start = touchStart.current;
        touchStart.current = null;
        const touch = event.changedTouches[0];
        if (!start || !touch || event.touches.length) return;
        const distance = start.y - touch.clientY;
        if (distance > 42 && distance > Math.abs(start.x - touch.clientX)) openBriefing();
      }}>
      <h1 className={styles.sr}>Problem Statements · Mission Map</h1>
      <p id="image-map-controls" className={styles.sr}>Drag to pan. Shift-drag or twist two fingers to rotate. Use arrow keys to pan, brackets to rotate, or Home to reset.</p>
      <div className={styles.frame} ref={overview} inert={Boolean(selected)} tabIndex={0}
        role="region" aria-label="Interactive city map" aria-describedby="image-map-controls" {...map.handlers}>
        <img src={`${assetRoot}/${images.overview.file}`} width={1672} height={941} alt="Coastal city at sunset" fetchPriority="high" draggable={false} />
        {demoMissions.map((mission) => {
          const [x, y] = missionScenes[mission.id].pin;
          return <button key={mission.id} type="button" data-mission={mission.id} className={styles.pin}
            data-selected={selected?.id === mission.id}
            style={{ left: `${(x * 100).toFixed(4)}%`, top: `${(y * 100).toFixed(4)}%` }}
            aria-label={`${mission.missionNumber} ${mission.title}`}
            title={`${mission.missionNumber} · ${mission.title}`}
            onClick={() => activate(mission)} />;
        })}
      </div>

      {selected && scene && (
        <div ref={shots} key={selected.id} className={styles.shots}>
          {scene.character ? <SceneTile kind="characters" scene={scene.character} /> : <SceneTile kind="locations" scene={scene.location} />}
        </div>
      )}


      {selected && ready && (
        <button type="button" tabIndex={-1} className={styles.sceneAction}
          aria-label={scene?.character ? `Open briefing with ${scene.character.name}` : "Open briefing from the location view"}
          onClick={openBriefing} />
      )}

      {selected
        ? <button type="button" className={`${styles.control} ${styles.back}`} onClick={showOverview}><ArrowLeft aria-hidden="true" /> Back to Map</button>
        : <a className={`${styles.control} ${styles.back}`} href="/#problem-statements"><ArrowLeft aria-hidden="true" /> Back</a>}
      <button ref={listToggle} type="button" className={`${styles.control} ${styles.listToggle}`} aria-haspopup="dialog" onClick={() => list.current?.showModal()}><List aria-hidden="true" /> Mission List</button>

      {!selected && (
        <div className={styles.mapTools} role="group" aria-label="Map view controls">
          <button type="button" className={styles.control} title="Rotate left" aria-label="Rotate left" onClick={() => map.rotate(-15)}>
            <RotateCcw aria-hidden="true" />
          </button>
          <button type="button" className={styles.control} title="Rotate right" aria-label="Rotate right" onClick={() => map.rotate(15)}>
            <RotateCw aria-hidden="true" />
          </button>
          <button type="button" className={styles.control} onClick={map.reset}>Reset view</button>
        </div>
      )}

      {selected && ready ? (
        <section className={styles.selection} aria-label="Selected mission">
          <div>
            <span>{selected.missionNumber} · Demo{scene?.character ? ` · ${scene.character.name}` : ""}</span>
            <h2>{selected.title}</h2>
            {scene && !scene.character && <p>{scene.location.label}</p>}
          </div>
          <button type="button" ref={briefingButton} className={`${styles.control} ${styles.open}`}
            onClick={openBriefing}>Open Briefing <ArrowUpRight aria-hidden="true" /></button>
        </section>
      ) : <span className={styles.demo}>Demo data</span>}

      <dialog ref={list} className={styles.list} aria-labelledby="image-mission-list">
        <header><h2 id="image-mission-list">Mission List</h2>
          <button type="button" className={styles.control} onClick={() => list.current?.close()}><X aria-hidden="true" /> Close</button>
        </header>
        <div className={styles.filters}>
          <label>Search missions<input type="search" placeholder="Title or mission ID…" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
          <label>Track<select value={track} onChange={(event) => setTrack(event.target.value)}>
            <option value="">All tracks</option>
            {tracks.map((item) => <option key={item}>{item}</option>)}
          </select></label>
        </div>
        {published.length > 0 && <>
          <p role="status">{publishedMatches.length} of {published.length} published missions</p>
          <ul>
            {publishedMatches.map((mission) => <li key={mission.id}>
              <a href={`/problem-statements/${encodeURIComponent(mission.id)}`}>
                <span>{mission.missionNumber}</span><strong>{mission.title}<small>{mission.track}</small></strong>
                <ArrowUpRight aria-hidden="true" />
              </a>
            </li>)}
          </ul>
        </>}
        <p role="status">{matches.length} of {demoMissions.length} demo missions</p>
        <ul>
          {matches.map((mission) => <li key={mission.id}><button type="button" onClick={() => activate(mission)}>
            <span>{mission.missionNumber}</span><strong>{mission.title}<small>{mission.track}</small></strong>
            <ArrowUpRight aria-hidden="true" />
          </button></li>)}
        </ul>
      </dialog>

      <dialog ref={dossier} className={styles.paper} aria-labelledby="image-brief-title" onClose={() => {
        ignoreWheelMomentum.current = true;
        lastWheel.current = performance.now();
        briefingButton.current?.focus({ preventScroll: true });
      }}>
        {selected && <>
          <header className={styles.paperTop}>
            <span>Mission Brief</span>
            <button type="button" onClick={() => dossier.current?.close()}><X aria-hidden="true" /> Close</button>
          </header>
          <div className={styles.paperBody} key={selected.id} role="region" aria-label="Briefing text" tabIndex={0}>
            <aside className={styles.paperAside}>
              {portrait ? <div className={styles.portrait} data-character={portrait} role="img"
                aria-label={`Clipped Polaroid of ${scene?.character?.name}`}>
                <img src={`${assetRoot}/${portrait}-brief.png`} alt="" />
              </div> : <div className={styles.placeholder}>Portrait pending</div>}
            </aside>
            <article className={styles.document}>
              <div className={styles.stamp}>Demo Data</div>
              <div className={styles.title}>
                <span>{selected.missionNumber}</span>
                <div><h2 id="image-brief-title">{selected.title}</h2><p>Track · {selected.track}</p></div>
              </div>
              <div className={styles.columns}>
                {briefingColumns.map((column, index) => (
                  <div key={column[0][1]}>
                    {column.map(([label, key]) => {
                      const value = selected[key];
                      if (!value) return null;
                      const bullets = ["requirements", "constraints", "deliverables"].includes(key);
                      return <section key={key}><h3>{label}</h3>
                        {bullets ? <ul>{value.split("\n").map((line, lineIndex) => <li key={lineIndex}>{line}</li>)}</ul> : <p>{value}</p>}
                      </section>;
                    })}
                    {index === 1 && selected.site.location && <div className={styles.location}>
                      <MapPin aria-hidden="true" /><div><strong>Location</strong><p>{selected.site.location}</p></div>
                    </div>}
                  </div>
                ))}
              </div>
            </article>
          </div>
        </>}
      </dialog>
    </div>
  );
}
