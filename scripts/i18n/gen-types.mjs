import { writeTypes, isCurrent } from "./lib.mjs";
if (process.argv.includes("--check")) {
  if (!isCurrent()) {
    console.error("src/i18n/generated güncel değil: npm run i18n:types");
    process.exit(1);
  }
} else writeTypes(process.argv.slice(2).filter((a) => !a.startsWith("--")));
