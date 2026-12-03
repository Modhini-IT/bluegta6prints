"use client";

import Image from "next/image";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowUpRight, X, Radar, Download } from "lucide-react";

export type MapMission = {
  id: string;
  missionNumber: string;
  title: string;
  track: string;
  shortDescription: string;
  mapX: number;
  mapY: number;
  submissionCount: number;
};

type MissionBriefing = MapMission & {
  problemStatement: string;
  background: string;
  objectives: string;
  requirements: string;
  constraints: string;
  deliverables: string;
  attachments: Array<{ id: string; fileName: string; fileSize: number; url: string }>;
};

type Props = { statements: MapMission[]; publishedCount: number };

type BriefingSectionKey = "background" | "objectives" | "requirements" | "constraints" | "deliverables";

const briefingSections: Array<[string, BriefingSectionKey]> = [
  ["Background", "background"],
  ["Objectives", "objectives"],
  ["Requirements", "requirements"],
  ["Constraints", "constraints"],
  ["Expected solution / deliverables", "deliverables"],
];

export default function ProblemStatementsMap({ statements, publishedCount }: Props) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [overviewOpen, setOverviewOpen] = useState(false);
  const [briefing, setBriefing] = useState<MissionBriefing | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);
  const markerRefs = useRef(new Map<string, HTMLButtonElement>());

  useEffect(() => setMounted(true), []);

  const selected = useMemo(
    () => statements.find((statement) => statement.id === selectedId) || null,
    [selectedId, statements]
  );

  const closeOverview = useCallback(() => {
    setOverviewOpen(false);
    setError(null);
    window.requestAnimationFrame(() => {
      if (selectedId) markerRefs.current.get(selectedId)?.focus();
    });
  }, [selectedId]);

  useEffect(() => {
    if (!overviewOpen || !selectedId) return;
    const controller = new AbortController();
    setLoading(true);
    setBriefing(null);
    setError(null);
    fetch(`/api/problem-statements/${encodeURIComponent(selectedId)}`, {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Could not load this briefing.");
        setBriefing({ ...data.statement, submissionCount: Number(data.submissionCount || 0), attachments: data.attachments || [] });
      })
      .catch((fetchError: unknown) => {
        if (fetchError instanceof Error && fetchError.name === "AbortError") return;
        setError(fetchError instanceof Error ? fetchError.message : "Could not load this briefing.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [overviewOpen, selectedId]);

  useEffect(() => {
    if (!overviewOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeOverview();
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [closeOverview, overviewOpen]);

  const zoom = selected ? 1.55 : 1;
  const shiftX = selected ? 50 - selected.mapX * zoom : 0;
  const shiftY = selected ? 50 - selected.mapY * zoom : 0;

  return (
    <div className="mission-map-stage">
      <div
        className={`mission-map-world${selected ? " is-zoomed" : ""}`}
        style={{ transform: selected ? `translate(${shiftX}%, ${shiftY}%) scale(${zoom})` : undefined }}
      >
        <Image
          src="/images/blueprints27-mission-map.png"
          alt="Sunset over a coastal city map"
          fill
          priority
          sizes="(max-width: 768px) 100vw, 1280px"
          className="mission-map-image"
        />
        {statements.map((statement) => (
          <button
            key={statement.id}
            ref={(element) => {
              if (element) markerRefs.current.set(statement.id, element);
              else markerRefs.current.delete(statement.id);
            }}
            type="button"
            className={`mission-map-marker${selectedId === statement.id ? " is-selected" : ""}`}
            style={{ left: `${statement.mapX}%`, top: `${statement.mapY}%` }}
            aria-label={`Select Mission ${statement.missionNumber}: ${statement.title}`}
            aria-pressed={selectedId === statement.id}
            onClick={() => setSelectedId(statement.id)}
          >
            <span className="mission-map-marker-core" />
            <span className="mission-map-marker-label">{statement.missionNumber}</span>
          </button>
        ))}
      </div>
      <div className="mission-map-vignette" aria-hidden="true" />
      <div className="mission-map-tag">
        <span className="mission-map-dot" />
        <div>
          <strong>Blueprints’27 // City archive</strong>
          <small>Official challenge briefings</small>
        </div>
      </div>
      {statements.length === 0 ? (
        <div className="mission-map-status"><Radar aria-hidden="true" /><span>{publishedCount === 0 ? "Mission locations appear when briefings are published" : "Organisers have not assigned map locations yet"}</span></div>
      ) : !selected ? (
        <div className="mission-map-status"><Radar aria-hidden="true" /><span>Select a mission marker to preview its briefing</span></div>
      ) : (
        <section className="mission-map-preview" aria-label={`Mission ${selected.missionNumber} preview`}>
          <div className="mission-map-preview-top">
            <span>Mission {selected.missionNumber} <i /> {selected.track}</span>
            <button type="button" onClick={() => setSelectedId(null)} aria-label="Close mission preview"><X /></button>
          </div>
          <h3>{selected.title}</h3>
          <p>{selected.shortDescription}</p>
          <div className="mission-map-preview-bottom">
            <span>{selected.submissionCount} submissions received</span>
            <button type="button" onClick={() => setOverviewOpen(true)}>Open overview <ArrowUpRight /></button>
          </div>
        </section>
      )}

      {mounted && overviewOpen && createPortal(
        <div className="mission-overview-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) closeOverview(); }}>
          <section className="mission-overview" role="dialog" aria-modal="true" aria-label="Problem statement overview">
            <header className="mission-overview-head">
              <div className="mission-overview-kicker"><Radar /> Mission {briefing?.missionNumber || selected?.missionNumber || ""} {briefing?.track ? `· ${briefing.track}` : ""}</div>
              <button type="button" onClick={closeOverview} aria-label="Close mission overview"><X /></button>
            </header>
            {loading ? (
              <div className="mission-overview-loading" role="status">Loading mission briefing…</div>
            ) : error ? (
              <div className="mission-overview-loading" role="alert">{error}</div>
            ) : briefing ? (
              <div className="mission-overview-body">
                <h2 id="mission-overview-title">{briefing.title}</h2>
                <p className="mission-overview-description">{briefing.shortDescription}</p>
                <div className="mission-submission-count"><span>Submissions received</span><strong>{briefing.submissionCount}</strong></div>
                <section className="mission-overview-section">
                  <h3>Full problem statement</h3>
                  <p>{briefing.problemStatement}</p>
                </section>
                {briefingSections.map(([label, key]) => briefing[key] ? (
                  <section className="mission-overview-section" key={key}>
                    <h3>{label}</h3>
                    <p>{briefing[key]}</p>
                  </section>
                ) : null)}
                {briefing.attachments.length > 0 && (
                  <section className="mission-overview-section">
                    <h3>Attachments</h3>
                    <ul className="mission-overview-attachments">
                      {briefing.attachments.map((attachment) => (
                        <li key={attachment.id}><a href={attachment.url}><Download />{attachment.fileName}<ArrowUpRight /></a></li>
                      ))}
                    </ul>
                  </section>
                )}
              </div>
            ) : (
              <div className="mission-overview-loading" role="status">Briefing unavailable.</div>
            )}
          </section>
        </div>,
        document.body
      )}
    </div>
  );
}
