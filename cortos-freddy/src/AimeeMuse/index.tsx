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
// Screen recording slowed to 0.965x so it runs until the new closing shot at 23.1 s.
const SCREEN_SRC = 418;
const SCREEN_LEN = 433;
const SCREEN_RATE = SCREEN_SRC / SCREEN_LEN;
const SCREEN_END = TALK_END + SCREEN_LEN; // 693
// Ending order: second screen recording ("Atrévete a crear…") second to last,
// then the wide shot ("De hecho, este video lo hice con su ayuda") last.
const TAIL_FROM = SCREEN_END - 8; // 685: crossfades in over the first screen recording
const FINAL_FROM = 844; // "De hecho" starts ~0.13 s after "límites" ends
const TAIL_LEN = FINAL_FROM - TAIL_FROM; // 167
const FINAL_LEN = 72; // closing wide shot: ends right after "su ayuda"
export const TOTAL = FINAL_FROM + FINAL_LEN; // 916 = 30.5 s

// Audio pieces cut from "Video nuevo 2" (frames of that file), placed in the new order.
const A_END = 697; // 23.23 s, silence between "para ti." and "De hecho"
const B_SRC = 763; // 25.43 s: silence after the full "ayuda", "Atrévete" starts at 25.48 s
const B_LEN = 148; // through "límites" (ends 30.30 s) up to where "De hecho" begins
const C_END = 763; // 25.43 s: the final "a" of "ayuda" decays naturally by 25.42 s
const B_AT = 700;
const C_AT = FINAL_FROM + 4; // wide shot starts at source frame 693, its audio at 697: keeps lip sync
const OFF_B = (B_AT - B_SRC) / 30;
const OFF_C = (C_AT - A_END) / 30;
// sanity: B must end before C starts
if (B_AT + B_LEN > C_AT) throw new Error("audio overlap");

// Captions for the whole video (times from "Video nuevo 1" audio). Each group: end time, then "word@start" items.
type W = { t: string; s: number };
const G = (start: number, end: number, spec: string, off = 0) => ({
  start: start + off,
  end: end + off,
  words: spec.split(" ").map((x): W => {
    const [t, ss] = x.split("@");
    return { t: t.replace(/_/g, " "), s: Number(ss) + off };
  }),
});
const GROUPS = [
  G(0.0, 0.94, "¿Sabías@0.02 que@0.52 puedes@0.68"),
  G(0.94, 1.86, "tener@0.94 un@1.12 agente@1.32"),
  G(1.86, 2.72, "de@1.72 inteligencia@1.86 artificial@2.32"),
  G(2.72, 3.6, "que@2.72 te@3.06 ayude@3.24"),
  G(3.6, 4.85, "a@3.6 mejorar@3.72 tu@3.96 contenido?@4.16"),
  G(4.95, 5.8, "Quédate@5.02 porque@5.44"),
  G(5.8, 6.75, "te@5.8 lo@5.96 explico.@6.06"),
  G(6.83, 7.58, "Muse,@6.88 dame@7.32"),
  G(7.58, 8.44, "ideas@7.6 de@7.84 contenido.@8.02"),
  G(8.44, 9.1, "Por@8.44 ejemplo,@8.56"),
  G(9.1, 9.72, "puedes@9.1 pedirle@9.3"),
  G(9.72, 10.38, "ideas@9.72 de@9.86 contenido@10.0"),
  G(10.38, 11.58, "para@10.38 tus@10.58 redes@10.74 sociales,@10.92"),
  G(11.58, 12.94, "estrategias@11.58 para@12.14 crecer,@12.32"),
  G(12.94, 14.02, "consejos@12.94 para@13.38 conectar@13.58"),
  G(14.02, 14.96, "mejor@14.02 con@14.18 tu@14.42 audiencia@14.52"),
  G(14.96, 15.56, "o@14.96 incluso@15.16"),
  G(15.56, 16.32, "recomendaciones@15.56"),
  G(16.32, 17.86, "para@16.32 mejorar@16.58 tus@16.9 publicaciones.@17.2"),
  G(17.86, 18.48, "Así@17.86 que@17.98 si@18.12 eres@18.3"),
  G(18.48, 19.3, "creador@18.48 de@18.74 contenido@18.9"),
  G(19.3, 20.18, "y@19.3 a@19.5 veces@19.6 te@19.76 quedas@19.9"),
  G(20.18, 20.88, "sin@20.18 ideas,@20.28"),
  G(20.88, 22.02, "Muse@20.88 puede@21.16 convertirse@21.4"),
  G(22.02, 22.74, "en@22.02 un@22.18 gran@22.3 aliado@22.42"),
  G(22.74, 23.3, "para@22.74 ti.@22.92"),
  G(25.45, 26.46, "Atrévete@25.48 a@25.8 crear,@25.9", OFF_B),
  G(26.46, 27.12, "crecer@26.46 y@26.82 llevar@26.94", OFF_B),
  G(27.12, 27.62, "tu@27.12 contenido@27.26", OFF_B),
  G(27.62, 28.42, "al@27.62 siguiente@27.78 nivel@28.08", OFF_B),
  G(28.42, 28.76, "con@28.42 Muse.@28.64", OFF_B),
  G(28.76, 29.36, "Tu@28.76 creatividad@28.88", OFF_B),
  G(29.36, 30.5, "no@29.36 tendrá@29.56 límites.@29.82", OFF_B),
  G(23.26, 23.84, "De@23.27 hecho,@23.44", OFF_C),
  G(23.84, 24.78, "este@23.84 video@24.08 lo@24.38 hice@24.6", OFF_C),
  G(24.78, 99, "con@24.78 su@24.98 ayuda.@25.1", OFF_C),
];

// Step labels over the screen recording (frames relative to the screen start).
const STEPS = [
  { from: 0, to: 66, n: "1", text: "Le pido que potencie mi contenido" },
  { from: 66, to: 174, n: "2", text: "Me arma un plan para crecer" },
  { from: 174, to: 318, n: "3", text: "Diseña mis portadas, a mi estilo" },
  { from: 318, to: SCREEN_LEN, n: "4", text: "Y hasta me da consejos" },
];

const Subs: React.FC = () => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const g = GROUPS.find((x) => t >= x.start && t < x.end);
  if (!g) return null;
  const k = interpolate(frame - g.start * FPS, [0, 5], [0, 1], CL);
  return (
    <div style={{ position: "absolute", left: 90, right: 90, top: 1430, display: "flex", justifyContent: "center", opacity: k, transform: `translateY(${(1 - k) * 14}px)` }}>
      <div style={{ maxWidth: 820, padding: "10px 26px 13px", borderRadius: 18, background: "rgba(34,22,16,0.72)", fontFamily: "Inter", fontWeight: 700, fontSize: 42, lineHeight: 1.22, color: CREAM, textAlign: "center", letterSpacing: 0.3 }}>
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
    <div style={{ position: "absolute", left: 80, right: 100, top: 262, opacity: out }}>
      <div style={{ fontFamily: "Cormorant Garamond", fontStyle: "italic", fontWeight: 700, fontSize: 88, lineHeight: 1, color: CREAM, textShadow: SOFT, textAlign: "left", opacity: s1, transform: `translateX(${(1 - s1) * -30}px)` }}>
        Le pedí a Muse
      </div>
      <div style={{ fontFamily: "Great Vibes", fontSize: 108, lineHeight: 1.1, marginTop: 16, color: CREAM, textShadow: `0 4px 22px ${GOLD}AA, ${SOFT}`, textAlign: "right", opacity: s2, transform: `translateX(${(1 - s2) * 30}px)` }}>
        ideas de contenido
      </div>
    </div>
  );
};

// White intro card, in the spirit of the reference's "Introducing Muse" card.
const MuseCard: React.FC<{ top: number; hold?: boolean }> = ({ top, hold }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const s = spring({ frame, fps, config: { damping: 17, stiffness: 150 } });
  const out = hold ? 1 : interpolate(frame, [durationInFrames - 7, durationInFrames], [1, 0], CL);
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
  const zoom = interpolate(frame, [280, 292, 311, 321], [0, 1, 1, 0], { ...CL, easing: Easing.inOut(Easing.cubic) });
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
          <OffthreadVideo src={M("screen_c.mp4")} playbackRate={SCREEN_RATE} muted style={{ width: "100%", height: "100%" }} />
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

// New closing shot ("De hecho, este video lo hice con su ayuda"): slow push-in on her face.
const Final: React.FC = () => {
  const frame = useCurrentFrame();
  const z = interpolate(frame, [0, FINAL_LEN], [1.08, 1.17], CL);
  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      <AbsoluteFill style={{ transform: `scale(${z})`, transformOrigin: "600px 940px" }}>
        <OffthreadVideo src={M("final.mp4")} muted style={{ width: "100%", height: "100%" }} />
      </AbsoluteFill>
      <AbsoluteFill style={{ background: "rgba(255,190,140,0.06)", mixBlendMode: "soft-light" }} />
      <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(30,18,12,0.38) 0%, rgba(30,18,12,0) 30%, rgba(30,18,12,0) 66%, rgba(30,18,12,0.4) 100%)" }} />
    </AbsoluteFill>
  );
};

// Extra ending from "Video nuevo 2": second screen recording on the floating card, staggered title on top.
const Tail: React.FC = () => {
  const frame = useCurrentFrame();
  const bg = interpolate(frame, [0, 8], [0, 1], CL);
  const enter = spring({ frame: frame - 2, fps: FPS, config: { damping: 18, stiffness: 120 } });
  const fadeIn = interpolate(frame, [0, 8], [0, 1], CL);
  const s1 = spring({ frame: frame - 6, fps: FPS, config: { damping: 16, stiffness: 140 } });
  const s2 = spring({ frame: frame - 14, fps: FPS, config: { damping: 15, stiffness: 130 } });
  const H = 1290 * (0.96 + 0.04 * enter) * (1 + frame * 0.0002);
  const Wd = (H * 880) / 1920;
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ opacity: bg }}>
        <BlurBg src={M("fondo.jpg")} />
      </AbsoluteFill>
      <AbsoluteFill style={{ opacity: fadeIn, transform: `translateY(${(1 - enter) * 1500}px)` }}>
        <div style={{ position: "absolute", left: (1080 - Wd) / 2, top: 500, width: Wd, height: H, borderRadius: 40, overflow: "hidden", boxShadow: "0 30px 80px rgba(0,0,0,0.5), 0 0 0 3px rgba(255,240,220,0.55)" }}>
          <OffthreadVideo src={M("screen2.mp4")} playbackRate={0.87} muted style={{ width: "100%", height: "100%" }} />
        </div>
      </AbsoluteFill>
      <div style={{ position: "absolute", left: 80, right: 100, top: 258 }}>
        <div style={{ fontFamily: "Cormorant Garamond", fontStyle: "italic", fontWeight: 700, fontSize: 88, lineHeight: 1, color: CREAM, textShadow: SOFT, textAlign: "left", opacity: s1, transform: `translateX(${(1 - s1) * -30}px)` }}>
          Tu creatividad
        </div>
        <div style={{ fontFamily: "Great Vibes", fontSize: 108, lineHeight: 1.1, marginTop: 10, color: CREAM, textShadow: `0 4px 22px ${GOLD}AA, ${SOFT}`, textAlign: "right", opacity: s2, transform: `translateX(${(1 - s2) * 30}px)` }}>
          sin límites
        </div>
      </div>
    </AbsoluteFill>
  );
};

const fade = (len: number) => (f: number) => interpolate(f, [0, 1, len - 1, len], [0, 1, 1, 0], CL);

export const AimeeMuse: React.FC = () => {
  return (
    <AbsoluteFill style={{ background: "black" }}>
      <Sequence durationInFrames={TALK_END}>
        <Talk />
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
      <Sequence from={TAIL_FROM} durationInFrames={TAIL_LEN}>
        <Tail />
      </Sequence>
      <Sequence from={FINAL_FROM} durationInFrames={FINAL_LEN}>
        <Final />
      </Sequence>
      <Sequence from={C_AT + 3}>
        <MuseCard top={262} hold />
      </Sequence>
      <Subs />
      {/* Voice from "Video nuevo 2", cut in silences and re-ordered. */}
      <Sequence durationInFrames={A_END}>
        <Audio src={M("voz2.wav")} volume={fade(A_END)} />
      </Sequence>
      <Sequence from={B_AT} durationInFrames={B_LEN}>
        <Audio src={M("voz2.wav")} trimBefore={B_SRC} volume={fade(B_LEN)} />
      </Sequence>
      <Sequence from={C_AT} durationInFrames={C_END - A_END}>
        <Audio src={M("voz2.wav")} trimBefore={A_END} volume={(f) => interpolate(f, [0, 1, C_END - A_END - 1, C_END - A_END], [0, 1, 1, 0], CL)} />
      </Sequence>
    </AbsoluteFill>
  );
};
