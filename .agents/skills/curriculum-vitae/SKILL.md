---
name: curriculum-vitae
description: Curate, review, tailor, and export Dennis Loska's software engineering CV in the loska repository. Use for CV, resume, career history, portfolio CV page, or ATS-readable application document work, including incorporating a new work-history export.
---

# Dennis Loska's CV

Maintain a public web CV with the site's visual character and two straightforward application downloads, a text-based A4 PDF and an editable DOCX. Dennis wants the personal site, including its expression of his Christian faith, to remain an honest signal of fit. Give recruiters a direct route to his engineering evidence through the CV.

Read [the CV editing and export guide](../../../cv/README.md) for the sourced writing targets, parser guidance, and verification procedure. Use [the existing CV content](../../../cv/content.ts) as the starting point for any edit.

## Curate the work history

- Keep Experience in reverse chronological order. The known sequence is Doctolib GmbH, Aaron GmbH, then HTW Berlin under Education. Add titles, dates, degrees, technologies, and outcomes only when supported by Dennis or reliable evidence. Leave unknown fields unspecified.
- When Dennis provides his Doctolib work export, group the material by initiative. Establish his own contribution, the scope, and the outcome. Choose the most relevant accomplishments for the target role. Include metrics only when verified and appropriate for public use. Keep the raw export and private work details out of the committed site and downloads.
- Use `description` for one sentence of roughly 20 to 35 words on role scope. Use `highlights` for distinct achievements. Aim for three to five bullets for Doctolib, roughly 15 to 30 words each, and one to three for older roles. Lead with relevant impact and use the job posting's terminology where it accurately fits the work.
- Budget one A4 page and roughly 300 to 450 words for the current application CV. A second page can carry additional relevant engineering evidence. These are editorial targets. Preserve readable type and review actual pagination.

## Render and verify

- Edit the shared CV source for content changes. Keep the web, PDF, and DOCX aligned. Preserve one column, standard section headings, selectable text, native lists, and body-level contact details in the application documents. Use the format requested by the employer and review autofill when a portal provides it.
- After an edit that affects the application documents, run `bun run cv:export` and `bun run verify:full`. Check PDF page count, extracted text and reading order, and DOCX layout. Keep the generated files and source fingerprint together. For a web-only CV change, run the site checks and verify the resulting route.
- When reporting the work, explain the key editorial choices, identify any unverified details, and distinguish local extraction checks from actual portal parsing.
