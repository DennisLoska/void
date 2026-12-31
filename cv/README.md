# Editing and exporting the CV

[content.ts](content.ts) is the source for the public page and both application files. The site build renders semantic HTML. The document exporter renders a single flat OpenDocument Text template and uses LibreOffice Writer to convert it to PDF and DOCX. Commit the updated source, both downloads, and the generated fingerprint together. The site build checks the fingerprint and uses the committed exports, so deployment needs only Bun.

## Add or revise a role

- Under **Experience**, put the most recent role first. Set `title` to the actual job title, `context` to the employer, and `dates` to a consistent month-and-year range, for example `Mar 2024 - Present`. Use dates you can verify.
- Use `description` for one sentence of about 20 to 35 words on the product, team, or scope you owned. Put supporting evidence in `highlights`, with one achievement per string. The web and document renderers place the paragraph above a real bulleted list.
- For Doctolib, aim for three to five bullets, with five as a practical ceiling. Older roles can often fit in one to three. Aim for 15 to 30 words per bullet and about one or two lines in the exported document. Lead with the most relevant achievement and give the action, scope, and result. Use verified figures where they are available. [University of Washington resume guide](https://careers.uw.edu/resources/beyond-academia-turn-your-cv-into-a-resume/) · [Eastern Washington University resume guide](https://www.ewu.edu/careercenter/resume/)
- Aim for one A4 page with the current history. Two pages are reasonable if the additional engineering work is relevant. Use roughly 300 to 450 words as a starting budget for a single page and verify the exported layout at the template's 11-point body size. The word and bullet budgets are editing targets. The renderer preserves all supplied entries. [University of Washington resume guide](https://careers.uw.edu/resources/beyond-academia-turn-your-cv-into-a-resume/)
- Keep the raw Doctolib work export outside this public CV source. Group the material by initiative, record your own contribution and its outcome, and select the strongest public-shareable examples for the target role.

## Switch the web portrait

In [page.ts](page.ts), choose `colorful` or `white-shirt` for `PORTRAIT.photo`, and `rectangle` or `circle` for `PORTRAIT.frame`. Each combination has a head-and-shoulders crop. Run `bun run verify:full` and check the web page after switching.

## Check the application files

The application files use one column, standard section names, selectable text, body-level contact details, and a consistent reading order. Keep layout tables, sidebars, text boxes, graphics, and contact information in headers or footers out of the application template. Greenhouse identifies these layout choices as potential causes of partial parses. Lever supports text-based PDF and DOCX. Parser behavior and upload limits vary by platform. [Greenhouse parse troubleshooting](https://support.greenhouse.io/hc/en-us/articles/200989175-Unsuccessful-resume-parse) · [Lever resume parsing](https://help.lever.co/s/article/Understanding-Resume-Parsing)

Use the format the posting requests. A text-based PDF is a reasonable default, and DOCX is useful when Word is required or the PDF autofill comes out wrong. Review the portal's imported contact, employer, title, dates, and education fields before submitting. [MyGreenhouse candidate FAQ](https://support.greenhouse.io/hc/en-us/articles/43418495049499-MyGreenhouse-FAQ-for-Candidates)

With LibreOffice Writer installed, regenerate and run the site checks.

```sh
bun run cv:export
bun run verify:full
```

Open both files to check page breaks and bullet wrapping. Select and copy the PDF text into a plain-text editor, or use `pdftotext cv/downloads/Dennis-Loska-CV.pdf -` if Poppler is installed. Check that the name, contact details, employers, titles, dates, and bullets appear in order. This checks text extraction locally. The portal's autofill provides the system-specific check.
