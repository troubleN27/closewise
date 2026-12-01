import React from "react";
import { AppWindow, Avatar, Backdrop, Chip, Cursor, Float, Muted, Pill, Tick } from "./parts";
import { C, GRAD, type Tone } from "./theme";
import { TEXTS, type Locale } from "./texts";

export type SceneProps = { locale: Locale };

const STAGE_TONES: Tone[] = ["lemon", "azure", "electric", "orange", "brand"];

/** Hero: the real board, tipped in perspective; one deal is dragged out towards "Won". */
export const HeroScene: React.FC<SceneProps> = ({ locale }) => {
  const t = TEXTS[locale];
  return (
    <Backdrop accent="brand">
      <AppWindow
        locale={locale}
        capture="deals"
        crop={{ x: 260, y: 70, w: 1180, h: 700 }}
        x={90}
        y={120}
        width={1260}
        transform="perspective(2400px) rotateX(9deg) rotateY(-9deg) rotateZ(1deg)"
      />
      <div style={{ position: "absolute", left: 1050, top: 92, display: "flex", alignItems: "center", gap: 12 }}>
        <Chip tone="brand" size={17}>
          {t.moveFrom}
        </Chip>
        <svg width="40" height="16" viewBox="0 0 40 16">
          <path d="M2 8 H34 M28 2 L36 8 L28 14" fill="none" stroke="#fff" strokeOpacity="0.7" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <Pill tone="brand" size={17}>
          <Tick tone="lemon" size={22} />
          {t.moveTo}
        </Pill>
      </div>
      <Float x={1040} y={430} width={430} tone="brand" rotate={-4}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
          <span style={{ fontSize: 21, fontWeight: 700 }}>{t.deal}</span>
        </div>
        <div style={{ fontSize: 30, fontWeight: 700, letterSpacing: -1, marginTop: 12 }}>{t.dealAmount}</div>
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 14, paddingTop: 14, borderTop: "1px solid rgba(255,255,255,0.07)" }}>
          <Muted size={15}>{t.dealClient}</Muted>
          <span style={{ marginLeft: "auto" }}>
            <Avatar tone="azure" initials={t.team[0][0]} size={32} />
          </span>
        </div>
      </Float>
      <Cursor x={1290} y={540} click />
    </Backdrop>
  );
};

/** Stage 1, new lead: the contacts table with the CSV import summary and tags. */
export const ContactsScene: React.FC<SceneProps> = ({ locale }) => {
  const t = TEXTS[locale];
  const tagTones: Tone[] = ["azure", "lemon", "electric"];
  return (
    <Backdrop accent="lemon">
      <AppWindow locale={locale} capture="contacts" crop={{ x: 270, y: 80, w: 1170, h: 620 }} x={70} y={90} width={1200} />
      <Float x={1030} y={540} width={470} tone="lemon" rotate={1}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <Tick tone="lemon" size={32} />
          <span style={{ fontSize: 21, fontWeight: 700 }}>{t.importTitle}</span>
        </div>
        <div style={{ height: 8, borderRadius: 8, background: "rgba(255,255,255,0.07)", margin: "18px 0 16px", overflow: "hidden" }}>
          <div style={{ width: "100%", height: "100%", backgroundImage: GRAD.lemon }} />
        </div>
        <div style={{ display: "grid", gap: 10 }}>
          {t.importRows.map(([label, value]) => (
            <div key={label} style={{ display: "flex", justifyContent: "space-between", fontSize: 17 }}>
              <Muted size={17}>{label}</Muted>
              <span style={{ fontWeight: 700 }}>{value}</span>
            </div>
          ))}
        </div>
      </Float>
      <div style={{ position: "absolute", left: 1300, top: 300, display: "grid", gap: 16, justifyItems: "start" }}>
        {t.tags.map((tag, i) => (
          <div key={tag} style={{ transform: `translateX(${i * 34}px) rotate(${i % 2 ? 3 : -3}deg)` }}>
            <Chip tone={tagTones[i]} size={19}>
              {tag}
            </Chip>
          </div>
        ))}
      </div>
      <Float x={110} y={790} width={520} tone="orange" style={{ padding: 18 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12, fontSize: 17 }}>
          <span style={{ width: 28, height: 28, borderRadius: 28, display: "grid", placeItems: "center", backgroundImage: GRAD.orange, color: "#000", fontWeight: 700 }}>!</span>
          {t.duplicate}
        </div>
      </Float>
      <Cursor x={1400} y={640} />
    </Backdrop>
  );
};

/** Stage 2, qualification: the contact's activity feed and a fresh note. */
export const ContactScene: React.FC<SceneProps> = ({ locale }) => {
  const t = TEXTS[locale];
  return (
    <Backdrop accent="azure">
      <AppWindow locale={locale} capture="contact" crop={{ x: 270, y: 20, w: 900, h: 460 }} x={70} y={110} width={1100} />
      <Float x={760} y={520} width={700} tone="azure" rotate={-1.5}>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <Avatar tone="azure" initials={t.team[0][0]} size={46} />
          <div>
            <div style={{ fontSize: 19 }}>
              <b>{t.noteAuthor}</b> <Muted size={19}>{t.noteAction}</Muted>
            </div>
            <Muted size={15}>{t.noteTime}</Muted>
          </div>
        </div>
        <div style={{ marginTop: 18, padding: "18px 20px", borderRadius: 16, background: "rgba(61,139,255,0.1)", fontSize: 21, lineHeight: 1.45 }}>
          «{t.note}»
        </div>
      </Float>
      <div style={{ position: "absolute", left: 1150, top: 440 }}>
        <Pill tone="azure" size={16}>
          <Tick tone="lemon" size={20} />
          {t.noteSaved}
        </Pill>
      </div>
    </Backdrop>
  );
};

/** Stage 3, meeting: "My tasks" with one task being checked off. */
export const TasksScene: React.FC<SceneProps> = ({ locale }) => {
  const t = TEXTS[locale];
  return (
    <Backdrop accent="electric">
      <AppWindow locale={locale} capture="tasks" crop={{ x: 270, y: 70, w: 1170, h: 640 }} x={260} y={80} width={1240} />
      <Float x={70} y={360} width={640} tone="electric" rotate={-2}>
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <span
            style={{
              width: 38,
              height: 38,
              borderRadius: 11,
              display: "grid",
              placeItems: "center",
              backgroundImage: GRAD.electric,
              boxShadow: "0 0 30px rgba(84,112,255,0.7)",
              flex: "none",
            }}
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
              <path d="m5 12.5 4.5 4.5L19 7" stroke="#fff" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
          <div>
            <div style={{ fontSize: 23, fontWeight: 700, textDecoration: "line-through", textDecorationColor: "rgba(255,255,255,0.45)" }}>{t.task}</div>
            <Muted size={16}>{t.taskMeta}</Muted>
          </div>
        </div>
      </Float>
      <Cursor x={118} y={418} click />
      <div style={{ position: "absolute", left: 90, top: 560 }}>
        <Pill tone="lemon" size={17}>
          <Tick tone="electric" size={22} />
          {t.taskDone}
        </Pill>
      </div>
    </Backdrop>
  );
};

/** Stage 4, proposal: the team page, an invitation on its way and the roles. */
export const TeamScene: React.FC<SceneProps> = ({ locale }) => {
  const t = TEXTS[locale];
  const roleTone: Tone[] = ["lemon", "azure", "electric"];
  return (
    <Backdrop accent="orange">
      <AppWindow locale={locale} capture="members" crop={{ x: 270, y: 140, w: 740, h: 470 }} x={80} y={120} width={980} />
      <Float x={860} y={150} width={620} tone="orange" rotate={2}>
        <div style={{ fontSize: 23, fontWeight: 700 }}>{t.inviteTitle}</div>
        <div style={{ marginTop: 18, display: "grid", gap: 12 }}>
          <div style={{ height: 52, borderRadius: 13, border: "1px solid rgba(255,255,255,0.14)", background: C.surface2, display: "flex", alignItems: "center", padding: "0 16px", fontSize: 18 }}>
            {t.inviteEmail}
          </div>
          <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
            <Chip tone="azure" size={17}>
              {t.inviteRole}
            </Chip>
            <span style={{ marginLeft: "auto" }}>
              <Pill tone="orange" size={17}>
                {t.inviteSend}
              </Pill>
            </span>
          </div>
        </div>
      </Float>
      <div style={{ position: "absolute", left: 860, top: 560, display: "grid", gap: 14 }}>
        {t.team.map(([initials, name, role], i) => (
          <div
            key={name}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 16,
              width: 560,
              padding: "14px 18px",
              borderRadius: 18,
              background: "rgba(18,20,21,0.95)",
              border: "1px solid rgba(255,255,255,0.08)",
              transform: `translateX(${i * 40}px)`,
              boxShadow: "0 30px 60px -30px rgba(0,0,0,0.9)",
            }}
          >
            <Avatar tone={roleTone[i]} initials={initials} size={44} />
            <span style={{ fontSize: 19, fontWeight: 500 }}>{name}</span>
            <span style={{ marginLeft: "auto" }}>
              <Chip tone={roleTone[i]} size={15}>
                {role}
              </Chip>
            </span>
          </div>
        ))}
      </div>
      <div style={{ position: "absolute", left: 120, top: 830 }}>
        <Pill tone="orange" size={17}>
          <Tick tone="lemon" size={22} />
          {t.inviteSent}
        </Pill>
      </div>
    </Backdrop>
  );
};

/** Stage 5, negotiation: the dashboard with the forecast card. */
export const DashboardScene: React.FC<SceneProps> = ({ locale }) => {
  const t = TEXTS[locale];
  return (
    <Backdrop accent="brand">
      <AppWindow locale={locale} capture="dashboard" crop={{ x: 270, y: 80, w: 1170, h: 640 }} x={70} y={150} width={1220} />
      <Float x={1020} y={40} width={500} tone="brand" rotate={-2}>
        <Muted size={17}>{t.forecastTitle}</Muted>
        <div style={{ fontSize: 46, fontWeight: 700, letterSpacing: -1.5, margin: "6px 0 4px" }}>{t.forecast}</div>
        <svg width="440" height="70" viewBox="0 0 440 70">
          <defs>
            <linearGradient id="fc" x1="0" x2="1">
              <stop offset="0" stopColor="#92fe9d" />
              <stop offset="1" stopColor="#00c9ff" />
            </linearGradient>
          </defs>
          <path d="M4 58 C60 56 80 30 130 38 S210 62 260 34 S340 10 436 8" fill="none" stroke="url(#fc)" strokeWidth="4" strokeLinecap="round" />
          <circle cx="436" cy="8" r="6" fill="#00c9ff" stroke="#000" strokeWidth="2" />
        </svg>
        <div style={{ display: "flex", justifyContent: "space-between", marginTop: 8 }}>
          <Muted size={15}>{t.forecastHint}</Muted>
          <Chip tone="azure" size={14}>
            {t.forecastNext}
          </Chip>
        </div>
      </Float>
      <Float x={1250} y={560} width={300} tone="electric" rotate={2} style={{ padding: 16 }}>
        <div style={{ fontSize: 17, fontWeight: 700 }}>{t.tooltipStage}</div>
        <Muted size={15}>{t.tooltipValue}</Muted>
      </Float>
      <Cursor x={1160} y={700} />
    </Backdrop>
  );
};

/** Won: the closing moment for the sign-in screen — the deal card stamped "Won" over the stage track. */
export const WonScene: React.FC<SceneProps> = ({ locale }) => {
  const t = TEXTS[locale];
  return (
    <Backdrop accent="lemon">
      <div style={{ position: "absolute", left: 120, top: 250, right: 120, display: "grid", gap: 14 }}>
        {t.stages.map((stage, i) => (
          <div key={stage} style={{ display: "flex", alignItems: "center", gap: 16, opacity: 0.35 + i * 0.13 }}>
            <span style={{ width: 120 + i * 120, height: 14, borderRadius: 14, backgroundImage: `${(GRAD as Record<string, string>)[STAGE_TONES[i]]}` }} />
            <Muted size={19} style={{ color: "#cfd3d6" }}>
              {stage}
            </Muted>
          </div>
        ))}
      </div>
      {[0, 1].map((i) => (
        <div
          key={i}
          style={{
            position: "absolute",
            left: 170 + i * 40,
            top: 680 + i * 30,
            width: 640,
            height: 300,
            borderRadius: 30,
            background: C.surface2,
            border: "1px solid rgba(255,255,255,0.06)",
            transform: `rotate(${i ? 5 : -6}deg)`,
            opacity: 0.6,
          }}
        />
      ))}
      <Float x={160} y={680} width={680} tone="brand" rotate={-2} style={{ padding: 34, borderRadius: 30 }}>
        <div style={{ fontSize: 30, fontWeight: 700, letterSpacing: -0.5 }}>{t.deal}</div>
        <div style={{ fontSize: 58, fontWeight: 700, letterSpacing: -2, marginTop: 14 }}>{t.dealAmount}</div>
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 22, paddingTop: 20, borderTop: "1px solid rgba(255,255,255,0.08)" }}>
          <Muted size={19}>{t.dealClient}</Muted>
        </div>
      </Float>
      <div style={{ position: "absolute", left: 560, top: 620, transform: "rotate(8deg)" }}>
        <Pill tone="brand" size={30} style={{ padding: "0 32px", height: 74, boxShadow: "0 0 60px rgba(0,201,255,0.6)" }}>
          <Tick tone="lemon" size={40} />
          {t.won}
        </Pill>
      </div>
    </Backdrop>
  );
};
