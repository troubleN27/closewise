import {
  Body,
  Button,
  Column,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Img,
  Link,
  Preview,
  Row,
  Section,
  Text,
} from "@react-email/components";

export type ActionEmailProps = {
  lang: string;
  preview: string;
  heading: string;
  paragraphs: string[];
  buttonLabel: string;
  url: string;
  fallbackLabel: string;
  footer: string;
};

/** Brand palette of the app (SPEC §10), written out for mail clients. */
const CANVAS = "#000000";
const SURFACE = "#0B0C0D";
const BORDER = "#1E2122";
const TEXT = "#FFFFFF";
const BODY_TEXT = "#D9DCDC";
const MUTED = "#898989";
const TEAL = "#00C9FF";
const GRADIENT = "linear-gradient(100deg, #92FE9D 0%, #00C9FF 100%)";
/** Absolute address for images: emails are opened outside the site. */
const APP_URL = (process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").replace(/\/$/, "");

/**
 * Branded transactional email with a single call to action, on the app's black canvas.
 * Gradients have a solid teal fallback for clients that ignore them (Outlook).
 */
export function ActionEmail({
  lang,
  preview,
  heading,
  paragraphs,
  buttonLabel,
  url,
  fallbackLabel,
  footer,
}: ActionEmailProps) {
  return (
    <Html lang={lang}>
      <Head>
        <meta name="color-scheme" content="dark" />
        <meta name="supported-color-schemes" content="dark" />
      </Head>
      <Preview>{preview}</Preview>
      <Body style={{ backgroundColor: CANVAS, fontFamily: "Onest, Segoe UI, Arial, sans-serif", margin: 0, color: TEXT }}>
        <Container style={{ maxWidth: 540, margin: "0 auto", padding: "36px 16px" }}>
          <Row style={{ marginBottom: 24 }}>
            <Column style={{ width: 30 }}>
              {/* The "Steps" mark as a PNG: mail clients do not render inline SVG. */}
              <Img src={`${APP_URL}/brand/logo-mark.png`} width="28" height="28" alt="" style={{ display: "block" }} />
            </Column>
            <Column>
              <Text style={{ fontSize: 19, fontWeight: 700, letterSpacing: "-0.02em", color: TEXT, margin: "0 0 0 8px" }}>
                Closewise
              </Text>
            </Column>
          </Row>
          <Section
            style={{
              backgroundColor: SURFACE,
              borderRadius: 18,
              padding: 32,
              border: `1px solid ${BORDER}`,
            }}
          >
            <div style={{ height: 2, borderRadius: 2, backgroundColor: TEAL, backgroundImage: GRADIENT, width: 56, margin: "0 0 22px" }} />
            <Heading as="h1" style={{ fontSize: 24, lineHeight: "32px", fontWeight: 700, letterSpacing: "-0.02em", color: TEXT, margin: "0 0 16px" }}>
              {heading}
            </Heading>
            {paragraphs.map((paragraph) => (
              <Text key={paragraph} style={{ fontSize: 15, lineHeight: "24px", color: BODY_TEXT, margin: "0 0 12px" }}>
                {paragraph}
              </Text>
            ))}
            <Button
              href={url}
              style={{
                backgroundColor: TEAL,
                backgroundImage: GRADIENT,
                color: "#000000",
                borderRadius: 10,
                padding: "13px 22px",
                fontSize: 15,
                fontWeight: 700,
                marginTop: 14,
              }}
            >
              {buttonLabel}
            </Button>
            <Hr style={{ borderColor: BORDER, margin: "30px 0 16px" }} />
            <Text style={{ fontSize: 13, lineHeight: "20px", color: MUTED, margin: 0 }}>
              {fallbackLabel}{" "}
              <Link href={url} style={{ color: TEAL, wordBreak: "break-all" }}>
                {url}
              </Link>
            </Text>
          </Section>
          <Text style={{ fontSize: 12, lineHeight: "18px", color: MUTED, margin: "22px 0 0", textAlign: "center" }}>
            {footer}
          </Text>
        </Container>
      </Body>
    </Html>
  );
}
