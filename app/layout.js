import "./globals.css";

export const metadata = {
  title: "SecureAssist — Encrypted Profile Vault & Autofill",
  description:
    "Split-screen demonstration of SecureAssist AES-256 encrypted profile vault and legacy government portal autofill.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
