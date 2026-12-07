import "dotenv/config";
import { syncProgramFromObs } from "../src/modules/itu-prereq/scraper/syncService";
import { PILOT_KKTC_CEN } from "../src/modules/itu-prereq/scraper/obsScraper";

async function main() {
  console.log("İTÜ ÖBS senkronizasyonu başlıyor (Pilot: KKTC Bilgisayar Müh.)...");
  const result = await syncProgramFromObs(PILOT_KKTC_CEN);
  console.log(JSON.stringify(result, null, 2));
  process.exit(0);
}

main().catch((err) => {
  console.error("Senkronizasyon hatası:", err);
  process.exit(1);
});
