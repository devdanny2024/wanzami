# Wanzami production design

The user approved the Cinema redesign for the live `wanzami.tv` site on 24 November 2026 and chose The Premiere, the first splash alternative. This is the real production repository; its frontend is `Wanzami/`.

Preserve the working authentication, profiles, catalogue, payment verification, live services and protected player. Never replace these with the review prototype's mock account/payment/contact flows. Use real catalogue data and actual movie stills; keep decorative arrows out of navigation and buttons.

Vercel project: `wanzami`, ID `prj_6BPxis9HBqa7MrBKHjjR5hTwQGKt`, scope `blvckcodeios-projects`, root directory `Wanzami`. Run Vercel commands from this repository root. Build a candidate with `vercel deploy --prod --skip-domain --project wanzami --scope blvckcodeios-projects --yes`; verify it before `vercel promote`. Keep production environment variables and build settings intact.

The selected opening is in `Wanzami/src/components/cinema/PremiereSplash.tsx`. Sound begins with a user gesture; mute, skip and reduced-motion support must remain. The chant and still-image provenance are documented beside the public assets.

The former production release was `wanzami-547f4znwy-blvckcodeios-projects.vercel.app` (deployment `dpl_Fg797SnAFLbJpaq9K6UfvJn2cFV7`, source commit `617486ec75f0f66cfffe891a9b13088f5b9f171b`). Use an explicit release URL when rolling back; do not accidentally roll back to an unrelated old design prototype.
