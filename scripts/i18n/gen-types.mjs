import { writeTypes, isCurrent } from "./lib.mjs";
if (process.argv.includes("--check")) {
  if (!isCurrent()) {
    console.error("strings.generated.ts güncel değil: npm run i18n:types");
    process.exit(1);
  }
} else writeTypes();
