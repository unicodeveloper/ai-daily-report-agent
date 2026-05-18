export const metadata = {
  title: "Slack DeepResearch Agent",
  description: "Slack DeepResearch Agent with Vercel AI SDK and Valyu integration.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
