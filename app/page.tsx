export default function Home() {
  const installUrl = process.env.NEXT_PUBLIC_SLACK_INSTALL_URL || "/api/slack/install";

  return (
    <main style={{ fontFamily: "system-ui, sans-serif", margin: "3rem", maxWidth: "640px" }}>
      <h1>Daily Report & Research Agent</h1>
      <p>A Slack agent that uses the Vercel AI SDK and Valyu to generate daily deep research reports across multiple channels and DMs.</p>
      <a
        href={installUrl}
        style={{
          display: "inline-block",
          marginTop: "1rem",
          padding: "0.75rem 1.5rem",
          backgroundColor: "#4A154B",
          color: "#fff",
          textDecoration: "none",
          borderRadius: "6px",
          fontWeight: 600,
        }}
      >
        Add to Slack
      </a>
      <p style={{ marginTop: "2rem", fontSize: "0.875rem", color: "#666" }}>
        After installing, open the App Home tab to configure your Valyu API key and set up reports.
      </p>
    </main>
  );
}
