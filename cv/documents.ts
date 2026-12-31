import { createHash } from "node:crypto";
import { copyFileSync, mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { Seo } from "../src/domain/Seo";
import { CvContent } from "./content";

export namespace CvDocuments {
  export const SOURCE_DIR = path.join(import.meta.dirname, "downloads");
  export const FINGERPRINT_FILE = "source.sha256";

  function paragraph(text: string, style = "Body"): string {
    return `<text:p text:style-name="${style}">${Seo.escapeHtml(text)}</text:p>`;
  }

  function heading(text: string, level: number): string {
    return `<text:h text:style-name="Heading${level}" text:outline-level="${level}">${Seo.escapeHtml(text)}</text:h>`;
  }

  function bulletList(items: readonly string[]): string {
    const listItems = items.map((item) => `<text:list-item>${paragraph(item)}</text:list-item>`).join("");
    return `<text:list text:style-name="Highlights">${listItems}</text:list>`;
  }

  export function render(): string {
    const { AUTHOR, SECTIONS, SUMMARY, URL } = CvContent;
    const sections = SECTIONS.map((section) => [
      heading(section.title, 1),
      ...section.entries.flatMap((entry) => {
        const titleLine = [CvContent.entryHeading(entry), entry.dates].filter(Boolean).join(" | ");
        return [
          ...(titleLine ? [heading(titleLine, 2)] : []),
          ...(entry.description ? [paragraph(entry.description)] : []),
          ...entry.details.map((detail) => paragraph(detail)),
          ...(entry.highlights?.length ? [bulletList(entry.highlights)] : []),
        ];
      }),
    ].join("")).join("");

    return `<?xml version="1.0" encoding="UTF-8"?>
<office:document office:version="1.3" office:mimetype="application/vnd.oasis.opendocument.text"
 xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0"
 xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0"
 xmlns:style="urn:oasis:names:tc:opendocument:xmlns:style:1.0"
 xmlns:fo="urn:oasis:names:tc:opendocument:xmlns:xsl-fo-compatible:1.0"
 xmlns:dc="http://purl.org/dc/elements/1.1/">
  <office:meta><dc:title>${Seo.escapeHtml(`${AUTHOR.name} - CV`)}</dc:title><dc:language>en</dc:language></office:meta>
  <office:styles>
    <style:default-style style:family="paragraph">
      <style:paragraph-properties fo:margin-top="0cm" fo:margin-bottom="0.09cm" fo:line-height="112%"/>
      <style:text-properties fo:font-family="Liberation Sans" fo:font-size="10.5pt" fo:language="en" fo:country="GB"/>
    </style:default-style>
    <style:style style:name="Body" style:family="paragraph"/>
    <style:style style:name="Contact" style:family="paragraph">
      <style:paragraph-properties fo:margin-bottom="0cm"/>
    </style:style>
    <style:style style:name="Title" style:family="paragraph">
      <style:paragraph-properties fo:keep-with-next="always"/>
      <style:text-properties fo:font-size="20pt" fo:font-weight="bold"/>
    </style:style>
    <style:style style:name="Heading1" style:family="paragraph">
      <style:paragraph-properties fo:margin-top="0.22cm" fo:keep-with-next="always"/>
      <style:text-properties fo:font-size="13pt" fo:font-weight="bold"/>
    </style:style>
    <style:style style:name="Heading2" style:family="paragraph">
      <style:paragraph-properties fo:margin-top="0.15cm" fo:keep-with-next="always"/>
      <style:text-properties fo:font-weight="bold"/>
    </style:style>
    <text:list-style style:name="Highlights">
      <text:list-level-style-bullet text:level="1" text:bullet-char="•">
        <style:list-level-properties text:space-before="0.35cm" text:min-label-width="0.4cm"/>
      </text:list-level-style-bullet>
    </text:list-style>
  </office:styles>
  <office:automatic-styles>
    <style:page-layout style:name="A4">
      <style:page-layout-properties fo:page-width="21cm" fo:page-height="29.7cm" fo:margin="1.5cm"/>
    </style:page-layout>
  </office:automatic-styles>
  <office:master-styles><style:master-page style:name="Standard" style:page-layout-name="A4"/></office:master-styles>
  <office:body><office:text>
    ${paragraph(AUTHOR.name, "Title")}
    ${paragraph(`${AUTHOR.role} | ${AUTHOR.location}`, "Contact")}
    ${paragraph(AUTHOR.email, "Contact")}
    ${paragraph(URL, "Contact")}
    ${paragraph(AUTHOR.linkedin, "Contact")}
    ${paragraph(AUTHOR.github)}
    ${heading("Summary", 1)}
    ${paragraph(SUMMARY)}
    ${sections}
  </office:text></office:body>
</office:document>`;
  }

  export function fingerprint(document: string): string {
    return createHash("sha256").update(document).digest("hex");
  }

  export function copyTo(dist: string): void {
    const stamp = readFileSync(path.join(SOURCE_DIR, FINGERPRINT_FILE), "utf8").trim();
    if (stamp !== fingerprint(render())) {
      throw new Error("CV downloads are out of date. Run bun run cv:export.");
    }
    const destination = path.join(dist, CvContent.PATH.slice(1));
    mkdirSync(destination, { recursive: true });
    for (const format of CvContent.FORMATS) {
      const file = `${CvContent.FILE_STEM}.${format}`;
      copyFileSync(path.join(SOURCE_DIR, file), path.join(destination, file));
    }
  }
}
