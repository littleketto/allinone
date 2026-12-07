import "dotenv/config";
import { syncAllItuProgramsFromObs } from "../src/modules/itu-prereq/scraper/syncService";

async function main() {
  const start = Date.now();
  console.log("İTÜ ÖBS tam senkronizasyon başlıyor (tüm fakülteler, programlar ve yıllar)...");

  const result = await syncAllItuProgramsFromObs((msg) => {
    const elapsed = ((Date.now() - start) / 1000).toFixed(1);
    console.log(`[${elapsed}s] ${msg}`);
  });

  const totalSec = ((Date.now() - start) / 1000).toFixed(1);
  console.log(`\nTamamlandı (${totalSec}s):`);
  console.log(
    JSON.stringify(
      {
        totalFaculties: result.totalFaculties,
        totalPrograms: result.totalPrograms,
        totalCurriculumPlans: result.totalCurriculumPlans,
        totalBranchesSynced: result.totalBranchesSynced,
        totalCoursesSynced: result.totalCoursesSynced,
        failedCount: result.failedPlans.length,
      },
      null,
      2
    )
  );
  if (result.failedPlans.length > 0) {
    console.log("Başarısız planlar (ilk 10):", result.failedPlans.slice(0, 10));
  }
  process.exit(0);
}

main().catch((err) => {
  console.error("Tam senkronizasyon hatası:", err);
  process.exit(1);
});
