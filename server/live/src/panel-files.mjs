// Panel dosyaları, wrangler [[rules]] (type = "Text") ile paketlenir. YALNIZ Worker girişi (worker.mjs) içe aktarır;
// düz Node'da .html/.css/.js metin olarak içe aktarılamaz, testler dosya haritasını createWorker'a enjekte eder.
import indexHtml from "../public/index.html";
import appCss from "../public/app.css";
import appJs from "../public/app.js";
import chartsJs from "../public/charts.js";
import liveopsJs from "../public/liveops.js";
import utilJs from "../public/util.js";

export default {
  "index.html": indexHtml,
  "app.css": appCss,
  "app.js": appJs,
  "charts.js": chartsJs,
  "liveops.js": liveopsJs,
  "util.js": utilJs,
};
