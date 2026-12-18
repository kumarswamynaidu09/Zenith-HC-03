import { useEffect, useRef, useState } from "react";
import type { AnatomyRegionId } from "./AnatomyFocusViewer";

const atlasParts: Record<AnatomyRegionId, string[]> = {
  neuro: ["brain"],
  cardiac: ["heart"],
  pulmonary: ["lung_left", "lung_right"],
  abdomen_surgical: ["liver", "stomach", "small_intestine"],
  renal: ["kidney_left", "kidney_right"],
  pelvic: ["pelvis"],
  ortho_hip: ["femur_left", "femur_right"],
  systemic: [],
};

const additionalParts: Record<string, AnatomyRegionId> = {
  skull: "neuro", nerves: "neuro", trachea: "pulmonary", diaphragm: "pulmonary",
  coronary_arteries: "cardiac", coronary_veins: "cardiac",
  large_intestine: "abdomen_surgical", pancreas: "abdomen_surgical", gallbladder: "abdomen_surgical",
  spleen: "abdomen_surgical", ureter_left: "renal", ureter_right: "renal", bladder: "pelvic",
  patella_left: "ortho_hip", patella_right: "ortho_hip", tibia_left: "ortho_hip", tibia_right: "ortho_hip",
  arteries: "systemic", veins: "systemic", aorta: "systemic", skin: "systemic",
};

let atlasDocument: Promise<string> | undefined;
let previewDocument: Promise<string> | undefined;
let landingDocument: Promise<string> | undefined;
function loadAtlas() {
  atlasDocument ??= fetch("/assets/anatomy-atlas.html").then((response) => {
    if (!response.ok) throw new Error("Atlas could not be loaded");
    return response.text();
  }).catch((error) => {
    atlasDocument = undefined;
    throw error;
  });
  return atlasDocument;
}

// Keep the original full atlas intact. The compact edition reuses its embedded
// BodyParts3D geometry and renderer, with the controls and layout adapted for a preview.
function loadPreviewAtlas() {
  previewDocument ??= loadAtlas().then(html => html
    .replace("highlights, showControls:true", "highlights, showControls:false")
    .replace("info:`#2563a1`", "info:`#087d80`")
    .replace("c.current.emissiveIntensity=.09+.065*Math.sin(e.elapsedTime*2.3)", "c.current.emissiveIntensity=.24+.14*Math.sin(e.elapsedTime*2.3)")
    .replace("f=l.clone().add(new W(0,0,c||e.full?d:", "f=l.clone().add(new W(e.full&&!c?1.6:0,0,c||e.full?d:")
    .replace("a=O.useRef(null),o=O.useRef(null);return O.useEffect(()=>{let s=a.current", "a=O.useRef(null),o=O.useRef(null),orbit=O.useRef(true);return O.useEffect(()=>{let s=a.current")
    .replace("let r=a.current,s=o.current;if(!r||!s)return;", "let r=a.current,s=o.current;if(!r)return;if(!s){if(orbit.current&&!matchMedia('(prefers-reduced-motion: reduce)').matches){n.position.x=r.target.x+1.6+.65*Math.sin(e.clock.elapsedTime*.85);r.update()}return;}")
    .replace("onStart:()=>o.current=null", "onStart:()=>{orbit.current=false;o.current=null}")
    .replace("</head>", `<style>
      html,body,#root,#root main,.av{background:#f5fffc!important}
      .av-stage{background:radial-gradient(ellipse at 50% 45%,#fff 10%,#eaf9f7 75%)!important}
      .av-stage canvas{background:transparent!important}
      .av-note{font-family:Inter,Arial,sans-serif;font-size:10px!important;font-weight:600!important;text-shadow:0 1px white}
      .av-stage:before{content:"";position:absolute;inset:0;pointer-events:none;
        background-image:linear-gradient(#339b9811 1px,transparent 1px),linear-gradient(90deg,#339b9811 1px,transparent 1px);
        background-size:25px 25px}
      .av-stage:after{content:"";position:absolute;bottom:5%;left:26%;right:26%;height:10%;
        border:1px solid #379a9a55;border-radius:50%;box-shadow:0 0 0 9px #379a9a0a,0 0 0 18px #379a9a08;pointer-events:none}
      .av-stage canvas{position:relative;z-index:1}
    </style></head>`))
    .catch(error => { previewDocument = undefined; throw error; });
  return previewDocument;
}

function loadLandingAtlas() {
  landingDocument ??= loadPreviewAtlas().then(html => html
    .replace("info:`#087d80`", "info:`#7ef2dd`")
    .replace("intensity:1.4,color:`#ffebd6`", "intensity:2.25,color:`#69e8d9`")
    .replace('label:"Clinical region"', 'label:yj.find(item => item.id === partId)?.displayName || "Clinical region"')
    .replace('fallback:$.jsx(`p`,{children:`WebGL 2 is required to display anatomy.`})',
      'fallback:$.jsx(function AtlasFallback(){O.useEffect(()=>{window.parent.postMessage({type:"lumera-atlas-unavailable"},"*")},[]);return null},{})')
    .replace("</head>", `<style>
      html,body,#root,#root main,.av{background:#081619!important;color:#c8ede6}
      .av-stage{background:radial-gradient(ellipse at 50% 73%,#1d5752 0%,#123337 24%,#08171d 65%,#071215 100%)!important}
      .av-stage:before{background-image:linear-gradient(#65e8d516 1px,transparent 1px),linear-gradient(90deg,#65e8d516 1px,transparent 1px);mask-image:radial-gradient(ellipse,#000,transparent 74%)}
      .av-stage:after{bottom:5%;height:12%;left:25%;right:25%;border:1px solid #79ffe573;box-shadow:0 0 26px #24dec455,0 0 0 12px #55e9cf11,0 0 0 26px #4fd6c20e,inset 0 0 24px #49f5d836}
      .av-note{background:#0b2427ed!important;border-color:#75e6d464!important;color:#cafff1!important;font-size:11px!important;text-shadow:0 1px 4px #062623!important}
      .av-note:after{box-shadow:0 0 0 2px #c3fff0,0 0 12px #7ef2dd!important}
      .av-note span{color:#cafff1;font-style:normal}
      .av progress{accent-color:#85e8d4}
    </style></head>`))
    .catch(error => { landingDocument = undefined; throw error; });
  return landingDocument;
}

export function preloadAnatomyPreview() {
  void loadPreviewAtlas().catch(() => {});
}

export function AnatomyAtlasFrame({ primary, onSelect, onFallback, preview = false, landing = false }: {
  primary: AnatomyRegionId;
  onSelect: (region: AnatomyRegionId) => void;
  onFallback: () => void;
  preview?: boolean;
  landing?: boolean;
}) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [document, setDocument] = useState<string>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (landing ? loadLandingAtlas() : preview ? loadPreviewAtlas() : loadAtlas()).then((html) => { if (!cancelled) setDocument(html); })
      .catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; };
  }, [landing, preview]);

  function sendFocus() {
    const parts = atlasParts[primary];
    frame.current?.contentWindow?.postMessage({ type: "lumera-atlas-focus", parts, focus: parts[0] }, "*");
  }

  useEffect(() => {
    const receive = (event: MessageEvent) => {
      if (event.source !== frame.current?.contentWindow || event.origin !== "null") return;
      if (event.data?.type === "lumera-atlas-ready") sendFocus();
      if (landing && event.data?.type === "lumera-atlas-unavailable") onFallback();
      if (event.data?.type !== "lumera-atlas-part" || typeof event.data.partId !== "string") return;
      const part = event.data.partId;
      const region = (Object.keys(atlasParts) as AnatomyRegionId[]).find((id) => atlasParts[id].includes(part));
      const selection = region ?? (Object.hasOwn(additionalParts, part) ? additionalParts[part] : undefined);
      if (selection) onSelect(selection);
    };
    window.addEventListener("message", receive);
    sendFocus();
    return () => window.removeEventListener("message", receive);
  }, [primary, onSelect, onFallback, landing]);

  return (
    <div className={`anatomy-atlas ${landing ? "anatomy-atlas--landing" : preview ? "anatomy-atlas--preview" : ""}`}>
      {failed ? <div className="anatomy-atlas__status">3D atlas unavailable. <button type="button" onClick={onFallback}>Use body map</button></div>
        : !document ? <div className="anatomy-atlas__status">Loading the interactive 3D atlas…</div>
          : <iframe ref={frame} title={landing ? "Lumera interactive anatomy atlas" : preview ? "3D anatomy patient preview" : "Interactive 3D anatomy atlas"} srcDoc={document} sandbox="allow-scripts" referrerPolicy="no-referrer" onLoad={sendFocus} />}
      <div className="anatomy-atlas__caption"><span>{landing ? "Drag to rotate · Select an organ" : preview ? "3D anatomical reference" : "Drag to rotate · Scroll to zoom · Select an organ"}</span><a href="https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html" target="_blank" rel="noreferrer">BodyParts3D · CC BY 4.0</a></div>
    </div>
  );
}
