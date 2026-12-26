import { loadFont } from "@remotion/fonts";
import React from "react";
import {
  AbsoluteFill,
  Audio,
  Easing,
  Img,
  interpolate,
  OffthreadVideo,
  Sequence,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";

// Aimee × Muse: talking head 0–8.67 s, then the phone screen recording on a floating card, then a closing card.
loadFont({ family: "Cormorant Garamond", url: staticFile("fonts/cormorant-garamond-latin-700-italic.woff2"), weight: "700", style: "italic" });
loadFont({ family: "Cormorant Garamond", url: staticFile("fonts/cormorant-garamond-latin-600-normal.woff2"), weight: "600" });
loadFont({ family: "Great Vibes", url: staticFile("fonts/great-vibes-latin-400-normal.woff2"), weight: "400" });
loadFont({ family: "Inter", url: staticFile("fonts/inter-latin-700-normal.woff2"), weight: "700" });

const M = (p: string) => staticFile(`media/aimee_esposa/${p}`);
const CREAM = "#FFF4E4";
const COCOA = "#3B2A22";
const GOLD = "#C9A27A";
const SOFT = "0 4px 18px rgba(0,0,0,0.5), 0 1px 3px rgba(0,0,0,0.4)";
const CL = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

export const FPS = 30;
const TALK_END = 260; // 8.67 s
const SCREEN_LEN = 418; // 13.93 s of sped-up screen recording
const SCREEN_END = TALK_END + SCREEN_LEN; // 678
export const TOTAL = SCREEN_END + 72; // 750 = 25 s

// Captions: local times of the talk clip (source minus 0.48 s).
type W = { t: string; s: number };
const GROUPS: { start: number; end: number; words: W[] }[] = [
  { start: 0.0, end: 0.96, words: [{ t: "¿Sabías", s: 0.02 }, { t: "que", s: 0.52 }, { t: "puedes", s: 0.68 }] },
  { start: 0.96, end: 1.86, words: [{ t: "tener", s: 0.96 }, { t: "un", s: 1.12 }, { t: "agente", s: 1.32 }] },
  { start: 1.86, end: 2.72, words: [{ t: "de", s: 1.72 }, { t: "inteligencia", s: 1.86 }, { t: "artificial", s: 2.32 }] },
  { start: 2.72, end: 3.72, words: [{ t: "que", s: 2.72 }, { t: "te", s: 3.06 }, { t: "ayude", s: 3.24 }] },
  { start: 3.72, end: 4.8, words: [{ t: "a", s: 3.6 }, { t: "mejorar", s: 3.72 }, { t: "tu", s: 3.96 }, { t: "contenido?", s: 4.16 }] },
  { start: 4.85, end: 5.8, words: [{ t: "Quédate", s: 4.9 }, { t: "porque", s: 5.44 }] },
  { start: 5.8, end: 6.75, words: [{ t: "te", s: 5.8 }, { t: "lo", s: 5.96 }, { t: "explico.", s: 6.06 }] },
  { start: 6.83, end: 7.55, words: [{ t: "Muse,", s: 6.86 }, { t: "dame", s: 7.38 }] },
  { start: 7.55, end: 8.67, words: [{ t: "ideas", s: 7.58 }, { t: "de", s: 7.84 }, { t: "contenido.", s: 8.02 }] },
];

// Step labels over the screen recording (frames relative to the screen start).
const STEPS = [
  { from: 0, to: 64, n: "1", text: "Le pido que potencie mi contenido" },
  { from: 64, to: 168, n: "2", text: "Me arma un plan para crecer" },
  { from: 168, to: 307, n: "3", text: "Diseña mis portadas, a mi estilo" },
  { from: 307, to: SCREEN_LEN, n: "4", text: "Y hasta me da consejos" },
];

const Subs: React.FC = () => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const g = GROUPS.find((x) => t >= x.start && t < x.end);
  if (!g) return null;
  const k = interpolate(frame - g.start * FPS, [0, 5], [0, 1], CL);
  return (
    <div style={{ position: "absolute", left: 90, right: 90, top: 1430, display: "flex", justifyContent: "center", opacity: k, transform: `translateY(${(1 - k) * 14}px)` }}>
      <div style={{ fontFamily: "Inter", fontWeight: 700, fontSize: 44, lineHeight: 1.2, color: CREAM, textAlign: "center", textShadow: SOFT, letterSpacing: 0.3 }}>
        {g.words.map((w, i) => (
          <span key={i} style={{ opacity: t >= w.s ? 1 : 0.5 }}>
            {w.t}
            {i < g.words.length - 1 ? " " : ""}
          </span>
        ))}
      </div>
    </div>
  );
};

// Opening title, top of frame over the wall (face sits lower).
const Hook: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const s1 = spring({ frame, fps, config: { damping: 16, stiffness: 140 } });
  const s2 = spring({ frame: frame - 9, fps, config: { damping: 15, stiffness: 130 } });
  const out = interpolate(frame, [durationInFrames - 8, durationInFrames], [1, 0], CL);
  return (
    <div style={{ position: "absolute", left: 0, right: 0, top: 262, textAlign: "center", opacity: out }}>
      <div style={{ fontFamily: "Cormorant Garamond", fontStyle: "italic", fontWeight: 700, fontSize: 88, lineHeight: 1, color: CREAM, textShadow: SOFT, opacity: s1, transform: `translateY(${(1 - s1) * 22}px)` }}>
        Le pedí a Muse
      </div>
      <div style={{ fontFamily: "Great Vibes", fontSize: 108, lineHeight: 1.1, marginTop: 16, color: CREAM, textShadow: `0 4px 22px ${GOLD}AA, ${SOFT}`, opacity: s2, transform: `scale(${0.88 + 0.12 * s2})` }}>
        ideas de contenido
      </div>
    </div>
  );
};

// White intro card, in the spirit of the reference's "Introducing Muse" card.
const MuseCard: React.FC<{ top: number }> = ({ top }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const s = spring({ frame, fps, config: { damping: 17, stiffness: 150 } });
  const out = interpolate(frame, [durationInFrames - 7, durationInFrames], [1, 0], CL);
  return (
    <div style={{ position: "absolute", left: 0, right: 0, top, display: "flex", justifyContent: "center", opacity: s * out, transform: `translateY(${(1 - s) * -26}px) scale(${0.94 + 0.06 * s})` }}>
      <div style={{ width: 800, padding: "26px 40px 34px", borderRadius: 30, background: "rgba(255,252,247,0.97)", boxShadow: "0 18px 50px rgba(0,0,0,0.35)", textAlign: "center" }}>
        <div style={{ fontFamily: "Inter", fontWeight: 700, fontSize: 24, letterSpacing: 7, color: GOLD }}>TE PRESENTO A MUSE</div>
        <div style={{ marginTop: 10, fontFamily: "Cormorant Garamond", fontWeight: 600, fontSize: 64, lineHeight: 1.02, color: COCOA }}>Tu agente personal de IA</div>
        <div style={{ marginTop: 2, fontFamily: "Great Vibes", fontSize: 62, lineHeight: 1.1, color: "#A87C57" }}>para crear contenido</div>
      </div>
    </div>
  );
};

const Talk: React.FC = () => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  // Close-up until the camera cut at 6.887 s, then the wide shot.
  const wide = t >= 6.887;
  let scale: number;
  let ox: number;
  let oy: number;
  if (!wide) {
    const punch = spring({ frame: frame - Math.round(4.88 * FPS), fps: FPS, config: { damping: 18, stiffness: 160 } });
    scale = interpolate(t, [0, 4.8], [1.0, 1.05], CL) + 0.07 * punch;
    ox = 380;
    oy = 760;
  } else {
    scale = interpolate(t, [6.887, 8.67], [1.12, 1.17], CL);
    ox = 540;
    oy = 920;
  }
  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      <AbsoluteFill style={{ transform: `scale(${scale})`, transformOrigin: `${ox}px ${oy}px` }}>
        <OffthreadVideo src={M("talk.mov")} style={{ width: "100%", height: "100%" }} />
      </AbsoluteFill>
      {/* Soft warm grade + gentle top/bottom shading for text legibility. */}
      <AbsoluteFill style={{ background: "rgba(255,190,140,0.06)", mixBlendMode: "soft-light" }} />
      <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(30,18,12,0.38) 0%, rgba(30,18,12,0) 30%, rgba(30,18,12,0) 66%, rgba(30,18,12,0.4) 100%)" }} />
    </AbsoluteFill>
  );
};

const BlurBg: React.FC<{ src: string }> = ({ src }) => {
  const frame = useCurrentFrame();
  const z = 1.18 + frame * 0.0002;
  return (
    <AbsoluteFill style={{ overflow: "hidden", background: "#1d140f" }}>
      <Img src={src} style={{ width: "100%", height: "100%", objectFit: "cover", filter: "blur(30px) brightness(0.72) saturate(0.9)", transform: `scale(${z})` }} />
      <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(58,36,24,0.45), rgba(30,18,12,0.55))" }} />
    </AbsoluteFill>
  );
};

const Step: React.FC<{ n: string; text: string; len: number }> = ({ n, text, len }) => {
  const frame = useCurrentFrame();
  const s = spring({ frame, fps: FPS, config: { damping: 16, stiffness: 150 } });
  const out = interpolate(frame, [len - 6, len], [1, 0], CL);
  return (
    <div style={{ position: "absolute", left: 60, right: 60, top: 250, display: "flex", alignItems: "center", justifyContent: "center", gap: 20, opacity: s * out, transform: `translateY(${(1 - s) * 16}px)` }}>
      <div style={{ width: 58, height: 58, flexShrink: 0, borderRadius: 29, background: CREAM, color: COCOA, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "Inter", fontWeight: 700, fontSize: 28, boxShadow: "0 4px 14px rgba(0,0,0,0.35)" }}>{n}</div>
      <div style={{ fontFamily: "Cormorant Garamond", fontStyle: "italic", fontWeight: 700, fontSize: 56, lineHeight: 1.05, color: CREAM, textShadow: SOFT }}>{text}</div>
    </div>
  );
};

const Screen: React.FC = () => {
  const frame = useCurrentFrame();
  const enter = spring({ frame, fps: FPS, config: { damping: 18, stiffness: 120 } });
  const bgIn = 1;
  // Push in on the finished cover (source 21.97–23.23 s).
  const zoom = interpolate(frame, [270, 282, 300, 310], [0, 1, 1, 0], { ...CL, easing: Easing.inOut(Easing.cubic) });
  // Phone content is 880x1920 (black side bars cropped off).
  const H = 1420 * (1 + 0.1 * zoom) * (0.96 + 0.04 * enter);
  const Wd = (H * 880) / 1920;
  const y = (1 - enter) * 1500;
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ opacity: bgIn }}>
        <BlurBg src={M("fondo.jpg")} />
      </AbsoluteFill>
      <AbsoluteFill style={{ transform: `translateY(${y}px)` }}>
        <div
          style={{
            position: "absolute",
            left: (1080 - Wd) / 2,
            top: 388,
            width: Wd,
            height: H,
            borderRadius: 40,
            overflow: "hidden",
            boxShadow: "0 30px 80px rgba(0,0,0,0.5), 0 0 0 3px rgba(255,240,220,0.55)",
          }}
        >
          <OffthreadVideo src={M("screen_c.mp4")} muted style={{ width: "100%", height: "100%" }} />
        </div>
      </AbsoluteFill>
      {STEPS.map((st) => (
        <Sequence key={st.n} from={st.from} durationInFrames={st.to - st.from}>
          <Step n={st.n} text={st.text} len={st.to - st.from} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};

// Dissolve from the talking head into the blurred background before the card slides in.
const FadeBg: React.FC = () => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{ opacity: interpolate(frame, [0, 8], [0, 1], CL) }}>
      <BlurBg src={M("fondo.jpg")} />
    </AbsoluteFill>
  );
};

const EndCard: React.FC = () => {
  const frame = useCurrentFrame();
  const s = spring({ frame: frame - 4, fps: FPS, config: { damping: 17, stiffness: 130 } });
  const s2 = spring({ frame: frame - 14, fps: FPS, config: { damping: 15, stiffness: 120 } });
  const bg = interpolate(frame, [0, 10], [0, 1], CL);
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ opacity: bg }}>
        <BlurBg src={M("fondo_end.jpg")} />
      </AbsoluteFill>
      <div style={{ position: "absolute", left: 0, right: 0, top: 690, display: "flex", justifyContent: "center", opacity: s, transform: `scale(${0.92 + 0.08 * s})` }}>
        <div style={{ width: 820, padding: "34px 44px 40px", borderRadius: 34, background: "rgba(255,252,247,0.97)", boxShadow: "0 22px 60px rgba(0,0,0,0.4)", textAlign: "center" }}>
          <div style={{ fontFamily: "Inter", fontWeight: 700, fontSize: 24, letterSpacing: 7, color: GOLD }}>TE PRESENTO A MUSE</div>
          <div style={{ marginTop: 12, fontFamily: "Cormorant Garamond", fontWeight: 600, fontSize: 70, lineHeight: 1.02, color: COCOA }}>Tu agente personal de IA</div>
          <div style={{ marginTop: 4, fontFamily: "Great Vibes", fontSize: 70, lineHeight: 1.1, color: "#A87C57", opacity: s2 }}>que te ayuda a crear</div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

export const AimeeMuse: React.FC = () => {
  const music = (f: number) => interpolate(f, [0, 248, 270, TOTAL - 24, TOTAL], [0.08, 0.08, 0.5, 0.5, 0], CL);
  return (
    <AbsoluteFill style={{ background: "black" }}>
      <Sequence durationInFrames={TALK_END}>
        <Talk />
        <Audio src={M("talk.mov")} />
        <Subs />
      </Sequence>
      <Sequence from={3} durationInFrames={Math.round(4.66 * FPS)}>
        <Hook />
      </Sequence>
      <Sequence from={Math.round(4.78 * FPS)} durationInFrames={TALK_END - Math.round(4.78 * FPS)}>
        <MuseCard top={262} />
      </Sequence>
      <Sequence from={TALK_END - 8} durationInFrames={8}>
        <FadeBg />
      </Sequence>
      <Sequence from={TALK_END} durationInFrames={SCREEN_LEN}>
        <Screen />
      </Sequence>
      <Sequence from={SCREEN_END - 10}>
        <EndCard />
      </Sequence>

      <Audio src={M("musica.mp3")} volume={music} />
      <Sequence from={TALK_END - 4}>
        <Audio src={staticFile("sfx/swoosh.wav")} volume={0.3} />
      </Sequence>
      {STEPS.slice(1).map((st) => (
        <Sequence key={st.n} from={TALK_END + st.from}>
          <Audio src={staticFile("sfx/pop.wav")} volume={0.22} />
        </Sequence>
      ))}
      <Sequence from={Math.round(4.78 * FPS)}>
        <Audio src={staticFile("sfx/pop.wav")} volume={0.18} />
      </Sequence>
      <Sequence from={SCREEN_END - 13}>
        <Audio src={staticFile("sfx/swoosh.wav")} volume={0.25} />
      </Sequence>
    </AbsoluteFill>
  );
};
