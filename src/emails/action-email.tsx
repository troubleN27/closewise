import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Link,
  Preview,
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

const BRAND = "#7C3AED";
const TEXT = "#0F172A";
const MUTED = "#64748B";

/** Branded transactional email with a single call to action. */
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
      <Head />
      <Preview>{preview}</Preview>
      <Body style={{ backgroundColor: "#F8FAFC", fontFamily: "Inter, Segoe UI, Arial, sans-serif", margin: 0 }}>
        <Container style={{ maxWidth: 520, margin: "0 auto", padding: "32px 16px" }}>
          <Text style={{ fontSize: 20, fontWeight: 700, color: BRAND, margin: "0 0 24px" }}>
            Closewise
          </Text>
          <Section
            style={{ backgroundColor: "#FFFFFF", borderRadius: 12, padding: 32, border: "1px solid #E2E8F0" }}
          >
            <Heading as="h1" style={{ fontSize: 22, lineHeight: "30px", color: TEXT, margin: "0 0 16px" }}>
              {heading}
            </Heading>
            {paragraphs.map((paragraph) => (
              <Text key={paragraph} style={{ fontSize: 15, lineHeight: "24px", color: TEXT, margin: "0 0 12px" }}>
                {paragraph}
              </Text>
            ))}
            <Button
              href={url}
              style={{
                backgroundColor: BRAND,
                color: "#FFFFFF",
                borderRadius: 8,
                padding: "12px 20px",
                fontSize: 15,
                fontWeight: 600,
                marginTop: 12,
              }}
            >
              {buttonLabel}
            </Button>
            <Hr style={{ borderColor: "#E2E8F0", margin: "28px 0 16px" }} />
            <Text style={{ fontSize: 13, lineHeight: "20px", color: MUTED, margin: 0 }}>
              {fallbackLabel}{" "}
              <Link href={url} style={{ color: BRAND, wordBreak: "break-all" }}>
                {url}
              </Link>
            </Text>
          </Section>
          <Text style={{ fontSize: 12, lineHeight: "18px", color: MUTED, margin: "20px 0 0", textAlign: "center" }}>
            {footer}
          </Text>
        </Container>
      </Body>
    </Html>
  );
}
