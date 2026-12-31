import { Seo } from "../src/domain/Seo";
import { CvContent } from "./content";

const escape = Seo.escapeHtml;

export namespace CvPage {
  const PORTRAIT_PHOTOS = {
    colorful: { path: "paintings/cv-portrait.webp", width: 587 },
    "white-shirt": { path: "paintings/cv-white-shirt.webp", width: 586 },
  } as const;

  const PORTRAIT: { photo: keyof typeof PORTRAIT_PHOTOS; frame: "rectangle" | "circle" } = {
    photo: "colorful",
    frame: "rectangle",
  };
  const portraitPhoto = PORTRAIT_PHOTOS[PORTRAIT.photo];
  export const PORTRAIT_ASSET = portraitPhoto.path;

  export function render(origin: string, css: string, portrait: string): string {
    const { AUTHOR, PATH, SUMMARY, SECTIONS, FORMATS, FILE_STEM } = CvContent;
    const metadata = Seo.buildHeadTags(origin, {
      path: PATH,
      title: `CV | ${AUTHOR.name}, ${AUTHOR.role} in Berlin`,
      description: SUMMARY,
    });
    const downloads = FORMATS.map((format) =>
      `<a class="download download--${format}" href="${PATH}/${FILE_STEM}.${format}" download>Download ${format.toUpperCase()}</a>`,
    ).join("");
    const sections = SECTIONS.map((section) => `<section class="cv-section">
      <h2>${escape(section.title)}</h2>
      <div class="cv-entries">${section.entries.map((entry) => `<div class="cv-entry">
        ${entry.title ? `<h3>${escape(entry.title)}</h3>` : ""}
        ${entry.context || entry.dates ? `<p class="cv-context">${escape([entry.context, entry.dates].filter(Boolean).join(" · "))}</p>` : ""}
        ${entry.description ? `<p>${escape(entry.description)}</p>` : ""}
        ${entry.details.map((detail) => `<p>${escape(detail)}</p>`).join("")}
        ${entry.highlights?.length ? `<ul class="cv-highlights">${entry.highlights.map((highlight) => `<li>${escape(highlight)}</li>`).join("")}</ul>` : ""}
        ${entry.link?.href ? `<a href="${escape(entry.link.href)}">${escape(entry.link.label)}</a>` : ""}
        ${entry.link && !entry.link.href ? `<p class="cv-context">${escape(entry.link.label)}</p>` : ""}
      </div>`).join("")}</div>
    </section>`).join("");

    return `<!DOCTYPE html>
<html lang="en"><head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#11101d">
<link rel="icon" href="/favicon.ico" sizes="any">
${metadata}
<style>${css}</style></head>
<body>
<a class="skip" href="#cv-content">Skip to CV</a>
<nav class="cv-nav" aria-label="Site navigation"><a href="/">← Personal site</a><a href="mailto:${escape(AUTHOR.email)}">Email</a></nav>
<main id="cv-content">
  <header class="cv-hero">
    <div class="cv-intro">
      <p class="cv-location">${escape(AUTHOR.role)} <span aria-hidden="true">·</span> ${escape(AUTHOR.location)}</p>
      <h1>${escape(AUTHOR.name)}</h1>
      <p class="cv-summary">${escape(SUMMARY)}</p>
      <div class="cv-downloads">${downloads}</div>
    </div>
    <div class="cv-portrait" data-photo="${PORTRAIT.photo}" data-frame="${PORTRAIT.frame}">
      <img src="${escape(portrait)}" width="${portraitPhoto.width}" height="780" alt="Portrait of ${escape(AUTHOR.name)}">
    </div>
  </header>
  <div class="cv-body">${sections}</div>
</main>
<footer class="cv-footer">
  <a href="mailto:${escape(AUTHOR.email)}">${escape(AUTHOR.email)}</a>
  <a href="${escape(AUTHOR.linkedin)}">LinkedIn</a>
  <a href="${escape(AUTHOR.github)}">GitHub</a>
</footer>
</body></html>`;
  }
}
