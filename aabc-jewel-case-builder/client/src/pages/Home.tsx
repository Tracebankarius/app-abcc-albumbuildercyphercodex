/**
 * Analog Mythic Engine style: an asymmetric, cover-first listening dossier.
 * Signal violet is a boundary, aquamarine signals engineered sound, and the bicycle opens left-edge navigation.
 */
import { useEffect, useMemo, useState } from "react";
import {
  Bike,
  BookOpenText,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleDollarSign,
  Download,
  ExternalLink,
  ImagePlus,
  Info,
  Music2,
  Pause,
  Play,
  Plus,
  Save,
  Settings2,
  Sparkles,
  Upload,
  Video,
  ArrowDown,
  ArrowUp,
  Copy,
  FileJson,
  FolderOpen,
  Smartphone,
  Trash2,
  Volume2,
  X,
} from "lucide-react";

import {
  AABC_SUPPORT_URL,
  ACTIVE_PROJECT_ID_KEY,
  ASSETS,
  DRAFT_STORAGE_KEY,
  EXPERIENCE_TYPES,
  LEGACY_DRAFT_KEY,
  PRESET_TEMPLATES,
  PROJECTS_STORAGE_KEY,
  defaultAlbum,
  fileToDataUrl,
  idbGet,
  idbSet,
  newTrack,
  normaliseAlbum,
  type AlbumData,
  type BookPage,
  type ExperienceType,
  type PresentationItem,
  type ProjectSlot,
  type Track,
} from "@/lib/albumData";

type InstallPromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

function makeId() {
  return `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function absolutise(url: string) {
  if (!url) return url;
  if (/^(https?:|data:|blob:|mailto:)/.test(url)) return url;
  try { return new URL(url, window.location.origin).href; } catch { return url; }
}

function absolutiseAlbum(data: AlbumData): AlbumData {
  return {
    ...data,
    coverUrl: absolutise(data.coverUrl),
    onboardingAudioUrl: absolutise(data.onboardingAudioUrl),
    gallery: data.gallery.map(absolutise),
    bookPages: data.bookPages.map((p) => ({ ...p, imageUrl: absolutise(p.imageUrl) })),
    tracks: data.tracks.map((t) => ({ ...t, audioUrl: absolutise(t.audioUrl) })),
  };
}

function downloadBlob(content: string, type: string, filename: string) {
  const blob = new Blob([content], { type });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(link.href), 1500);
}

function safeFileName(name: string) {
  return (name || "Jewel_Case").replace(/[^A-Za-z0-9_-]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 60) || "Jewel_Case";
}


function playJewelCaseTap() {
  try {
    const AudioContextClass = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return;
    const context = new AudioContextClass();
    const start = context.currentTime;
    const master = context.createGain();
    master.gain.setValueAtTime(0.0001, start);
    master.gain.exponentialRampToValueAtTime(0.16, start + 0.004);
    master.gain.exponentialRampToValueAtTime(0.0001, start + 0.12);
    master.connect(context.destination);

    const body = context.createOscillator();
    const bodyGain = context.createGain();
    body.type = "triangle";
    body.frequency.setValueAtTime(170, start);
    body.frequency.exponentialRampToValueAtTime(82, start + 0.09);
    bodyGain.gain.setValueAtTime(0.72, start);
    bodyGain.gain.exponentialRampToValueAtTime(0.0001, start + 0.105);
    body.connect(bodyGain).connect(master);

    const plastic = context.createBufferSource();
    const plasticGain = context.createGain();
    const buffer = context.createBuffer(1, Math.floor(context.sampleRate * 0.035), context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let index = 0; index < data.length; index += 1) data[index] = (Math.random() * 2 - 1) * (1 - index / data.length);
    plastic.buffer = buffer;
    plasticGain.gain.setValueAtTime(0.34, start);
    plasticGain.gain.exponentialRampToValueAtTime(0.0001, start + 0.035);
    plastic.connect(plasticGain).connect(master);

    body.start(start);
    plastic.start(start);
    body.stop(start + 0.12);
    plastic.stop(start + 0.04);
    window.setTimeout(() => void context.close(), 250);
  } catch {
    // Opening the case must still work when a browser blocks Web Audio.
  }
}

function youtubeEmbedUrl(value: string) {
  try {
    const url = new URL(value);
    const host = url.hostname.replace(/^www\./, "");
    const id = host === "youtu.be"
      ? url.pathname.split("/").filter(Boolean)[0]
      : host.endsWith("youtube.com")
        ? url.searchParams.get("v") || url.pathname.match(/^\/(?:embed|shorts)\/([^/?]+)/)?.[1]
        : "";
    return id && /^[A-Za-z0-9_-]{6,}$/.test(id)
      ? `https://www.youtube-nocookie.com/embed/${id}?rel=0`
      : "";
  } catch {
    return "";
  }
}

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function buildStandaloneFile(data: AlbumData) {
  const json = JSON.stringify(data).replaceAll("</script>", "<\\/script>");
  return `<!doctype html>
<html lang="en"><head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>Jewel-Case Experience</title>
<style>
:root{--violet:#8a2be2;--yellow:#ffd700;--aqua:#35a9a7;--ink:#101012;--paper:#f4efe3;--ease:cubic-bezier(.23,1,.32,1)}*{box-sizing:border-box}html{background:var(--ink);scroll-behavior:smooth}body{margin:0;background:radial-gradient(circle at 82% 8%,#35a9a726,transparent 28rem),radial-gradient(circle at 20% 20%,#8a2be221,transparent 26rem),var(--ink);color:var(--paper);font-family:Arial,sans-serif;line-height:1.55}.shell{width:min(100%,1000px);margin:auto;padding:26px 22px 100px}.brand{display:flex;justify-content:space-between;gap:18px;padding:0 0 16px;border-bottom:1px solid #ffffff1c;color:var(--yellow);font-size:.72rem;font-weight:bold;letter-spacing:.15em;text-transform:uppercase}.entry{min-height:calc(100vh - 76px);display:grid;grid-template-columns:minmax(220px,.48fr) minmax(360px,1.1fr);gap:clamp(28px,7vw,120px);align-items:center}.entry-copy{padding-left:16px;border-left:2px solid var(--yellow)}.entry-copy h1,.hero-copy h1,.panel h2,.book-page h2,.slide h2{margin:12px 0;color:var(--paper);font-family:Impact,Arial,sans-serif;font-weight:400;letter-spacing:.01em;line-height:.88}.entry-copy h1{font-size:clamp(3.8rem,8vw,6.3rem)}.entry-copy p{color:#c5c2bd}.cover-button{border:0;background:transparent;color:var(--paper);display:grid;gap:16px}.cover-frame{position:relative;display:block;aspect-ratio:1;padding:10px;border:5px solid var(--violet);border-radius:27px;background:#1a1223;box-shadow:0 0 0 2px #8a2be255,0 30px 72px #0008,0 0 50px #8a2be240;transition:transform 240ms var(--ease),box-shadow 240ms var(--ease)}.cover-button:hover .cover-frame{transform:translateY(-5px) rotate(.4deg);box-shadow:0 0 0 2px #8a2be299,0 38px 78px #0009,0 0 72px #8a2be25c}.cover-button:active .cover-frame{transform:scale(.97)}.cover-frame img{display:block;width:100%;height:100%;object-fit:cover;border-radius:15px}.click{justify-self:center;padding:10px 16px;border:1px solid #ffd7008a;border-radius:999px;color:var(--yellow);font-weight:bold;letter-spacing:.15em}.facts{display:flex;justify-content:space-between;gap:12px;border-top:1px solid #ffffff1c;padding-top:15px;color:#8e8a84;font-size:.68rem;letter-spacing:.08em;text-transform:uppercase}.hidden{display:none!important}.case-hero{display:grid;grid-template-columns:minmax(0,.82fr) minmax(0,1fr);gap:clamp(26px,5vw,60px);align-items:end;padding:38px 0 42px}.open-case{position:relative;width:min(100%,450px);aspect-ratio:1;justify-self:center;isolation:isolate}.cover{position:relative;z-index:2;width:78%;height:100%;object-fit:cover;border:5px solid var(--violet);border-radius:21px;box-shadow:0 20px 50px #0008,0 0 42px #8a2be238}.disc{position:absolute;z-index:1;right:1.5%;top:18%;width:54%;aspect-ratio:1;overflow:hidden;border:3px solid #e8e9ecbb;border-radius:50%;background:radial-gradient(circle at 50% 50%,#070709 0 6%,#bfc2c8 6.5% 8%,#1a1b20 8.5% 14%,transparent 14.5%),conic-gradient(from 210deg,#a3a7ad,#f3f3f1,#70747b,#e5e6e4,#777b82,#edede9,#a1a3a8);box-shadow:0 18px 30px #0008,inset 0 0 0 1px #fff7;transform:rotate(8deg)}.disc img{position:absolute;inset:18%;width:64%;height:64%;object-fit:cover;border-radius:50%;filter:saturate(.76) contrast(1.06)}.disc:after{content:"";position:absolute;inset:0;border-radius:50%;background:repeating-radial-gradient(circle at center,transparent 0 7px,#ffffff1a 8px 9px,transparent 10px 14px);mix-blend-mode:overlay}.hub{position:absolute;z-index:3;left:50%;top:50%;width:16%;aspect-ratio:1;border:4px solid #dad9d2;border-radius:50%;background:#0b0b0d;box-shadow:0 0 0 3px #0006;transform:translate(-50%,-50%)}.hero-copy h1{font-size:clamp(3.7rem,9vw,6.2rem)}.eyebrow,.section{margin:0;color:var(--yellow);font-size:.7rem;font-weight:bold;letter-spacing:.15em;text-transform:uppercase}.subtitle{color:#d6d1dd;font-size:1.08rem}.artist{color:var(--yellow);font-weight:bold;letter-spacing:.1em}.dedication{color:#aaa6a1}.button,.panel-button{display:inline-flex;align-items:center;justify-content:center;gap:7px;min-height:42px;padding:0 14px;border:1px solid #ffffff40;border-radius:5px;background:#242326;color:var(--paper);font-weight:bold;text-decoration:none;cursor:pointer}.button.primary{border-color:var(--yellow);background:var(--yellow);color:#211907}.case-book-button{width:100%;display:grid;grid-template-columns:auto 1fr auto;align-items:center;gap:13px;margin:-12px 0 28px;padding:15px 17px;border:1px solid #ffd7007a;border-left:5px solid var(--yellow);border-radius:12px;background:linear-gradient(100deg,#ffd7001a,#8a2be22b);color:var(--paper);text-align:left;font-weight:bold;cursor:pointer}.case-book-button small{display:block;color:#c7c2ba;font-weight:normal}.book{margin:-13px 0 30px;padding:clamp(16px,3vw,28px);border:1px solid #ffffff29;border-left:8px solid var(--yellow);border-radius:0 13px 13px 0;background:#e8e1d0;color:#241e18;box-shadow:16px 18px 0 #8a2be257,0 25px 45px #0007}.book-page{min-height:260px;padding:clamp(18px,4vw,36px);border:1px solid #2c22183d;background:linear-gradient(110deg,#ffffffb8,#e3d7c3b8),repeating-linear-gradient(0deg,transparent 0 29px,#47342212 30px 31px);box-shadow:inset 16px 0 20px #3d2a1814}.book-page h2{color:#201a16;font-size:clamp(2.6rem,6vw,4.3rem)}.book-page p{max-width:670px;margin:0;color:#413528;white-space:pre-wrap;font-size:1rem;line-height:1.72}.book-page img{display:block;width:min(100%,500px);max-height:440px;margin-top:24px;object-fit:cover;border:8px solid #fbf7ed;box-shadow:0 9px 18px #2f221538}.book-controls,.presentation-controls{display:grid;grid-template-columns:1fr auto 1fr;gap:10px;align-items:center;margin-top:15px}.book-controls span{color:#675845;font-size:.74rem;font-style:italic;text-align:center}.book-controls button,.presentation-controls button{min-height:40px;border:1px solid #584225;border-radius:4px;background:#312417;color:#f8edcd;font-weight:bold;cursor:pointer}.book-controls button:last-child,.presentation-controls button:last-child{grid-column:3}.book-controls button:disabled,.presentation-controls button:disabled{opacity:.35;cursor:not-allowed}.onboarding,.presentation,.panel{margin:28px 0;padding:clamp(22px,4vw,40px);border:1px solid #ffffff1f;border-left:6px solid var(--violet);border-radius:16px;background:#1c1c1ee0;box-shadow:0 20px 35px #0004}.onboarding{border-color:#35a9a76e;border-left-color:var(--aqua);background:radial-gradient(circle at 95% 0%,#35a9a733,transparent 26rem),#15191b}.onboarding h2,.presentation h2,.panel h2{font-size:clamp(2.5rem,6vw,4.1rem)}.onboarding p:not(.section),.presentation>p:not(.section),.panel>p:not(.section){max-width:710px;color:#d2cfca;line-height:1.7}.onboarding audio,.slide audio,.media audio{display:block;width:min(100%,500px);margin:14px 0}.actions,.presentation-actions{display:flex;flex-wrap:wrap;gap:10px}.presentation-player{margin:-13px 0 30px;padding:clamp(16px,3vw,28px);border:1px solid #8a2be2b3;border-left:8px solid var(--violet);border-radius:0 16px 16px 0;background:#18151e;box-shadow:17px 19px 0 #35a9a73d,0 25px 45px #0008}.slide{min-height:280px;padding:clamp(18px,4vw,38px);border:1px solid #ffffff1f;background:radial-gradient(circle at 90% 0%,#8a2be240,transparent 28rem),#111114}.slide h2{font-size:clamp(2.5rem,6vw,4.2rem)}.slide p:not(.section){max-width:690px;color:#d2cfca;white-space:pre-wrap;line-height:1.72}.slide img{display:block;width:min(100%,590px);max-height:490px;margin:20px 0;object-fit:cover;border:4px solid var(--violet);box-shadow:0 16px 28px #0006}.presentation-controls button{border-color:#ffffff40;background:#242326}.presentation-controls .auto{border-color:var(--aqua);color:#0d1818;background:var(--aqua)}.media-toggle{display:inline-flex;gap:4px;padding:4px;border:1px solid #ffffff29;border-radius:999px;background:#111116}.media-toggle button{border:0;border-radius:999px;background:transparent;color:#aaa6a1;padding:7px 12px;font-weight:bold;cursor:pointer}.media-toggle button.active{background:linear-gradient(135deg,#9f43f0,#7121bd);color:var(--paper)}.film{position:relative;overflow:hidden;aspect-ratio:16/9;width:min(100%,640px);margin-top:12px;border:1px solid #35a9a777;border-radius:8px;background:#0b0b0d}.film iframe{width:100%;height:100%;border:0}.track{padding:18px 0;border-top:1px solid #ffffff21}.track h3{margin:0;color:var(--paper)}.track small{display:block;margin-top:8px;color:#aaa6a1}.gallery{display:grid;grid-template-columns:repeat(12,1fr);gap:10px;margin-top:24px}.gallery figure{position:relative;overflow:hidden;grid-column:span 4;min-height:170px;margin:0;border:1px solid #ffffff24;border-radius:10px;background:#202023}.gallery figure:first-child{grid-column:span 7;grid-row:span 2}.gallery figure:nth-child(2),.gallery figure:nth-child(3){grid-column:span 5}.gallery img{width:100%;height:100%;min-height:170px;object-fit:cover}.gallery figcaption{position:absolute;left:0;right:0;bottom:0;padding:8px 10px;background:linear-gradient(transparent,#000d);color:var(--yellow);font-size:.64rem;letter-spacing:.1em;text-transform:uppercase}.pass{margin:28px 0;padding:17px;border:1px solid #35a9a76e;border-radius:10px;background:#35a9a712}.pass strong{color:#c4f0ec}.feedback{margin:9px 0 0;color:var(--yellow);font-size:.82rem}.builder-link{display:inline-flex;margin-top:16px;color:#f5e1a3;font-weight:bold}.note{color:#9c9992;font-size:.78rem}.fiction{display:flex;gap:8px;color:#aaa6a1;font-size:.78rem;line-height:1.45}@media(max-width:740px){.shell{padding:18px 18px 90px}.entry{grid-template-columns:1fr;padding:32px 0 65px;gap:30px}.entry-copy h1{font-size:clamp(3.8rem,19vw,6.3rem)}.facts{display:grid;gap:8px}.case-hero{grid-template-columns:1fr;padding-top:28px}.open-case{width:min(100%,510px)}.book-controls,.presentation-controls{grid-template-columns:1fr 1fr}.book-controls span{display:none}.book-controls button:last-child,.presentation-controls button:last-child{grid-column:auto}.gallery figure,.gallery figure:first-child,.gallery figure:nth-child(2),.gallery figure:nth-child(3){grid-column:span 12;grid-row:auto;min-height:220px}}@media(prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important;scroll-behavior:auto!important}}
</style></head><body><main class="shell"><header class="brand"><span>JEWEL-CASE EXPERIENCE</span><span>FREE TO OPEN & SHARE</span></header><section id="entry" class="entry"><div class="entry-copy"><p id="entryLabel" class="eyebrow"></p><h1 id="entryHeading"></h1><p id="entryDescription"></p></div><button id="openCase" class="cover-button" aria-label="Open jewel case"><span class="cover-frame"><img id="entryCover" alt="Experience cover"/></span><span class="click">CLICK ON ME ↓</span></button><div class="facts"><span>CASE / 01 — cover first</span><span id="itemCount"></span><span>RELEASE / free to share</span></div></section><section id="experience" class="hidden"><div class="case-hero"><div class="open-case"><img id="cover" class="cover" alt="Experience cover"/><div class="disc"><img id="discArt" alt=""/><span class="hub"></span></div></div><div class="hero-copy"><p id="heroKind" class="eyebrow"></p><h1 id="title"></h1><p id="subtitle" class="subtitle"></p><p id="artist" class="artist"></p><p id="dedication" class="dedication"></p><a id="artistSupport" class="button primary hidden" target="_blank" rel="noreferrer">Support the artist</a></div></div><button id="openBook" class="case-book-button"><span>▤</span><span><strong id="bookLabel">Pull out the liner book</strong><small>Open lyrics or chapters, images, mythology, messages, and extra pages.</small></span><span>⌄</span></button><section id="book" class="book hidden"><div class="book-page"><p id="bookNumber" class="section"></p><h2 id="bookTitle"></h2><p id="bookBody"></p><img id="bookImage" class="hidden" alt="Liner book artwork"/></div><div class="book-controls"><button id="previousBook">← Previous</button><span>Pull gently through the pages</span><button id="nextBook">Next →</button></div></section><section id="onboarding" class="onboarding hidden"><div><p class="section">WELCOME GUIDE / OPTIONAL</p><h2 id="welcomeTitle"></h2><p id="welcomeMessage"></p></div><audio id="welcomeAudio" class="hidden" controls preload="metadata"></audio><div class="actions"><button id="explore" class="button">Explore on my own</button><button id="guide" class="button primary">Guide me through it →</button></div></section><section class="presentation"><p class="section">GUIDED MODE / OPTIONAL</p><h2>Present the case your way.</h2><p>Follow the selected sequence manually, or start an automatic visual slide show. Audio remains under the listener’s control.</p><div class="presentation-actions"><button id="togglePresentation" class="button">Open presentation</button><button id="passCase" class="button">Pass the case on</button></div><p id="feedback" class="feedback"></p></section><section id="presentationPlayer" class="presentation-player hidden"><div class="slide"><p id="slideNumber" class="section"></p><h2 id="slideTitle"></h2><img id="slideImage" class="hidden" alt="Presentation visual"/><p id="slideBody"></p><audio id="slideAudio" class="hidden" controls preload="metadata"></audio></div><div class="presentation-controls"><button id="previousSlide">← Previous</button><button id="autoSlide">Start auto</button><button id="nextSlide">Next →</button></div></section><section class="panel"><p class="section">I / STORY OR DEDICATION</p><h2>A keepsake, not a feed.</h2><p id="story"></p><div class="fiction">◇ Any metaphysical or transformation language is presented as creative mythology and speculative fiction.</div></section><section class="panel"><p id="sequenceLabel" class="section"></p><h2 id="sequenceHeading"></h2><div id="tracks"></div></section><section class="panel"><p class="section">III / VISUAL STORY</p><h2>Images held inside the case.</h2><p>Use images to illustrate a story, preserve an event, or expand the world of the experience.</p><div id="gallery" class="gallery"></div></section><section class="pass"><strong>PASS THE CASE ON</strong><p>Share this free experience with someone else. A hosted public link can become a square social preview and support future referral rewards.</p><button id="passCaseBottom" class="button">Copy invite</button><br/><a href="https://buymeacoffee.com/abcc" class="builder-link" target="_blank" rel="noreferrer">Get the AABC Album Builder ↗</a></section></section></main><script>const data=${json};const types={album:{label:"Album",entry:"Seven-track album reliquary",head:"A record<br>for the hands.",item:"track",desc:"seven signals, a visual sequence, liner-note mythology, and one direct route back to the artist."},"birthday-card":{label:"Birthday Card",entry:"Birthday keepsake case",head:"A gift<br>to open.",item:"moment",desc:"a personal message, photographs, spoken memories, and a small world made for one person."},invitation:{label:"Invitation",entry:"Invitation keepsake case",head:"An invitation<br>to keep.",item:"moment",desc:"event details, a welcome message, images, optional sound, and one clear place to respond."},programme:{label:"Programme",entry:"Programme keepsake case",head:"A programme<br>to explore.",item:"section",desc:"a running order, speakers or performers, visual material, and a keepsake record of the event."},"childrens-story":{label:"Children’s Story",entry:"Illustrated story case",head:"A story<br>to enter.",item:"chapter",desc:"narrated chapters, illustrated pages, readable words, and a world that can be opened again and again."},"bedtime-story":{label:"Bedtime Story",entry:"Bedtime story case",head:"A story<br>for sleep.",item:"chapter",desc:"gentle narrated chapters, illustrated pages, and text that remains available if sound is turned off."},audiobook:{label:"Audiobook",entry:"Audiobook case",head:"A book<br>to hear.",item:"chapter",desc:"spoken chapters, transcripts, visual plates, and notes gathered into a shareable listening object."}};const kind=types[data.experienceType]||types.album;let pages=[],bookIndex=0,slides=[],slideIndex=0,autoTimer=0;const $=id=>document.getElementById(id);function safe(v){return typeof v==="string"?v:""}function setImage(id,url,alt){const el=$(id);el.src=url;el.alt=alt||""}function playTap(){try{const C=window.AudioContext||window.webkitAudioContext;if(!C)return;const c=new C(),t=c.currentTime,g=c.createGain();g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.16,t+.004);g.gain.exponentialRampToValueAtTime(.0001,t+.12);g.connect(c.destination);const o=c.createOscillator(),og=c.createGain();o.type="triangle";o.frequency.setValueAtTime(170,t);o.frequency.exponentialRampToValueAtTime(82,t+.09);og.gain.setValueAtTime(.72,t);og.gain.exponentialRampToValueAtTime(.0001,t+.105);o.connect(og).connect(g);const n=c.createBufferSource(),ng=c.createGain(),b=c.createBuffer(1,Math.floor(c.sampleRate*.035),c.sampleRate),a=b.getChannelData(0);for(let i=0;i<a.length;i++)a[i]=(Math.random()*2-1)*(1-i/a.length);n.buffer=b;ng.gain.setValueAtTime(.34,t);ng.gain.exponentialRampToValueAtTime(.0001,t+.035);n.connect(ng).connect(g);o.start(t);n.start(t);o.stop(t+.12);n.stop(t+.04);setTimeout(()=>c.close(),250)}catch(e){}}function youtube(value){try{const u=new URL(value),h=u.hostname.replace(/^www\./,"");const id=h==="youtu.be"?u.pathname.split("/").filter(Boolean)[0]:(h.endsWith("youtube.com")?(u.searchParams.get("v")||(u.pathname.match(/^\/(?:embed|shorts)\/([^/?]+)/)||[])[1]):"");return id&&/^[A-Za-z0-9_-]{6,}$/.test(id)?"https://www.youtube-nocookie.com/embed/"+id+"?rel=0":""}catch(e){return""}}function derivedPages(){return[{title:data.title||kind.label,body:data.dedication||data.story,imageUrl:data.coverUrl||""},...(data.bookPages||[]).filter(p=>safe(p.title)||safe(p.body)||safe(p.imageUrl)),...(data.tracks||[]).map((t,i)=>({title:String(i+1).padStart(2,"0")+" / "+(t.title||kind.item+" "+(i+1)),body:t.lyrics||t.note||t.subtitle||"",imageUrl:""})),...(data.gallery||[]).filter(Boolean).map((image,i)=>({title:String(i+1).padStart(2,"0")+" / Visual plate",body:"A visual page from this jewel-case experience.",imageUrl:image}))]}function derivedSlides(){const p=[{title:data.title||kind.label,body:data.dedication||data.story,imageUrl:data.coverUrl||"",audioUrl:""},...(data.bookPages||[]).map(x=>({title:x.title,body:x.body,imageUrl:x.imageUrl||"",audioUrl:""}))],v=(data.gallery||[]).filter(Boolean).map((image,i)=>({title:"Visual plate "+String(i+1).padStart(2,"0"),body:"A visual page from this jewel-case experience.",imageUrl:image,audioUrl:""})),c=(data.tracks||[]).map((t,i)=>({title:t.title||kind.item+" "+(i+1),body:t.lyrics||t.note||t.subtitle||"",imageUrl:"",audioUrl:t.audioUrl||""}));const source=(data.presentationItems||[]).map(item=>item.kind==="book"?p[item.index]:item.kind==="visual"?v[item.index]:c[item.index]).filter(Boolean);return source.length?source:p.slice(0,1)}function renderBook(){const p=pages[Math.min(bookIndex,pages.length-1)]||{};$("bookNumber").textContent="PAGE "+String(bookIndex+1).padStart(2,"0")+" / "+String(pages.length).padStart(2,"0");$("bookTitle").textContent=p.title||"Untitled page";$("bookBody").textContent=p.body||"";const image=$("bookImage");if(p.imageUrl){image.src=p.imageUrl;image.alt=p.title||"Liner book artwork";image.classList.remove("hidden")}else image.classList.add("hidden");$("previousBook").disabled=bookIndex===0;$("nextBook").disabled=bookIndex>=pages.length-1)}function renderSlide(){const s=slides[Math.min(slideIndex,slides.length-1)]||{};$("slideNumber").textContent="PRESENTATION / "+String(slideIndex+1).padStart(2,"0")+" OF "+String(slides.length).padStart(2,"0");$("slideTitle").textContent=s.title||"Untitled slide";$("slideBody").textContent=s.body||"";const image=$("slideImage"),audio=$("slideAudio");if(s.imageUrl){image.src=s.imageUrl;image.alt=s.title||"Presentation visual";image.classList.remove("hidden")}else image.classList.add("hidden");if(s.audioUrl){audio.src=s.audioUrl;audio.classList.remove("hidden")}else{audio.pause();audio.removeAttribute("src");audio.classList.add("hidden")}$("previousSlide").disabled=slideIndex===0;$("nextSlide").disabled=slideIndex>=slides.length-1}function addMedia(t,target){const embed=youtube(t.filmClipUrl||"");if(!embed){if(t.audioUrl){const a=document.createElement("audio");a.controls=true;a.preload="metadata";a.src=t.audioUrl;target.append(a)}return}const wrap=document.createElement("div"),tabs=document.createElement("div"),audioPanel=document.createElement("div"),filmPanel=document.createElement("div"),aButton=document.createElement("button"),fButton=document.createElement("button");wrap.className="media";tabs.className="media-toggle";aButton.textContent="Audio";fButton.textContent="Film Clip";audioPanel.hidden=false;filmPanel.hidden=true;if(t.audioUrl){const a=document.createElement("audio");a.controls=true;a.preload="metadata";a.src=t.audioUrl;audioPanel.append(a)}else audioPanel.textContent="No audio source added yet.";function select(mode){const film=mode==="film";audioPanel.hidden=film;filmPanel.hidden=!film;aButton.classList.toggle("active",!film);fButton.classList.toggle("active",film);if(film&&!filmPanel.firstChild){const frame=document.createElement("div"),i=document.createElement("iframe");frame.className="film";i.title="Film clip";i.loading="lazy";i.allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";i.allowFullscreen=true;i.src=embed;frame.append(i);filmPanel.append(frame)}}aButton.onclick=()=>select("audio");fButton.onclick=()=>select("film");tabs.append(aButton,fButton);wrap.append(tabs,audioPanel,filmPanel);target.append(wrap);select("audio")}function render(){const cover=safe(data.coverUrl)||"";setImage("entryCover",cover,(data.title||kind.label)+" cover");setImage("cover",cover,(data.title||kind.label)+" cover");setImage("discArt",cover,"");$("entryLabel").textContent=kind.entry;$("entryHeading").innerHTML=kind.head;$("entryDescription").textContent="A framed shareable object: "+kind.desc;$("itemCount").textContent="INDEX / "+String((data.tracks||[]).length).padStart(2,"0")+" — "+kind.item+"s held in order";$("heroKind").textContent="Interactive "+kind.label.toLowerCase()+" edition";$("title").textContent=data.title||kind.label;$("subtitle").textContent=data.subtitle||"";$("artist").textContent=data.artist?"BY "+data.artist:"";$("dedication").textContent=data.dedication||"";const support=$("artistSupport");if(data.supportUrl){support.href=data.supportUrl;support.classList.remove("hidden")}else support.classList.add("hidden");$("story").textContent=data.story||"";$("welcomeTitle").textContent=data.onboardingTitle||"Welcome to the case";$("welcomeMessage").textContent=data.onboardingMessage||"Explore freely, pull out the liner book, or choose a guided presentation.";const wa=$("welcomeAudio");if(data.onboardingAudioUrl){wa.src=data.onboardingAudioUrl;wa.classList.remove("hidden")}else wa.classList.add("hidden");$("sequenceLabel").textContent="II / "+kind.label.toUpperCase()+" SEQUENCE";$("sequenceHeading").textContent=data.experienceType==="album"?"Play the record in its own order.":"Open each "+kind.item+" in its own order.";const tracks=$("tracks");tracks.replaceChildren();(data.tracks||[]).forEach((t,i)=>{const row=document.createElement("article"),h=document.createElement("h3"),p=document.createElement("p"),small=document.createElement("small");row.className="track";h.textContent=String(i+1).padStart(2,"0")+" / "+(t.title||kind.item+" "+(i+1));p.textContent=t.subtitle||"";small.textContent=t.lyrics||t.note||"";row.append(h,p);addMedia(t,row);row.append(small);tracks.append(row)});const gallery=$("gallery");gallery.replaceChildren();(data.gallery||[]).filter(Boolean).forEach((src,i)=>{const f=document.createElement("figure"),img=document.createElement("img"),c=document.createElement("figcaption");img.src=src;img.alt="Visual plate "+(i+1);c.textContent=String(i+1).padStart(2,"0")+" / visual plate";f.append(img,c);gallery.append(f)});pages=derivedPages();slides=derivedSlides();renderBook();renderSlide()}function passCase(){const url=safe(data.publicAlbumUrl)||location.href,copy="Open "+(data.title||kind.label)+": "+url;if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(copy).then(()=>$("feedback").textContent="Invite copied — pass the case on.").catch(()=>$("feedback").textContent="Copy this link: "+url)}else $("feedback").textContent="Copy this link: "+url}function stopAuto(){clearInterval(autoTimer);autoTimer=0;$("autoSlide").textContent="Start auto";$("autoSlide").classList.remove("auto")}$("openCase").onclick=()=>{playTap();$("entry").classList.add("hidden");$("experience").classList.remove("hidden");if(data.onboardingEnabled)$("onboarding").classList.remove("hidden")};$("openBook").onclick=()=>$("book").classList.toggle("hidden");$("previousBook").onclick=()=>{bookIndex=Math.max(0,bookIndex-1);renderBook()};$("nextBook").onclick=()=>{bookIndex=Math.min(pages.length-1,bookIndex+1);renderBook()};$("explore").onclick=()=>$("onboarding").classList.add("hidden");$("guide").onclick=()=>{$("onboarding").classList.add("hidden");$("presentationPlayer").classList.remove("hidden");$("togglePresentation").textContent="Close presentation"};$("togglePresentation").onclick=()=>{const open=$("presentationPlayer").classList.toggle("hidden");$("togglePresentation").textContent=open?"Open presentation":"Close presentation";stopAuto()};$("previousSlide").onclick=()=>{stopAuto();slideIndex=Math.max(0,slideIndex-1);renderSlide()};$("nextSlide").onclick=()=>{stopAuto();slideIndex=Math.min(slides.length-1,slideIndex+1);renderSlide()};$("autoSlide").onclick=()=>{if(autoTimer){stopAuto();return}if(slides.length<2)return;$("autoSlide").textContent="Pause auto";$("autoSlide").classList.add("auto");autoTimer=setInterval(()=>{slideIndex=(slideIndex+1)%slides.length;renderSlide()},Math.max(2000,Number(data.presentationAutoAdvanceMs)||6000))};$("passCase").onclick=passCase;$("passCaseBottom").onclick=passCase;render();</script></body></html>`;
}


function AppLogo() {
  return <img className="app-logo" src={ASSETS.mark} alt="Album Builder mark" />;
}

export default function Home() {
  const [album, setAlbum] = useState<AlbumData>(() => {
    try {
      const saved = localStorage.getItem(DRAFT_STORAGE_KEY) || localStorage.getItem(LEGACY_DRAFT_KEY);
      if (saved) return normaliseAlbum(JSON.parse(saved));
    } catch {
      // Fallback to default
    }
    return defaultAlbum;
  });
  const [projects, setProjects] = useState<ProjectSlot[]>(() => {
    try {
      const raw = localStorage.getItem(PROJECTS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as ProjectSlot[];
        if (Array.isArray(parsed) && parsed.length) return parsed;
      }
    } catch {
      // ignore
    }
    return [
      { id: "slot-default", name: defaultAlbum.title, updatedAt: new Date().toISOString(), data: defaultAlbum },
      { id: "slot-carlos", name: PRESET_TEMPLATES["carlos-showcase"].data.title, updatedAt: new Date().toISOString(), data: PRESET_TEMPLATES["carlos-showcase"].data },
    ];
  });
  const [activeProjectId, setActiveProjectId] = useState<string>(() => localStorage.getItem(ACTIVE_PROJECT_ID_KEY) || "slot-default");
  const [projectStatus, setProjectStatus] = useState("");
  const [opened, setOpened] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [studioOpen, setStudioOpen] = useState(false);
  // Personal Creator Mode unlocked by default for Damien's phone
  const [creatorUnlocked] = useState(true);
  const [installModalOpen, setInstallModalOpen] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<InstallPromptEvent | null>(null);
  const [activeTrack, setActiveTrack] = useState(0);
  const [mediaModes, setMediaModes] = useState<Record<number, "audio" | "film">>({});
  const [filmClipLoading, setFilmClipLoading] = useState<Record<number, boolean>>({});
  const [linerBookOpen, setLinerBookOpen] = useState(false);
  const [linerBookPage, setLinerBookPage] = useState(0);
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const [presentationOpen, setPresentationOpen] = useState(false);
  const [presentationPlaying, setPresentationPlaying] = useState(false);
  const [presentationPage, setPresentationPage] = useState(0);
  const [shareFeedback, setShareFeedback] = useState("");

  // Hydrate from IndexedDB on mount (supports large phone audio/photo data URLs)
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const savedDraft = await idbGet<AlbumData>(DRAFT_STORAGE_KEY);
      if (!cancelled && savedDraft) setAlbum(normaliseAlbum(savedDraft));
      const savedProjects = await idbGet<ProjectSlot[]>(PROJECTS_STORAGE_KEY);
      if (!cancelled && Array.isArray(savedProjects) && savedProjects.length) setProjects(savedProjects);
    })();
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as InstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    return () => {
      cancelled = true;
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
    };
  }, []);

  // Auto-save current draft + active project slot on every edit
  useEffect(() => {
    try {
      const json = JSON.stringify(album);
      localStorage.setItem(DRAFT_STORAGE_KEY, json);
      localStorage.setItem(LEGACY_DRAFT_KEY, json);
    } catch {
      // Quota exceeded when large audio/photos are attached; IndexedDB below handles full payload
    }
    void idbSet(DRAFT_STORAGE_KEY, album);
  }, [album]);

  const persistProjects = (next: ProjectSlot[], nextActiveId = activeProjectId) => {
    setProjects(next);
    setActiveProjectId(nextActiveId);
    try {
      localStorage.setItem(ACTIVE_PROJECT_ID_KEY, nextActiveId);
      localStorage.setItem(PROJECTS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // IndexedDB stores unlimited project blobs
    }
    void idbSet(PROJECTS_STORAGE_KEY, next);
  };

  const experience = EXPERIENCE_TYPES[album.experienceType] || EXPERIENCE_TYPES.album;
  const linerBookPages = useMemo<BookPage[]>(() => [
    {
      title: album.title || experience.label,
      body: album.dedication || album.story,
      imageUrl: album.coverUrl,
    },
    ...album.bookPages.filter((page) => page.title.trim() || page.body.trim() || page.imageUrl.trim()),
    ...album.tracks.map((track, index) => ({
      title: `${String(index + 1).padStart(2, "0")} / ${track.title || `${experience.itemLabel} ${index + 1}`}`,
      body: track.lyrics || track.note || track.subtitle,
      imageUrl: "",
    })),
    ...album.gallery.filter(Boolean).map((image, index) => ({
      title: `${String(index + 1).padStart(2, "0")} / Visual plate`,
      body: "A visual page from this jewel-case experience.",
      imageUrl: image,
    })),
  ], [album, experience]);
  const activeLinerBookPage = linerBookPages[Math.min(linerBookPage, linerBookPages.length - 1)];
  const presentationSlides = useMemo(() => {
    const pages = [
      { kind: "book" as const, title: album.title || experience.label, body: album.dedication || album.story, imageUrl: album.coverUrl, audioUrl: "" },
      ...album.bookPages.map((page) => ({ kind: "book" as const, title: page.title, body: page.body, imageUrl: page.imageUrl, audioUrl: "" })),
    ];
    const visuals = album.gallery.filter(Boolean).map((image, index) => ({ kind: "visual" as const, title: `Visual plate ${String(index + 1).padStart(2, "0")}`, body: "A visual page from this jewel-case experience.", imageUrl: image, audioUrl: "" }));
    const chapters = album.tracks.map((track, index) => ({ kind: "chapter" as const, title: track.title || `${experience.itemLabel} ${index + 1}`, body: track.lyrics || track.note || track.subtitle, imageUrl: "", audioUrl: track.audioUrl }));
    const configured = (album.presentationItems.length ? album.presentationItems : [{ kind: "book" as const, index: 0 }])
      .map((item) => item.kind === "book" ? pages[item.index] : item.kind === "visual" ? visuals[item.index] : chapters[item.index])
      .filter((slide): slide is NonNullable<typeof slide> => Boolean(slide));
    return configured.length ? configured : pages.slice(0, 1);
  }, [album, experience]);
  const activePresentationSlide = presentationSlides[Math.min(presentationPage, presentationSlides.length - 1)];

  const progressLabel = useMemo(
    () => `${album.tracks.filter((track) => track.audioUrl.trim()).length}/${album.tracks.length} ${experience.itemLabel}${album.tracks.length === 1 ? "" : "s"} with audio`,
    [album.tracks, experience],
  );

  const updateAlbum = <K extends keyof AlbumData>(key: K, value: AlbumData[K]) => {
    setAlbum((previous) => ({ ...previous, [key]: value }));
  };

  const updateTrack = (index: number, key: keyof Track, value: string) => {
    setAlbum((previous) => ({
      ...previous,
      tracks: previous.tracks.map((track, trackIndex) =>
        trackIndex === index ? { ...track, [key]: value } : track,
      ),
    }));
  };

  const addTrack = () => {
    setAlbum((previous) => ({
      ...previous,
      tracks: [...previous.tracks, newTrack(previous.tracks.length + 1)],
    }));
  };

  const removeTrack = (index: number) => {
    setAlbum((previous) => {
      if (previous.tracks.length <= 1) return previous;
      return {
        ...previous,
        tracks: previous.tracks.filter((_, trackIndex) => trackIndex !== index),
      };
    });
    setActiveTrack((prev) => Math.max(0, Math.min(prev, album.tracks.length - 2)));
  };

  const moveTrack = (index: number, direction: -1 | 1) => {
    setAlbum((previous) => {
      const target = index + direction;
      if (target < 0 || target >= previous.tracks.length) return previous;
      const next = [...previous.tracks];
      [next[index], next[target]] = [next[target], next[index]];
      return { ...previous, tracks: next };
    });
  };

  const replaceCover = async (file?: File) => {
    if (!file) return;
    const dataUrl = await fileToDataUrl(file);
    if (dataUrl) updateAlbum("coverUrl", dataUrl);
  };

  const replaceTrackAudio = async (index: number, file?: File) => {
    if (!file) return;
    const dataUrl = await fileToDataUrl(file);
    if (dataUrl) {
      updateTrack(index, "audioUrl", dataUrl);
      setProjectStatus(`Loaded audio "${file.name}" into Track ${String(index + 1).padStart(2, "0")}.`);
    }
  };

  const replaceWelcomeAudio = async (file?: File) => {
    if (!file) return;
    const dataUrl = await fileToDataUrl(file);
    if (dataUrl) updateAlbum("onboardingAudioUrl", dataUrl);
  };

  const replaceBookPageImage = async (index: number, file?: File) => {
    if (!file) return;
    const dataUrl = await fileToDataUrl(file);
    if (dataUrl) updateBookPage(index, "imageUrl", dataUrl);
  };

  const replaceGalleryImage = async (index: number, file?: File) => {
    if (!file) return;
    const dataUrl = await fileToDataUrl(file);
    if (!dataUrl) return;
    setAlbum((previous) => ({
      ...previous,
      gallery: previous.gallery.map((image, imageIndex) => (imageIndex === index ? dataUrl : image)),
    }));
  };

  const saveCurrentToProjectLibrary = () => {
    const now = new Date().toISOString();
    const exists = projects.some((p) => p.id === activeProjectId);
    const next = exists
      ? projects.map((p) => (p.id === activeProjectId ? { ...p, name: album.title || p.name, updatedAt: now, data: album } : p))
      : [{ id: activeProjectId || makeId(), name: album.title || "Untitled Project", updatedAt: now, data: album }, ...projects];
    persistProjects(next, exists ? activeProjectId : next[0].id);
    setProjectStatus(`Saved "${album.title}" to your phone library (${new Date().toLocaleTimeString()}).`);
  };

  const selectProjectSlot = (id: string) => {
    const found = projects.find((p) => p.id === id);
    if (!found) return;
    setActiveProjectId(found.id);
    localStorage.setItem(ACTIVE_PROJECT_ID_KEY, found.id);
    setAlbum(normaliseAlbum(found.data));
    setProjectStatus(`Switched to project "${found.name}".`);
  };

  const createProjectFromPreset = (presetKey: string) => {
    const preset = PRESET_TEMPLATES[presetKey] || PRESET_TEMPLATES["new-album"];
    const cloned = normaliseAlbum(JSON.parse(JSON.stringify(preset.data)));
    const newSlot: ProjectSlot = {
      id: makeId(),
      name: cloned.title,
      updatedAt: new Date().toISOString(),
      data: cloned,
    };
    persistProjects([newSlot, ...projects], newSlot.id);
    setAlbum(cloned);
    setProjectStatus(`Created new ${preset.badge.toLowerCase()} project "${cloned.title}".`);
  };

  const duplicateCurrentProject = () => {
    const copyData = normaliseAlbum(JSON.parse(JSON.stringify(album)));
    copyData.title = `${album.title} (Copy)`;
    const dupSlot: ProjectSlot = {
      id: makeId(),
      name: copyData.title,
      updatedAt: new Date().toISOString(),
      data: copyData,
    };
    persistProjects([dupSlot, ...projects], dupSlot.id);
    setAlbum(copyData);
    setProjectStatus(`Duplicated as "${copyData.title}".`);
  };

  const deleteCurrentProject = () => {
    if (projects.length <= 1) {
      setProjectStatus("At least one project slot is kept in your library.");
      return;
    }
    const remaining = projects.filter((p) => p.id !== activeProjectId);
    persistProjects(remaining, remaining[0].id);
    setAlbum(normaliseAlbum(remaining[0].data));
    setProjectStatus(`Removed project. Active: "${remaining[0].name}".`);
  };

  const exportListenerHtml = () => {
    const output = buildStandaloneFile(absolutiseAlbum(album));
    downloadBlob(output, "text/html;charset=utf-8", `${safeFileName(album.title)}_Listener_Case.html`);
    setProjectStatus("Exported standalone Listener Experience (.html) — ready to send or host.");
  };

  const exportBuilderBackupJson = () => {
    const payload = JSON.stringify({ version: "aabc-jewel-case-v1", exportedAt: new Date().toISOString(), activeAlbum: album, projects }, null, 2);
    downloadBlob(payload, "application/json;charset=utf-8", `${safeFileName(album.title)}_Builder_Backup.json`);
    setProjectStatus("Exported full Builder Backup (.json).");
  };

  const importBuilderBackupJson = async (file?: File) => {
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (parsed && parsed.activeAlbum) {
        const norm = normaliseAlbum(parsed.activeAlbum);
        setAlbum(norm);
        if (Array.isArray(parsed.projects) && parsed.projects.length) {
          persistProjects(parsed.projects, parsed.projects[0].id);
        }
        setProjectStatus(`Imported backup "${norm.title}".`);
      } else {
        const norm = normaliseAlbum(parsed);
        setAlbum(norm);
        setProjectStatus(`Imported project "${norm.title}".`);
      }
    } catch {
      setProjectStatus("Could not parse JSON backup file.");
    }
  };

  const triggerHomeScreenInstall = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      setDeferredPrompt(null);
      return;
    }
    setInstallModalOpen(true);
  };

  const jumpTo = (id: string) => {
    setMenuOpen(false);
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const selectMediaMode = (index: number, mode: "audio" | "film") => {
    const currentMode = mediaModes[index] ?? "audio";
    if (currentMode === mode) return;
    setMediaModes((modes) => ({ ...modes, [index]: mode }));
    setFilmClipLoading((loading) => ({ ...loading, [index]: mode === "film" }));
  };

  const openJewelCase = () => {
    playJewelCaseTap();
    setLinerBookOpen(false);
    setOnboardingOpen(album.onboardingEnabled);
    setPresentationOpen(false);
    setPresentationPlaying(false);
    setPresentationPage(0);
    setOpened(true);
  };

  const addBookPage = () => {
    updateAlbum("bookPages", [
      ...album.bookPages,
      { title: `Page ${album.bookPages.length + 1}`, body: "Add a message, story, event detail, or any other content here.", imageUrl: "" },
    ]);
  };

  const removeBookPage = (index: number) => {
    updateAlbum("bookPages", album.bookPages.filter((_, pageIndex) => pageIndex !== index));
  };

  const updateBookPage = (index: number, key: keyof BookPage, value: string) => {
    updateAlbum("bookPages", album.bookPages.map((page, pageIndex) => pageIndex === index ? { ...page, [key]: value } : page));
  };

  const addPresentationItem = (item: PresentationItem) => {
    updateAlbum("presentationItems", [...album.presentationItems, item]);
  };

  const removePresentationItem = (index: number) => {
    updateAlbum("presentationItems", album.presentationItems.filter((_, itemIndex) => itemIndex !== index));
  };

  const movePresentationItem = (index: number, direction: -1 | 1) => {
    const destination = index + direction;
    if (destination < 0 || destination >= album.presentationItems.length) return;
    const next = [...album.presentationItems];
    [next[index], next[destination]] = [next[destination], next[index]];
    updateAlbum("presentationItems", next);
  };

  const presentationItemLabel = (item: PresentationItem) => {
    if (item.kind === "book") return item.index === 0 ? `Opening page — ${album.title || experience.label}` : `Liner page — ${album.bookPages[item.index - 1]?.title || `Page ${item.index}`}`;
    if (item.kind === "visual") return `Visual plate ${String(item.index + 1).padStart(2, "0")}`;
    return `${experience.itemLabel[0].toUpperCase()}${experience.itemLabel.slice(1)} ${String(item.index + 1).padStart(2, "0")} — ${album.tracks[item.index]?.title || "Untitled"}`;
  };

  const copyPassTheCaseLink = async () => {
    const url = album.publicAlbumUrl.trim() || window.location.href;
    const message = `Open ${album.title || experience.label}: ${url}`;
    try {
      await navigator.clipboard.writeText(message);
      setShareFeedback("Invite copied — pass the case on.");
    } catch {
      setShareFeedback(`Copy this link: ${url}`);
    }
  };

  useEffect(() => {
    if (!presentationPlaying || presentationSlides.length < 2) return;
    const timeout = window.setTimeout(() => {
      setPresentationPage((page) => (page + 1) % presentationSlides.length);
    }, Math.max(2000, album.presentationAutoAdvanceMs || 6000));
    return () => window.clearTimeout(timeout);
  }, [album.presentationAutoAdvanceMs, presentationPlaying, presentationPage, presentationSlides.length]);

  return (
    <main className="album-builder-shell">
      <div className="paper-noise" aria-hidden="true" />
      <div className="edge-archive-rail" aria-hidden="true"><span>ALBUM OBJECT // 07</span><i /></div>
      <header className="builder-header">
        <div className="brand-lockup">
          <AppLogo />
          <div>
            <p className="micro-label">Personal Mobile Studio · Unlocked</p>
            <p className="brand-name">AABC Jewel-Case Studio // 07</p>
          </div>
        </div>
        <div className="header-actions">
          <button type="button" className="header-action-btn studio-trigger-btn" onClick={() => setStudioOpen(true)}>
            <Settings2 size={15} />
            <span>Studio</span>
          </button>
          <button type="button" className="header-action-btn install-trigger-btn" onClick={triggerHomeScreenInstall}>
            <Smartphone size={15} />
            <span>Home Screen</span>
          </button>
          <div className="header-status">
            <span className="status-dot" />
            <span>PERSONAL / UNLOCKED</span>
          </div>
        </div>
      </header>

      {!opened ? (
        <section className="cover-state" aria-label="Album cover entry">
          <div className="cover-callout">
            <p className="micro-label">{experience.entryLabel}</p>
            <h1>{experience.heading[0]}<br />{experience.heading[1]}</h1>
            <p>
              A framed shareable object: {experience.description}
            </p>
          </div>
          <button className="cover-entry" onClick={openJewelCase} aria-label={`Open ${experience.label.toLowerCase()} jewel case`}>
            <span className="cover-frame">
              <img src={album.coverUrl} alt={`${album.title} cover preview`} />
              <span className="cover-corner top-left" />
              <span className="cover-corner bottom-right" />
            </span>
            <span className="click-prompt">CLICK ON ME <ChevronDown size={18} aria-hidden="true" /></span>
          </button>
          <div className="cover-facts" aria-label="Album builder features">
            <span>CAL / 01 — cover-first</span>
            <span>INDEX / {String(album.tracks.length).padStart(2, "0")} — {experience.itemLabel}s held in order</span>
            <span>RELEASE / free to share</span>
          </div>
        </section>
      ) : (
        <section className="album-view" aria-label="Opened album">
          <div className="album-hero">
            <div className="hero-index">
              <span>ALBUM DOSSIER</span>
              <span>01—{String(album.tracks.length).padStart(2, "0")}</span>
            </div>
            <div className="jewel-case-opened" aria-label="Opened jewel case with visible compact disc">
              <img className="persistent-cover" src={album.coverUrl} alt={`${album.title} cover`} />
              <div className="visible-disc" aria-label="Compact disc inside the case">
                <img src={album.coverUrl} alt="" />
                <span className="disc-groove groove-one" />
                <span className="disc-groove groove-two" />
                <span className="disc-hub" />
              </div>
            </div>
            <div className="hero-copy">
              <p className="micro-label">Interactive {experience.label.toLowerCase()} edition</p>
              <h1>{album.title}</h1>
              <p className="subtitle">{album.subtitle}</p>
              <p className="artist">BY {album.artist}</p>
              <p className="dedication">{album.dedication}</p>
              {album.supportUrl ? (
                <a className="support-button" href={album.supportUrl} target="_blank" rel="noreferrer">
                  <CircleDollarSign size={18} /> Support the Artist <ExternalLink size={15} />
                </a>
              ) : null}
            </div>
          </div>

          <button className="liner-book-trigger" type="button" onClick={() => { setLinerBookPage(0); setLinerBookOpen((open) => !open); }} aria-expanded={linerBookOpen}>
            <span className="liner-book-icon"><BookOpenText size={24} /></span>
            <span><strong>{linerBookOpen ? "Return liner book" : "Pull out the liner book"}</strong><small>Open lyrics or chapters, images, mythology, messages, and extra pages.</small></span>
            <ChevronDown size={20} className={linerBookOpen ? "book-is-open" : ""} aria-hidden="true" />
          </button>

          {linerBookOpen && activeLinerBookPage ? (
            <section className="liner-book" aria-label="Open liner book">
              <div className="liner-book-page">
                <p className="section-number">PAGE {String(Math.min(linerBookPage + 1, linerBookPages.length)).padStart(2, "0")} / {String(linerBookPages.length).padStart(2, "0")}</p>
                <h2>{activeLinerBookPage.title}</h2>
                <p>{activeLinerBookPage.body}</p>
                {activeLinerBookPage.imageUrl ? <img src={activeLinerBookPage.imageUrl} alt={`${activeLinerBookPage.title} artwork`} /> : null}
              </div>
              <div className="liner-book-controls">
                <button type="button" onClick={() => setLinerBookPage((page) => Math.max(0, page - 1))} disabled={linerBookPage === 0}><ChevronLeft size={18} /> Previous</button>
                <span>Pull gently through the pages</span>
                <button type="button" onClick={() => setLinerBookPage((page) => Math.min(linerBookPages.length - 1, page + 1))} disabled={linerBookPage >= linerBookPages.length - 1}>Next <ChevronRight size={18} /></button>
              </div>
            </section>
          ) : null}

          {onboardingOpen ? (
            <section className="onboarding-panel" aria-label="Welcome guide">
              <div><p className="section-number">WELCOME GUIDE / OPTIONAL</p><h2>{album.onboardingTitle || "Welcome to the case"}</h2><p>{album.onboardingMessage || "Explore freely, pull out the liner book, or choose a guided presentation."}</p></div>
              {album.onboardingAudioUrl ? <audio controls preload="metadata" src={album.onboardingAudioUrl} aria-label="Play welcome guide narration" /> : null}
              <div className="onboarding-actions"><button type="button" onClick={() => setOnboardingOpen(false)}>Explore on my own</button><button type="button" className="primary-onboarding-action" onClick={() => { setOnboardingOpen(false); setPresentationOpen(true); setPresentationPage(0); }}>Guide me through it <ChevronRight size={17} /></button></div>
            </section>
          ) : null}

          <section className="presentation-launch panel" id="presentation">
            <p className="section-number">GUIDED MODE / OPTIONAL</p>
            <h2>Present the case your way.</h2>
            <p>Choose the included pages in Creator Studio, then either step through them yourself or start an automatic visual slide show. Audio always stays under the listener’s control.</p>
            <div className="presentation-launch-actions"><button type="button" onClick={() => { setPresentationOpen((open) => !open); setPresentationPlaying(false); setPresentationPage(0); }}>{presentationOpen ? "Close presentation" : "Open presentation"}</button><button type="button" onClick={copyPassTheCaseLink}>Pass the case on</button></div>
            {shareFeedback ? <p className="share-feedback" role="status">{shareFeedback}</p> : null}
          </section>

          {presentationOpen && activePresentationSlide ? (
            <section className="presentation-player" aria-label="Guided presentation">
              <div className="presentation-slide">
                <p className="section-number">{activePresentationSlide.kind.toUpperCase()} / {String(Math.min(presentationPage + 1, presentationSlides.length)).padStart(2, "0")} OF {String(presentationSlides.length).padStart(2, "0")}</p>
                <h2>{activePresentationSlide.title}</h2>
                {activePresentationSlide.imageUrl ? <img src={activePresentationSlide.imageUrl} alt={`${activePresentationSlide.title} visual`} /> : null}
                <p>{activePresentationSlide.body}</p>
                {activePresentationSlide.audioUrl ? <audio controls preload="metadata" src={activePresentationSlide.audioUrl} aria-label={`Play ${activePresentationSlide.title}`} /> : null}
              </div>
              <div className="presentation-controls">
                <button type="button" onClick={() => setPresentationPage((page) => Math.max(0, page - 1))} disabled={presentationPage === 0}><ChevronLeft size={18} /> Previous</button>
                <button type="button" className={presentationPlaying ? "is-playing" : ""} onClick={() => setPresentationPlaying((playing) => !playing)}>{presentationPlaying ? "Pause auto" : "Start auto"}</button>
                <button type="button" onClick={() => setPresentationPage((page) => Math.min(presentationSlides.length - 1, page + 1))} disabled={presentationPage >= presentationSlides.length - 1}>Next <ChevronRight size={18} /></button>
              </div>
            </section>
          ) : null}

          <section className="story-panel panel" id="story">
            <p className="section-number">I / STORY OR DEDICATION</p>
            <h2>A listening object, not a playlist.</h2>
            <p>{album.story}</p>
            <div className="fiction-note"><Info size={17} /> Any metaphysical or transformation language entered here is presented as creative mythology and speculative fiction.</div>
          </section>

          <section className="tracks-panel" id="tracks">
            <div className="section-heading">
              <div>
                <p className="section-number">II / {experience.label.toUpperCase()} SEQUENCE</p>
                <h2>{album.experienceType === "album" ? "Play the record in its own order." : `Open each ${experience.itemLabel} in its own order.`}</h2>
              </div>
              <span className="sequence-label">{progressLabel}</span>
            </div>
            <div className="track-stack">
              {album.tracks.map((track, index) => (
                <article className={`track-card ${activeTrack === index ? "is-active" : ""}`} key={`${track.title}-${index}`}>
                  <button className="track-select" onClick={() => setActiveTrack(index)} aria-label={`Select ${track.title}`}>
                    <span className="track-number">{String(index + 1).padStart(2, "0")}</span>
                    <span className="track-name"><strong>{track.title}</strong><small>{track.subtitle}</small></span>
                    {activeTrack === index ? <Pause size={17} /> : <Play size={17} />}
                  </button>
                  <div className="track-detail">
                    {youtubeEmbedUrl(track.filmClipUrl) ? (
                      <div className="media-switcher">
                        <div className="media-toggle" role="tablist" aria-label={`${track.title} media`}>
                          <button type="button" role="tab" aria-selected={(mediaModes[index] ?? "audio") === "audio"} onClick={() => selectMediaMode(index, "audio")}>Audio</button>
                          <button type="button" role="tab" aria-selected={(mediaModes[index] ?? "audio") === "film"} onClick={() => selectMediaMode(index, "film")}>Film Clip <Video size={14} /></button>
                        </div>
                        {(mediaModes[index] ?? "audio") === "film" ? (
                          <div className={`film-frame ${filmClipLoading[index] ? "is-loading" : ""}`} aria-busy={filmClipLoading[index] ? "true" : "false"}>
                            <div className="film-loader" role="status"><span>Loading film clip…</span></div>
                            <iframe src={youtubeEmbedUrl(track.filmClipUrl)} title={`Film clip for ${track.title}`} loading="lazy" onLoad={() => setFilmClipLoading((loading) => ({ ...loading, [index]: false }))} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen />
                          </div>
                        ) : track.audioUrl ? (
                          <audio controls preload="metadata" src={track.audioUrl} aria-label={`Play ${track.title}`} />
                        ) : (
                          <p className="empty-audio"><Volume2 size={17} /> Add an audio URL or file in Creator Studio to activate this player.</p>
                        )}
                      </div>
                    ) : track.audioUrl ? (
                      <audio controls preload="metadata" src={track.audioUrl} aria-label={`Play ${track.title}`} />
                    ) : (
                      <p className="empty-audio"><Volume2 size={17} /> Add an audio URL or file in Creator Studio to activate this player.</p>
                    )}
                    <p>{track.note}</p>
                    {track.lyrics ? <pre className="track-lyrics-preview">{track.lyrics}</pre> : null}
                  </div>
                </article>
              ))}
            </div>
          </section>

          <section className="gallery-panel panel" id="gallery">
            <p className="section-number">III / VISUAL STORY</p>
            <h2>{album.experienceType === "album" ? "Seven evidence plates." : "Images held inside the case."}</h2>
            <p className="gallery-intro">Use images to move from close detail to wider scenes, illustrate a story, preserve an event, or expand the world of the experience.</p>
            <div className="gallery-grid">
              {album.gallery.map((image, index) => (
                <figure className={`gallery-tile tile-${index + 1}`} key={`${image}-${index}`}>
                  <img src={image} alt={`Album visual ${index + 1}`} />
                  <figcaption>{String(index + 1).padStart(2, "0")} / visual plate</figcaption>
                </figure>
              ))}
            </div>
          </section>

          {album.actionLabel || album.actionUrl || album.actionDetails ? (
            <section className="action-panel panel" id="action">
              <p className="section-number">IV / OPTIONAL NEXT STEP</p>
              <h2>{album.actionLabel || "A note from the maker"}</h2>
              {album.actionDetails ? <p>{album.actionDetails}</p> : null}
              {album.actionUrl ? <a className="support-button" href={album.actionUrl} target="_blank" rel="noreferrer">{album.actionLabel || "Open link"} <ExternalLink size={15} /></a> : null}
            </section>
          ) : null}

          <section className="metadata-panel panel" id="metadata">
            <p className="section-number">V / DELIVERY NOTES</p>
            <div className="metadata-grid">
              <div><span>FORM</span><strong>Standalone HTML</strong></div>
              <div><span>RELEASE MODEL</span><strong>Free sharing</strong></div>
              <div><span>CREATOR ACCESS</span><strong>Unlock-code access</strong></div>
              <div><span>PORTABILITY</span><strong>Browser-based</strong></div>
            </div>
            <a className="support-button builder-support" href={AABC_SUPPORT_URL} target="_blank" rel="noreferrer">
              <CircleDollarSign size={18} /> Built with AABC — Support the Album Builder <ExternalLink size={15} />
            </a>
          </section>
        </section>
      )}

      <button className="bicycle-trigger" onClick={() => setMenuOpen(true)} aria-label="Open album navigation">
        <Bike size={25} />
        <span>NAV / 07</span>
      </button>

      {menuOpen ? (
        <div className="menu-scrim" role="presentation" onClick={() => setMenuOpen(false)}>
          <aside className="edge-menu" aria-label="Album navigation" onClick={(event) => event.stopPropagation()}>
            <div className="menu-header">
              <div><p className="micro-label">Album navigation</p><h2>Find the signal.</h2></div>
              <button onClick={() => setMenuOpen(false)} aria-label="Close menu"><X /></button>
            </div>
            <nav>
              <button onClick={() => jumpTo("story")}><BookOpenText /> Story & dedication</button>
              <button onClick={() => jumpTo("tracks")}><Music2 /> Track sequence</button>
              <button onClick={() => jumpTo("gallery")}><ImagePlus /> Visual story</button>
              <button onClick={() => jumpTo("presentation")}><Play /> Guided presentation</button>
              <button onClick={() => jumpTo("metadata")}><Info /> Delivery notes</button>
              <button className="creator-entry" onClick={() => { setMenuOpen(false); setStudioOpen(true); }}><Settings2 /> Creator Studio</button>
            </nav>
            <p className="menu-footnote">The bicycle is deliberately simple. It opens the way; it does not become the show.</p>
          </aside>
        </div>
      ) : null}

      {studioOpen ? (
        <div className="studio-scrim" role="presentation" onClick={() => setStudioOpen(false)}>
          <aside className="studio-drawer" aria-label="Creator Studio" onClick={(event) => event.stopPropagation()}>
            <div className="menu-header">
              <div><p className="micro-label">Personal Creator Edition · Unlocked</p><h2>Creator Studio</h2></div>
              <button onClick={() => setStudioOpen(false)} aria-label="Close Creator Studio"><X /></button>
            </div>
            {creatorUnlocked ? (
              <section className="studio-form">
                <div className="studio-notice">
                  <Sparkles size={18} />
                  <span>Personal Creator Mode is permanently unlocked on your phone. Auto-saves to device storage &amp; IndexedDB.</span>
                </div>

                <div className="studio-divider"><span>Project Library &amp; Starter Templates</span></div>
                <div className="project-library-card">
                  <label>Active Saved Project ({projects.length} in phone library)
                    <select value={activeProjectId} onChange={(e) => selectProjectSlot(e.target.value)}>
                      {projects.map((slot) => (
                        <option key={slot.id} value={slot.id}>
                          {slot.name} ({EXPERIENCE_TYPES[slot.data.experienceType]?.label || "Album"})
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="project-action-row">
                    <button type="button" className="mini-btn primary" onClick={saveCurrentToProjectLibrary}>
                      <Save size={14} /> Save Slot
                    </button>
                    <button type="button" className="mini-btn" onClick={duplicateCurrentProject}>
                      <Copy size={14} /> Duplicate
                    </button>
                    <button type="button" className="mini-btn danger" onClick={deleteCurrentProject}>
                      <Trash2 size={14} /> Delete
                    </button>
                  </div>
                  <div className="template-Load-block">
                    <span className="template-heading"><FolderOpen size={14} /> Start New Project from Template:</span>
                    <div className="template-pills">
                      {Object.entries(PRESET_TEMPLATES).map(([key, tpl]) => (
                        <button
                          key={key}
                          type="button"
                          className="template-pill"
                          onClick={() => createProjectFromPreset(key)}
                        >
                          <strong>{tpl.badge}</strong> {tpl.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  {projectStatus ? <p className="project-status-msg" role="status">{projectStatus}</p> : null}
                </div>

                <div className="studio-divider"><span>Case Identity &amp; Cover Art</span></div>
                <label>Experience type
                  <select value={album.experienceType} onChange={(event) => updateAlbum("experienceType", event.target.value as ExperienceType)}>
                    {Object.entries(EXPERIENCE_TYPES).map(([value, option]) => <option key={value} value={value}>{option.label}</option>)}
                  </select>
                </label>
                <label>Title<input value={album.title} onChange={(event) => updateAlbum("title", event.target.value)} /></label>
                <label>Subtitle<input value={album.subtitle} onChange={(event) => updateAlbum("subtitle", event.target.value)} /></label>
                <label>Artist / Creator name<input value={album.artist} onChange={(event) => updateAlbum("artist", event.target.value)} /></label>
                <label>Dedication<textarea value={album.dedication} onChange={(event) => updateAlbum("dedication", event.target.value)} rows={3} /></label>
                <label>Artist support URL<input value={album.supportUrl} onChange={(event) => updateAlbum("supportUrl", event.target.value)} placeholder="https://buymeacoffee.com/yourname" /></label>
                <label>Cover image URL<input value={album.coverUrl} onChange={(event) => updateAlbum("coverUrl", event.target.value)} /></label>
                <label className="file-label"><Upload size={16} /> Pick cover photo from phone camera roll / Files<input type="file" accept="image/*" onChange={(event) => void replaceCover(event.target.files?.[0])} /></label>
                <label>Story / Mythology / Gift Note<textarea value={album.story} onChange={(event) => updateAlbum("story", event.target.value)} rows={6} /></label>

                <div className="studio-divider"><span>Optional action card</span></div>
                <label>Action label<input value={album.actionLabel} onChange={(event) => updateAlbum("actionLabel", event.target.value)} placeholder="RSVP, Add to calendar, Open chapter…" /></label>
                <label>Action URL<input value={album.actionUrl} onChange={(event) => updateAlbum("actionUrl", event.target.value)} placeholder="https://…" /></label>
                <label>Action details<textarea value={album.actionDetails} onChange={(event) => updateAlbum("actionDetails", event.target.value)} rows={3} placeholder="Optional recipient-facing details" /></label>

                <div className="studio-divider"><span>Optional welcome guide</span></div>
                <label className="toggle-field"><input type="checkbox" checked={album.onboardingEnabled} onChange={(event) => updateAlbum("onboardingEnabled", event.target.checked)} /> Show an onboarding welcome after the case opens</label>
                <label>Welcome title<input value={album.onboardingTitle} onChange={(event) => updateAlbum("onboardingTitle", event.target.value)} /></label>
                <label>Welcome message<textarea value={album.onboardingMessage} onChange={(event) => updateAlbum("onboardingMessage", event.target.value)} rows={3} /></label>
                <label>Optional welcome narration URL<input value={album.onboardingAudioUrl} onChange={(event) => updateAlbum("onboardingAudioUrl", event.target.value)} placeholder="https://…/welcome.mp3" /></label>
                <label className="file-label"><Upload size={16} /> Or pick welcome voice note from phone (MP3/WAV/M4A)<input type="file" accept="audio/*" onChange={(event) => void replaceWelcomeAudio(event.target.files?.[0])} /></label>

                <div className="studio-divider"><span>Tracks / Chapters ({album.tracks.length})</span></div>
                {album.tracks.map((track, index) => (
                  <details className="track-editor" key={`editor-${index}`} open={index === 0}>
                    <summary>
                      <span>{String(index + 1).padStart(2, "0")}</span> {track.title || `Track ${index + 1}`}
                    </summary>
                    <div className="track-order-bar">
                      <button type="button" className="mini-btn" onClick={() => moveTrack(index, -1)} disabled={index === 0} aria-label="Move track up">
                        <ArrowUp size={13} /> Up
                      </button>
                      <button type="button" className="mini-btn" onClick={() => moveTrack(index, 1)} disabled={index >= album.tracks.length - 1} aria-label="Move track down">
                        <ArrowDown size={13} /> Down
                      </button>
                      <button type="button" className="mini-btn danger" onClick={() => removeTrack(index)} disabled={album.tracks.length <= 1} aria-label="Delete track">
                        <Trash2 size={13} /> Delete Track
                      </button>
                    </div>
                    <label>Track / Chapter title<input value={track.title} onChange={(event) => updateTrack(index, "title", event.target.value)} /></label>
                    <label>Short line / subtitle<input value={track.subtitle} onChange={(event) => updateTrack(index, "subtitle", event.target.value)} /></label>
                    <label>Audio URL (or data source)<input value={track.audioUrl} onChange={(event) => updateTrack(index, "audioUrl", event.target.value)} placeholder="https://…/track.mp3" /></label>
                    <label className="file-label"><Upload size={16} /> Pick audio file from phone (MP3 / WAV / M4A)<input type="file" accept="audio/*" onChange={(event) => void replaceTrackAudio(index, event.target.files?.[0])} /></label>
                    <label>YouTube film-clip URL (optional)<input value={track.filmClipUrl} onChange={(event) => updateTrack(index, "filmClipUrl", event.target.value)} placeholder="https://youtube.com/watch?v=…" /></label>
                    <label>Track note<textarea value={track.note} onChange={(event) => updateTrack(index, "note", event.target.value)} rows={2} /></label>
                    <label>Lyrics / Poem / Story / Transcript<textarea value={track.lyrics} onChange={(event) => updateTrack(index, "lyrics", event.target.value)} rows={4} placeholder="Readable lyrics, poem, or story chapter text" /></label>
                  </details>
                ))}
                <button className="add-book-page" type="button" onClick={addTrack}><Plus size={17} /> Add Track / Chapter</button>

                <div className="studio-divider"><span>Pull-out liner-book pages ({album.bookPages.length})</span></div>
                <p className="local-note">Use these for greetings, invitations, programmes, mythology, story pages, credits, or any content that should live inside the case.</p>
                {album.bookPages.map((page, index) => (
                  <details className="track-editor book-page-editor" key={`book-page-${index}`}>
                    <summary><span>{String(index + 1).padStart(2, "0")}</span> {page.title || `Page ${index + 1}`}</summary>
                    <label>Page title<input value={page.title} onChange={(event) => updateBookPage(index, "title", event.target.value)} /></label>
                    <label>Page text<textarea value={page.body} onChange={(event) => updateBookPage(index, "body", event.target.value)} rows={4} /></label>
                    <label>Optional page image URL<input value={page.imageUrl} onChange={(event) => updateBookPage(index, "imageUrl", event.target.value)} placeholder="https://…/page-image.jpg" /></label>
                    <label className="file-label"><Upload size={16} /> Or pick page photo from phone<input type="file" accept="image/*" onChange={(event) => void replaceBookPageImage(index, event.target.files?.[0])} /></label>
                    <button type="button" className="mini-btn danger" onClick={() => removeBookPage(index)}><Trash2 size={13} /> Remove Page</button>
                  </details>
                ))}
                <button className="add-book-page" type="button" onClick={addBookPage}><Plus size={17} /> Add liner-book page</button>

                <div className="studio-divider"><span>Guided presentation order</span></div>
                <p className="local-note">Tap items below to add them to the presentation. The order you add them becomes the sequence. Recipients can still step through manually or start automatic visual progression.</p>
                <label>Automatic slide duration (seconds)<input type="number" min="2" max="120" value={Math.round(album.presentationAutoAdvanceMs / 1000)} onChange={(event) => updateAlbum("presentationAutoAdvanceMs", Math.max(2000, Number(event.target.value || 6) * 1000))} /></label>
                <div className="presentation-list">
                  {album.presentationItems.map((item, index) => (
                    <div className="presentation-list-item" key={`${item.kind}-${item.index}-${index}`}><span>{String(index + 1).padStart(2, "0")} / {presentationItemLabel(item)}</span><button type="button" onClick={() => movePresentationItem(index, -1)} aria-label="Move presentation item earlier">↑</button><button type="button" onClick={() => movePresentationItem(index, 1)} aria-label="Move presentation item later">↓</button><button type="button" onClick={() => removePresentationItem(index)} aria-label="Remove presentation item">×</button></div>
                  ))}
                </div>
                <div className="add-presentation-item">
                  <button type="button" onClick={() => addPresentationItem({ kind: "book", index: 0 })}>+ Opening page</button>
                  {album.bookPages.map((page, index) => <button type="button" key={`add-book-${index}`} onClick={() => addPresentationItem({ kind: "book", index: index + 1 })}>+ {page.title || `Liner page ${index + 1}`}</button>)}
                  {album.gallery.filter(Boolean).map((_, index) => <button type="button" key={`add-visual-${index}`} onClick={() => addPresentationItem({ kind: "visual", index })}>+ Visual {index + 1}</button>)}
                  {album.tracks.map((track, index) => <button type="button" key={`add-chapter-${index}`} onClick={() => addPresentationItem({ kind: "chapter", index })}>+ {track.title || `${experience.itemLabel} ${index + 1}`}</button>)}
                </div>

                <div className="studio-divider"><span>Pass-the-Case sharing</span></div>
                <label>Public hosted experience URL<input value={album.publicAlbumUrl} onChange={(event) => updateAlbum("publicAlbumUrl", event.target.value)} placeholder="https://your-site.com/your-experience" /></label>
                <p className="local-note">This becomes the personal sharing destination. A downloaded HTML file can be sent freely, but a public HTTPS link is needed for social-media preview cards and real referral tracking.</p>

                <div className="studio-divider"><span>Seven visual plates</span></div>
                <div className="image-editor-grid">
                  {album.gallery.map((image, index) => (
                    <label className="image-editor" key={`image-editor-${index}`}>
                      <img src={image} alt={`Visual plate ${index + 1}`} />
                      <span>Plate {String(index + 1).padStart(2, "0")}</span>
                      <input value={image} onChange={(event) => setAlbum((previous) => ({ ...previous, gallery: previous.gallery.map((item, itemIndex) => itemIndex === index ? event.target.value : item) }))} aria-label={`Visual plate ${index + 1} URL`} />
                      <input type="file" accept="image/*" onChange={(event) => void replaceGalleryImage(index, event.target.files?.[0])} />
                    </label>
                  ))}
                </div>

                <div className="studio-divider"><span>Export &amp; Phone Backup</span></div>
                <button type="button" className="export-button" onClick={exportListenerHtml}>
                  <Download size={18} /> Export Listener Experience (.html)
                </button>
                <button type="button" className="save-button" onClick={exportBuilderBackupJson}>
                  <FileJson size={18} /> Export Full Builder Backup (.json)
                </button>
                <label className="file-label backup-import-label">
                  <Upload size={16} /> Import Builder Backup (.json)
                  <input type="file" accept=".json,application/json" onChange={(event) => void importBuilderBackupJson(event.target.files?.[0])} />
                </label>
                <button type="button" className="save-button" onClick={saveCurrentToProjectLibrary}>
                  <Save size={18} /> Save Current Project in Phone Library
                </button>
                <button type="button" className="save-button install-drawer-btn" onClick={triggerHomeScreenInstall}>
                  <Smartphone size={18} /> Install App on Phone Home Screen
                </button>
                <p className="local-note">Listener exports (.html) contain zero builder controls so friends can open and play your jewel case freely.</p>
              </section>
            ) : null}
          </aside>
        </div>
      ) : null}

      {installModalOpen ? (
        <div className="studio-scrim" role="presentation" onClick={() => setInstallModalOpen(false)}>
          <div className="install-modal" role="dialog" aria-label="Install AABC Studio on Phone Home Screen" onClick={(e) => e.stopPropagation()}>
            <div className="install-modal-header">
              <img src="/icon-192.png" alt="AABC Jewel-Case Home Screen Icon" className="install-icon-preview" />
              <div>
                <p className="micro-label">Personal Phone App · Custom Icon</p>
                <h3>Put AABC Studio on Your Home Screen</h3>
              </div>
              <button type="button" onClick={() => setInstallModalOpen(false)} aria-label="Close install guide"><X size={18} /></button>
            </div>
            <div className="install-steps">
              <div className="install-step">
                <strong>iPhone / iPad (Safari):</strong>
                <p>1. Tap the <b>Share</b> button (square with arrow pointing up) at the bottom of Safari.<br />2. Scroll down and tap <b>“Add to Home Screen”</b>.<br />3. Tap <b>Add</b> — the holographic Metatron Jewel-Case icon sits straight on your screen.</p>
              </div>
              <div className="install-step">
                <strong>Android (Chrome):</strong>
                <p>1. Tap the <b>⋮ Menu</b> in the top-right corner of Chrome.<br />2. Tap <b>“Add to Home screen”</b> or <b>“Install app”</b>.</p>
              </div>
            </div>
            <button type="button" className="export-button" onClick={() => setInstallModalOpen(false)}>Got it</button>
          </div>
        </div>
      ) : null}
    </main>
  );
}
