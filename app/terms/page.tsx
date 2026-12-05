import { GEBRUIKSVOORWAARDEN, TERMS_OF_USE, TERMS_DATE, TERMS_VERSION } from "@/constants/legal";
import { BackButton } from "../privacy/BackButton";

export const metadata = {
  title: "Terms of Use — TulipDay",
  description: "Terms of use and sale for the TulipDay app and season pass.",
};

// Losse, statische pagina buiten de locale-layout, net als /privacy: kopers
// op de website moeten de voorwaarden vóór het afrekenen kunnen lezen. De
// tekst komt uit constants/legal.ts (dezelfde als in de onboarding).

const BRAND = "#E8102A";

function Terms({ text }: { text: string }) {
  return (
    <>
      {text.split("\n\n").map((block) => {
        const [first, ...rest] = block.split("\n");
        return (
          <section key={first} style={{ marginBottom: 28 }}>
            <h3 style={{ fontSize: 16, fontWeight: 700, color: "#1A1A1A", marginBottom: 8 }}>{first}</h3>
            {rest.map((line) => (
              <p key={line} style={{ fontSize: 15, color: "#444", lineHeight: 1.7, marginBottom: 8 }}>{line}</p>
            ))}
          </section>
        );
      })}
    </>
  );
}

export default function TermsPage() {
  return (
    <div style={{
      minHeight: "100vh",
      backgroundColor: "#FAFAF9",
      padding: "0 0 60px",
      fontFamily: "Inter, system-ui, sans-serif",
    }}>
      <div style={{
        position: "relative",
        backgroundColor: BRAND,
        padding: "calc(env(safe-area-inset-top) + 48px) 24px 32px",
        textAlign: "center",
      }}>
        <BackButton />
        <h1 style={{ fontSize: 28, fontWeight: 800, color: "#fff", margin: 0 }}>
          TulipDay
        </h1>
        <p style={{ fontSize: 14, color: "rgba(255,255,255,0.85)", marginTop: 4 }}>
          Terms of Use · Gebruiksvoorwaarden
        </p>
      </div>

      <div style={{ maxWidth: 680, margin: "0 auto", padding: "40px 24px" }}>
        <p style={{ fontSize: 13, color: "#767676", marginBottom: 32 }}>
          Versie {TERMS_VERSION} · {TERMS_DATE} ·{" "}
          <a href="#en" style={{ color: BRAND, fontWeight: 600 }}>English below</a> ·{" "}
          <a href="/privacy" style={{ color: BRAND, fontWeight: 600 }}>Privacybeleid / Privacy policy</a>
        </p>

        <h2 style={{ fontSize: 22, fontWeight: 800, color: "#1A1A1A", marginBottom: 24 }}>Gebruiksvoorwaarden</h2>
        <Terms text={GEBRUIKSVOORWAARDEN} />

        <hr style={{ border: "none", borderTop: "1px solid #E5E5E5", margin: "40px 0" }} />

        <h2 id="en" style={{ fontSize: 22, fontWeight: 800, color: "#1A1A1A", marginBottom: 24 }}>Terms of Use</h2>
        <Terms text={TERMS_OF_USE} />
      </div>
    </div>
  );
}
