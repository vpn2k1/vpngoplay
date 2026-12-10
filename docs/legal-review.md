# Legal pages — publication checklist

Company source: vpn2k1/vpndigital, content/company.ts; public company URL: https://vpndigital.io.vn/vi/. Verify company details before release.

Reviewed sources: api/accounts.sql, api/src/auth.ts, api/src/social.ts, api/src/room.ts, api/wrangler.jsonc, src/lib/store.ts, src/lib/cloud.ts, src/lib/recognition.ts, src/lib/videos.ts, src/multiplayer/player.ts and index.html.

Before publishing:
- Confirm effective date, lawful bases, privacy contact, actual log/backup retention, Cloudflare data location/transfers and deletion handling.
- Confirm children's data requirements, age/guardian consent, and user rights process; legal links alone do not implement consent.
- Confirm third-party TikTok embeds, Google Fonts and any deployed analytics; implement prior consent or click-to-load if required, not just a notice.
- Establish and test a verified account deletion/support workflow (currently email request only, no self-service deletion API); confirm cascading community data deletion, backup handling and legally required response times.
- Review source content licenses and moderation/reporting process.
- Run npm ci, npm run lint, npm test and npm run build. Visit all six paths directly and via footer, registration notice and Settings in mobile/desktop and dark mode. Verify Cloudflare SPA fallback in preview.
- Legal copy is a draft for company review; no production deploy is performed by this change.
