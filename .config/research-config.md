---
deliveryType: channel
channelId: "#general"
reportTime: "09:00"
timezone: "UTC"
category: "enterprise software"
searchType: "all"
maxNumResults: 8
outputFormat: "markdown"
model: "heavy"
---

# Valyu DeepResearch Bot Configuration

This file is a markdown-based fallback configuration for the daily report.

## Where to put the prompt

The research prompt goes in the markdown body below the frontmatter block. Do not put it inside the `---` section. The body is parsed as the query text.

If you want, you can instead define a shorter prompt in the frontmatter with:

```yaml
query: "Your shorter prompt here"
```

But the preferred method is a long-form prompt in the body.

---

<!-- Start your multi-paragraph research prompt below this line -->

Write a long-form Valyu research brief on enterprise AI agents, including the following:

- A 4-5 paragraph overview of current market trends.
- Key competitor developments and differentiators.
- Recent funding, M&A, or product launch activity.
- Potential risks, regulatory concerns, and adoption barriers.
- Recommended next steps for internal strategy and execution.

The report should be framed for a leadership audience and include a strong executive summary.

- `deliveryType`: `channel` or `dm`
- `channelId`: Slack channel name (e.g. `#general`) or channel ID
- `reportTime`: local time in `HH:MM` format
- `timezone`: IANA timezone name used for display only
- `searchType`: `all`, `web`, or `proprietary`
- `maxNumResults`: how many source results to fetch
- `outputFormat`: `markdown` or `pdf`
- `model`: Valyu model name (for example, `heavy` or `fast`)
