export default function Home() {
  return (
    <main style={{ fontFamily: "system-ui, sans-serif", margin: "3rem" }}>
      <h1>Slack DeepResearch Agent</h1>
      <p>This app hosts a Slack research agent that uses Vercel AI SDK and Valyu for daily reports.</p>
      <p>Use the Slack configuration UI or the markdown fallback config in <code>.config/research-config.md</code>.</p>
      <p>Deploy to Vercel and wire Slack webhooks to <code>/api/webhooks/slack</code> and interactions to <code>/api/interactions</code>.</p>
    </main>
  );
}
