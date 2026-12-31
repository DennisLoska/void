import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { CvContent } from "../cv/content";
import { CvDocuments } from "../cv/documents";

const workspace = mkdtempSync(path.join(os.tmpdir(), "loska-cv-"));
const profile = pathToFileURL(path.join(workspace, "libreoffice")).href;
const source = path.join(workspace, `${CvContent.FILE_STEM}.fodt`);
const document = CvDocuments.render();
writeFileSync(source, document);

for (const filter of ["pdf:writer_pdf_Export", "docx:Office Open XML Text"]) {
  execFileSync(
    "libreoffice",
    [`-env:UserInstallation=${profile}`, "--headless", "--convert-to", filter, "--outdir", workspace, source],
    { stdio: "inherit", timeout: 60_000 },
  );
}

mkdirSync(CvDocuments.SOURCE_DIR, { recursive: true });
for (const format of CvContent.FORMATS) {
  const name = `${CvContent.FILE_STEM}.${format}`;
  copyFileSync(path.join(workspace, name), path.join(CvDocuments.SOURCE_DIR, name));
}
writeFileSync(path.join(CvDocuments.SOURCE_DIR, CvDocuments.FINGERPRINT_FILE), `${CvDocuments.fingerprint(document)}\n`);
