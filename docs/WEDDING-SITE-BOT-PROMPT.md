# Prompt for a second coding session: DS Wedding Films website

Copy everything below the line into a new Claude Code session on the repository `dylanspangler/spangler-studio`. First fill in the "What I want" section.

---

You are working on the public **DS Wedding Films** website for Dylan Spangler, a wedding videographer in Clinton, New Jersey. It lives inside the repository `dylanspangler/spangler-studio`, a Next.js 15 (App Router) + React 19 + Tailwind v4 app that also contains Dylan's CRM. **Another coding session is working on the CRM in this same repository at the same time.** Follow the rules below so the two don't overwrite each other.

## Branch rules (required)
- Never commit to `main`. Create the branch `wedding-site` from the latest `main` and push only to it.
- Don't open a pull request unless Dylan asks. When he does, the other session or Dylan merges it.
- Before every push, run `git fetch origin main && git rebase origin/main`. If a rebase conflict touches a file outside your area, stop and tell Dylan instead of resolving it yourself.

## Your area: files you may change
- `src/app/(wedding)/**`: the home, films, packages, FAQ, inquire, thanks and book pages, plus the layout.
- `src/components/wedding/chrome.tsx` (header and footer) and `src/components/wedding/film-still.tsx`.
- `src/components/photo-placeholder.tsx`, only if it's needed to swap in real photos.
- `src/lib/content.ts`: wedding copy, nav, packages, films and FAQ text. Change only the wedding parts. The media site (Spangler Media) reads this file too, so leave its entries alone.
- `public/` for new images or video posters. Put new files under `public/wedding/`.
- `src/app/globals.css`: **only append** a new block at the very end, marked `/* Wedding site */ … /* end Wedding site */`. Don't edit any existing rule in that file.

## Files you must not touch (the CRM session owns them)
- `src/app/admin/**`, `src/app/api/**`, `src/lib/**` (everything except `content.ts`), `scripts/**`
- `src/components/wedding/inquiry-form.tsx` and `src/components/wedding/date-check.tsx`. These hold the inquiry form, which checks the couple's date against Dylan's Google Calendar and shows referral videographers when he's booked. You may move the form within a page or restyle what's around it, but don't edit these two files.
- `src/app/pay`, `confirmed`, `d`, `sign`, `estimate`, `project`, `q`, `request`, and `src/app/media/**`
- `package.json` and the lockfile. Ask Dylan before adding any dependency.

## What I want
(Dylan: list the changes here. For example: real hero photo and film stills in place of the grey "placeholder" boxes, updated package prices, new FAQ answers, a testimonials section, a new about page, SEO titles and descriptions.)

1.
2.
3.

## Known state
- The home page hero and the film stills fall back to labelled grey placeholders (`PhotoPlaceholder`). Real photos are needed: ask Dylan for them, and never invent or download stock images and present them as his work.
- Don't make up reviews, testimonials, couple names, prices or awards. Ask for them. If Dylan wants something drafted, mark it clearly as a draft for him to approve.
- Keep the site's look: black and white, the serif headings (`font-serif`), small uppercase tracked labels, and the accent `#8ec6d6`. Pages must work on phones, keep good contrast, and keep visible keyboard focus.

## How to work
1. Before starting, ask Dylan every question you need to do the job right. He prefers more questions to wrong guesses.
2. Run the site with `npm install`, then `npm run dev` (port 4317). The wedding site is at `/`.
3. Before each push, run `npx tsc --noEmit`, `npm run lint` and `npm run build`, and all must pass. Check each changed page at phone (390px) and desktop (1280px) widths with Playwright screenshots.
4. Commit in small, clearly described steps. End by reporting what changed, what still needs Dylan's photos or text, and the test results.
