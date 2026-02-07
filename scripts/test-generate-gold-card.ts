import path from "node:path";
import { writeFile } from "node:fs/promises";

import {
  generateGoldCardPdf,
  type GoldCardPdfInput,
} from "../lib/certificate/generateGoldCardPdf";

async function main() {
  const sampleInput: GoldCardPdfInput = {
    originCrestId: "OC-AB12-CD34-EF56",
    shortHashFile: "A1B2C3D4",
    fileType: "image",
    category: "png",
    timestampUtc: new Date().toISOString(),
    packageType: "PRO",
    aiDna: {
      category: "image",
      mimeType: "image/png",
      fileSizeBytes: 2_560_000,
      width: 2048,
      height: 1152,
      aspectRatio: 2048 / 1152,
      colorSpace: "RGB",
    },
  };

  console.log("Generating GoldCard PDF for:", sampleInput.originCrestId);

  const pdfBytes = await generateGoldCardPdf(sampleInput);
  const outputName = process.argv[2] ?? "gold-card-sample.pdf";
  const outputPath = path.resolve(process.cwd(), outputName);

  await writeFile(outputPath, pdfBytes);
  console.log(`GoldCard PDF written to ${outputPath}`);
}

main().catch((error) => {
  console.error("Failed to generate GoldCard PDF:", error);
  process.exitCode = 1;
});

