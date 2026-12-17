// Üretim ağı verisi: ham maddeler, makine tipleri ve tarifler. Motor kodu değildir; yeni ürün
// eklemek için bu tablolara satır eklenir. Kimlikler kalıcıdır: yayımlanmış bir kimlik değiştirilmez
// veya başka bir ürüne verilmez (oyuncu kayıtlarında stok, hat ve sipariş anahtarıdır).
// Tutarlar TL olarak yazılır, katalog kuruşa çevirir. Süreler saniyedir.
// Görünen ad ve birimler locales/<dil>/names.json içindedir; tablolardaki ad/birim sütunları Türkçe kaynak
// metindir ve katalog tarafından kullanılmaz (okunduğunda çevrilir).
import { localized } from "../i18n/lazy.ts";

/** Üretim kolu: mobilya atölyesi her zaman açıktır, diğerleri sanayi bölgesindeki fabrikayla açılır. */
export type Branch = "furniture" | "textile" | "plastics" | "food" | "metal" | "building" | "electronics" | "automotive" | "fashion";
export const branchIds: Branch[] = ["furniture", "textile", "plastics", "food", "fashion", "metal", "building", "electronics", "automotive"];
/** Kol adları: her okunuşta etkin dilde çevrilir (names.json: branch.<kol>); Object.keys/entries korunur. */
export const branchNames = {} as Record<Branch, string>;
for (const b of branchIds) localized(branchNames, b, `names:branch.${b}`);
/**
 * Kolun kâr hızı (kuruş / hat saniyesi, seviye-1 hat): tarif fiyatı bu hızdan türetilir.
 * İleri sektörler daha hızlı kazandırır ama makineleri ve zincirleri pahalıdır.
 */
export const branchRate: Record<Branch, number> = {
  furniture: 2900,
  textile: 3200,
  plastics: 3400,
  food: 3600,
  fashion: 3700,
  metal: 3900,
  building: 4200,
  electronics: 4800,
  automotive: 5500,
};

/** [kimlik, ad, birim, kol, liste fiyatı TL, hacim, görsel ailesi, renk] */
export type RawRow = [string, string, string, Branch, number, number, string, string];
export const RAW: RawRow[] = [
  ["tomruk", "Tomruk", "adet", "furniture", 400, 6, "billets", "#8d5d36"],
  ["tutkal", "Tutkal", "kg", "furniture", 30, 1, "drum", "#e9dfc6"],
  ["vernik", "Vernik", "lt", "furniture", 60, 1, "drum", "#b5651d"],
  ["pamuk", "Ham pamuk", "kg", "textile", 25, 1, "sack", "#f2eee6"],
  ["tekstil-boyasi", "Tekstil boyası", "kg", "textile", 70, 1, "drum", "#3e6f9a"],
  ["granul", "Plastik granül", "kg", "plastics", 40, 1, "sack", "#e8eaea"],
  ["pigment", "Renk pigmenti", "kg", "plastics", 90, 1, "drum", "#c0392b"],
  ["bugday", "Buğday", "kg", "food", 8, 1, "sack", "#c9a764"],
  ["cig-sut", "Çiğ süt", "lt", "food", 15, 1, "drum", "#f4f4ef"],
  ["seker", "Şeker", "kg", "food", 22, 1, "sack", "#fafafa"],
  ["meyve", "Meyve", "kg", "food", 18, 1, "crate", "#d9822b"],
  ["kakao", "Kakao", "kg", "food", 120, 1, "sack", "#5b3a29"],
  ["celik-sac", "Çelik sac", "kg", "metal", 28, 1, "coil", "#9aa3a6"],
  ["alasim-kutuk", "Alaşım kütüğü", "kg", "metal", 55, 1, "billets", "#c8cdd0"],
  ["aluminyum", "Alüminyum külçe", "kg", "metal", 75, 1, "billets", "#d6dadc"],
  ["bakir", "Bakır", "kg", "electronics", 140, 1, "coil", "#b87333"],
  ["cimento", "Çimento", "kg", "building", 6, 1, "sack", "#a8a8a3"],
  ["kum", "Kum ve agrega", "kg", "building", 2, 1, "sack", "#d8c08a"],
  ["kil", "Kil", "kg", "building", 3, 1, "sack", "#a0522d"],
  ["soda", "Soda külü", "kg", "building", 12, 1, "sack", "#f0f0f0"],
  ["silikon-yonga", "Yarı iletken yonga", "adet", "electronics", 120, 1, "board", "#26292b"],
  ["pasif-bilesen", "Pasif bileşen seti", "set", "electronics", 45, 1, "kitBox", "#2f6aa3"],
  ["kaucuk", "Kauçuk", "kg", "automotive", 50, 1, "block", "#2b2b2b"],
  ["ambalaj", "Karton ambalaj", "adet", "food", 6, 1, "crate", "#b48a5a"],
  ["yun", "Ham yün", "kg", "fashion", 55, 1, "sack", "#efe6d2"],
];

/** [kimlik, kol, ad, fiyat TL, enerji kuruş/sn, ekip] */
export type MachineRow = [string, Branch, string, number, number, number];
export const MACHINES: MachineRow[] = [
  ["hizar", "furniture", "Hızar hattı", 60000, 150, 1],
  ["panel-presi", "furniture", "Panel presi", 110000, 170, 1],
  ["ahsap-cnc", "furniture", "CNC ahşap işleme", 160000, 190, 2],
  ["doseme", "furniture", "Döşeme ve montaj", 140000, 120, 2],
  ["iplik", "textile", "İplik eğirme", 120000, 180, 1],
  ["dokuma", "textile", "Dokuma tezgâhı", 150000, 200, 1],
  ["boyahane", "textile", "Boyahane", 130000, 230, 1],
  ["konfeksiyon", "textile", "Konfeksiyon hattı", 170000, 120, 3],
  ["ekstruder", "plastics", "Ekstrüder", 180000, 260, 1],
  ["enjeksiyon", "plastics", "Enjeksiyon presi", 240000, 300, 1],
  ["sisirme", "plastics", "Şişirme makinesi", 200000, 280, 1],
  ["plastik-montaj", "plastics", "Plastik montaj", 160000, 140, 2],
  ["degirmen", "food", "Değirmen", 220000, 240, 1],
  ["firin", "food", "Endüstriyel fırın", 260000, 320, 2],
  ["sut-isleme", "food", "Süt işleme", 280000, 220, 2],
  ["gida-paket", "food", "Gıda paketleme", 240000, 160, 2],
  ["hadde", "metal", "Haddehane", 320000, 380, 2],
  ["metal-pres", "metal", "Kesim ve şekil presi", 300000, 340, 1],
  ["kaynak", "metal", "Kaynak hücresi", 340000, 300, 2],
  ["torna", "metal", "CNC torna", 380000, 260, 1],
  ["harc", "building", "Harç karıştırıcı", 360000, 300, 1],
  ["blok-presi", "building", "Blok presi", 380000, 340, 2],
  ["seramik", "building", "Seramik fırını", 450000, 420, 2],
  ["cam", "building", "Cam fırını", 520000, 460, 2],
  ["pcb", "electronics", "PCB üretimi", 600000, 260, 1],
  ["smt", "electronics", "SMT dizgi hattı", 750000, 240, 1],
  ["elektronik-montaj", "electronics", "Elektronik montaj", 650000, 160, 3],
  ["kablo", "electronics", "Kablo hattı", 500000, 220, 1],
  ["dokum", "automotive", "Döküm hattı", 900000, 480, 2],
  ["oto-cnc", "automotive", "CNC işleme merkezi", 1100000, 360, 1],
  ["kaplama", "automotive", "Kaplama ve vulkanizasyon", 850000, 400, 2],
  ["oto-montaj", "automotive", "Otomotiv montaj", 1200000, 220, 4],
  ["yun-hatti", "fashion", "Yün eğirme ve dokuma", 240000, 220, 1],
  ["orme", "fashion", "Örme makinesi", 260000, 200, 1],
  ["moda-atolyesi", "fashion", "Moda atölyesi", 300000, 140, 3],
];

/**
 * [kimlik, ad, birim, makine, hat seviyesi, parti çıktısı, süre sn, girdiler "kimlik:adet,...",
 *  hacim, görsel ailesi, renk]
 * Girdi olarak ham madde, başka tarif çıktısı veya eski hatların ürünleri (board, kit, sanayi
 * ürünleri) kullanılabilir. Döngü yoktur (katalog kurulurken denetlenir).
 */
export type RecipeRow = [string, string, string, string, 1 | 2 | 3, number, number, string, number, string, string];
export const RECIPES: RecipeRow[] = [
  // ── Mobilya: tomruk → tahta/kaplama → panel → mobilya ──
  ["board", "Tahta", "adet", "hizar", 1, 8, 30, "tomruk:2", 1, "plank", "#c8925a"],
  ["ahsap-kaplama", "Ahşap kaplama", "levha", "hizar", 1, 10, 25, "tomruk:1", 1, "plank", "#d9a86c"],
  ["ahsap-palet", "Ahşap palet", "adet", "hizar", 1, 2, 35, "board:6", 4, "pallet", "#a57d50"],
  ["mdf", "MDF levha", "levha", "panel-presi", 1, 4, 45, "board:3,tutkal:4", 2, "plate", "#c9a77a"],
  ["kontrplak", "Kontrplak", "levha", "panel-presi", 1, 3, 40, "ahsap-kaplama:10,tutkal:3", 2, "plate", "#d2a36c"],
  ["ahsap-panel", "Ahşap panel", "levha", "panel-presi", 2, 4, 50, "board:4,tutkal:2,vernik:1", 2, "plate", "#b98250"],
  ["lamine-parke", "Lamine parke", "m²", "panel-presi", 2, 10, 60, "ahsap-panel:2,vernik:2", 1, "plate", "#a87346"],
  ["calisma-masasi", "Çalışma masası", "adet", "ahsap-cnc", 1, 3, 60, "mdf:2,kit:1", 8, "table", "#c8925a"],
  ["kitaplik", "Kitaplık", "adet", "ahsap-cnc", 1, 2, 55, "mdf:2,kit:1", 8, "shelf", "#d2a36c"],
  ["komodin", "Komodin", "adet", "ahsap-cnc", 1, 3, 45, "ahsap-panel:1,kit:1", 4, "crate", "#9b6b43"],
  ["ic-kapi", "İç kapı", "adet", "ahsap-cnc", 2, 2, 70, "ahsap-panel:2,kit:1,vernik:1", 6, "plate", "#8d5d36"],
  ["mutfak-dolabi", "Mutfak dolabı modülü", "adet", "ahsap-cnc", 2, 2, 90, "kontrplak:2,kit:2,vernik:1", 10, "shelf", "#e9e2d2"],
  ["gardirop", "Gardırop", "adet", "ahsap-cnc", 3, 1, 110, "mdf:4,kit:3,ahsap-kaplama:6", 20, "shelf", "#7a5232"],
  ["tekli-koltuk", "Tekli koltuk", "adet", "doseme", 1, 2, 80, "board:3,sunger:2,dosemelik-kumas:2,kit:1", 10, "chair", "#5a7d9a"],
  ["yatak", "Yatak", "adet", "doseme", 2, 1, 120, "yay-seti:2,sunger:4,dosemelik-kumas:3", 20, "block", "#e9e2d2"],
  ["kanepe", "Üçlü kanepe", "adet", "doseme", 2, 1, 150, "board:6,sunger:6,dosemelik-kumas:4,kit:2", 30, "table", "#6b4f7a"],
  ["ofis-koltugu", "Ofis koltuğu", "adet", "doseme", 3, 2, 120, "plastik-govde:1,sunger:2,dosemelik-kumas:1,tekerlek:5,metal-boru:1", 10, "chair", "#26292b"],

  // ── Tekstil: pamuk → iplik → kumaş → hazır giyim ──
  ["pamuk-ipligi", "Pamuk ipliği", "bobin", "iplik", 1, 4, 35, "pamuk:5", 1, "cones", "#f2eee6"],
  ["polyester-iplik", "Polyester iplik", "bobin", "iplik", 2, 4, 40, "granul:3", 1, "cones", "#9ec5e8"],
  ["ham-bez", "Ham bez", "m", "dokuma", 1, 10, 50, "pamuk-ipligi:4", 1, "roll", "#e9e2d2"],
  ["havlu", "Havlu", "adet", "dokuma", 1, 8, 40, "pamuk-ipligi:3", 1, "roll", "#ffffff"],
  ["denim", "Denim kumaş", "m", "dokuma", 2, 8, 70, "pamuk-ipligi:5,tekstil-boyasi:2", 1, "roll", "#2e4a7a"],
  ["dosemelik-kumas", "Döşemelik kumaş", "m", "dokuma", 2, 6, 60, "pamuk-ipligi:3,polyester-iplik:3", 1, "roll", "#7a5a8a"],
  ["akustik-kece", "Akustik keçe", "levha", "dokuma", 2, 6, 45, "polyester-iplik:4", 2, "plate", "#4b5457"],
  ["kemer-seridi", "Emniyet kemeri şeridi", "m", "dokuma", 3, 10, 60, "polyester-iplik:6", 1, "roll", "#26292b"],
  ["boyali-kumas", "Boyalı kumaş", "m", "boyahane", 1, 10, 40, "ham-bez:10,tekstil-boyasi:2", 1, "roll", "#c0392b"],
  ["tisort", "Tişört", "adet", "konfeksiyon", 1, 8, 45, "boyali-kumas:4", 1, "crate", "#e3b02f"],
  ["nevresim", "Nevresim takımı", "takım", "konfeksiyon", 1, 4, 50, "boyali-kumas:6", 2, "crate", "#9ec5e8"],
  ["perde", "Perde", "adet", "konfeksiyon", 1, 4, 40, "kumas-topu:1,tekstil-boyasi:1", 1, "roll", "#d9d2c0"],
  ["gomlek", "Gömlek", "adet", "konfeksiyon", 2, 6, 70, "boyali-kumas:6,dugme:8", 1, "crate", "#f4f4ef"],
  ["kot-pantolon", "Kot pantolon", "adet", "konfeksiyon", 2, 6, 80, "denim:8,fermuar:6", 1, "crate", "#2e4a7a"],
  ["is-tulumu", "İş tulumu", "adet", "konfeksiyon", 2, 4, 75, "boyali-kumas:8,fermuar:4", 2, "crate", "#d9822b"],
  ["canta", "Çanta", "adet", "konfeksiyon", 2, 4, 50, "kumas-topu:1,fermuar:4", 2, "crate", "#5b3a29"],

  // ── Moda: yün ve örme → hazır giyim koleksiyonu (tekstil kumaşı ve plastik aksesuarla) ──
  ["yun-ipligi", "Yün ipliği", "bobin", "yun-hatti", 1, 4, 40, "yun:4", 1, "cones", "#efe6d2"],
  ["yun-kumas", "Yün kumaş", "m", "yun-hatti", 2, 6, 60, "yun-ipligi:4", 1, "roll", "#6d5a4a"],
  ["orme-kumas", "Örme kumaş", "m", "orme", 1, 8, 40, "pamuk-ipligi:4", 1, "roll", "#b8c4cc"],
  ["corap", "Çorap paketi", "paket", "orme", 1, 12, 35, "pamuk-ipligi:2,polyester-iplik:1", 1, "crate", "#e9e2d2"],
  ["kazak", "Yün kazak", "adet", "orme", 1, 4, 55, "yun-ipligi:3", 1, "crate", "#a0522d"],
  ["bere-atki", "Bere ve atkı takımı", "takım", "orme", 2, 6, 45, "yun-ipligi:2", 1, "crate", "#c0392b"],
  ["sweatshirt", "Sweatshirt", "adet", "moda-atolyesi", 1, 6, 55, "orme-kumas:5", 1, "crate", "#7d8a94"],
  ["elbise", "Elbise", "adet", "moda-atolyesi", 2, 5, 65, "boyali-kumas:5,fermuar:1", 1, "crate", "#c2185b"],
  ["esofman", "Eşofman takımı", "takım", "moda-atolyesi", 2, 4, 70, "orme-kumas:6,fermuar:2", 2, "crate", "#23395f"],
  ["spor-ayakkabi", "Spor ayakkabı", "çift", "moda-atolyesi", 2, 4, 75, "orme-kumas:2,kaucuk:2,ambalaj:1", 2, "crate", "#ecece6"],
  ["mont", "Mont", "adet", "moda-atolyesi", 2, 3, 90, "denim:2,polyester-iplik:4,fermuar:4", 2, "crate", "#2e4a7a"],
  ["palto", "Yün palto", "adet", "moda-atolyesi", 3, 2, 110, "yun-kumas:6,dugme:6", 2, "crate", "#5b4636"],
  ["takim-elbise", "Takım elbise", "takım", "moda-atolyesi", 3, 2, 120, "yun-kumas:6,boyali-kumas:2,dugme:6", 2, "crate", "#26292b"],

  // ── Plastik: granül → plastik parçalar → endüstriyel bileşenler ──
  ["pe-film", "PE film rulosu", "rulo", "ekstruder", 1, 4, 35, "granul:6", 2, "roll", "#dfe9ef"],
  ["pvc-boru", "PVC boru", "adet", "ekstruder", 1, 6, 40, "granul:5", 2, "roller", "#e8eaea"],
  ["sunger", "Poliüretan sünger", "blok", "ekstruder", 1, 4, 40, "granul:4", 3, "block", "#f3e7a0"],
  ["pvc-profil", "PVC pencere profili", "boy", "ekstruder", 2, 6, 55, "granul:6,pigment:1", 2, "roller", "#f4f4ef"],
  ["kablo-kilifi", "Kablo kılıfı", "m", "ekstruder", 2, 10, 40, "granul:4", 1, "coil", "#26292b"],
  ["dugme", "Düğme", "adet", "enjeksiyon", 1, 20, 30, "granul:1,pigment:1", 1, "tub", "#e3b02f"],
  ["tekerlek", "Plastik tekerlek", "adet", "enjeksiyon", 1, 10, 35, "granul:2", 1, "drum", "#26292b"],
  ["plastik-govde", "Plastik gövde", "adet", "enjeksiyon", 2, 6, 50, "granul:4,pigment:1", 1, "housing", "#2c6fb0"],
  ["bahce-sandalyesi", "Bahçe sandalyesi", "adet", "enjeksiyon", 2, 4, 45, "granul:5,pigment:1", 4, "chair", "#f4f4ef"],
  ["tampon", "Araç tamponu", "adet", "enjeksiyon", 3, 2, 100, "granul:12,pigment:2", 8, "tub", "#1d4f80"],
  ["konsol-paneli", "Araç iç paneli", "adet", "enjeksiyon", 3, 2, 90, "granul:8,pigment:2,akustik-kece:1", 6, "plate", "#3f4447"],
  ["pet-sise", "PET şişe", "adet", "sisirme", 1, 20, 30, "granul:2", 1, "drum", "#cfe8f5"],
  ["bidon", "Plastik bidon", "adet", "sisirme", 1, 6, 40, "granul:4", 2, "drum", "#2c6fb0"],
  ["su-deposu", "Su deposu", "adet", "sisirme", 2, 1, 80, "granul:15,pigment:1", 20, "drum", "#4b8fd1"],
  ["fermuar", "Fermuar", "adet", "plastik-montaj", 1, 12, 35, "granul:1,polyester-iplik:1", 1, "kitBox", "#26292b"],
  ["oyuncak-seti", "Oyuncak seti", "kutu", "plastik-montaj", 2, 4, 50, "plastik-govde:1,tekerlek:4,ambalaj:1", 2, "crate", "#e3b02f"],

  // ── Gıda: buğday → un → gıda ürünleri ──
  ["un", "Değirmen unu", "kg", "degirmen", 1, 4, 25, "bugday:5", 1, "sack", "#f3efe6"],
  ["kepekli-yem", "Kepekli yem", "kg", "degirmen", 1, 4, 30, "bugday:6", 1, "sack", "#b5a98c"],
  ["irmik", "İrmik", "kg", "degirmen", 1, 5, 30, "bugday:6", 1, "sack", "#f0d98c"],
  ["makarna", "Makarna", "paket", "degirmen", 2, 10, 45, "irmik:5,ambalaj:1", 1, "crate", "#f0d98c"],
  ["ekmek", "Ekmek", "adet", "firin", 1, 10, 30, "un:4", 1, "block", "#c9a764"],
  ["yufka", "Yufka", "paket", "firin", 1, 12, 35, "un-cuvali:1", 1, "plate", "#f3efe6"],
  ["biskuvi", "Bisküvi", "paket", "firin", 1, 12, 40, "un:3,seker:2,ambalaj:1", 1, "crate", "#d9a86c"],
  ["paket-kek", "Paket kek", "paket", "firin", 2, 10, 50, "un:3,seker:2,cig-sut:2,ambalaj:1", 1, "crate", "#f2a541"],
  ["cikolata", "Çikolata", "paket", "firin", 3, 10, 70, "kakao:2,seker:4,cig-sut:3,ambalaj:2", 1, "crate", "#5b3a29"],
  ["yogurt", "Yoğurt", "kova", "sut-isleme", 1, 6, 40, "cig-sut:5,ambalaj:1", 1, "tub", "#f4f4ef"],
  ["beyaz-peynir", "Beyaz peynir", "teneke", "sut-isleme", 1, 3, 60, "cig-sut:10", 1, "block", "#fafaf0"],
  ["tereyagi", "Tereyağı", "paket", "sut-isleme", 2, 3, 60, "cig-sut:12,ambalaj:1", 1, "block", "#f3e7a0"],
  ["meyve-suyu", "Meyve suyu", "koli", "gida-paket", 1, 6, 40, "meyve:6,seker:1,pet-sise:6", 2, "crate", "#d9822b"],
  ["recel", "Reçel", "kavanoz", "gida-paket", 1, 4, 45, "meyve:5,seker:3,cam-kavanoz:4", 1, "drum", "#a8323e"],
  ["konserve", "Sebze konservesi", "koli", "gida-paket", 2, 4, 50, "meyve:4,teneke-kutu:4", 2, "crate", "#5d7a46"],
  ["hazir-yemek", "Hazır yemek paketi", "koli", "gida-paket", 3, 4, 70, "makarna:2,beyaz-peynir:1,ambalaj:2", 2, "crate", "#c0392b"],

  // ── Metal: çelik → metal parçalar → otomotiv bileşenleri ──
  ["celik-profil", "Çelik profil", "boy", "hadde", 1, 4, 45, "celik-sac:12", 3, "billets", "#7f878a"],
  ["metal-boru", "Metal boru", "boy", "hadde", 1, 4, 40, "celik-sac:8", 3, "roller", "#9aa3a6"],
  ["celik-tel", "Çelik tel", "kangal", "hadde", 1, 10, 30, "celik-sac:5", 1, "coil", "#6d7579"],
  ["insaat-demiri", "İnşaat demiri", "boy", "hadde", 1, 6, 40, "alasim-kutuk:4", 2, "billets", "#5a6266"],
  ["aluminyum-profil", "Alüminyum profil", "boy", "hadde", 2, 4, 45, "aluminyum:6", 2, "billets", "#d6dadc"],
  ["civata", "Cıvata seti", "set", "torna", 1, 10, 30, "celik-tel:4", 1, "kitBox", "#5a6266"],
  ["disli", "Dişli çark", "adet", "torna", 2, 6, 50, "alasim-kutuk:3", 1, "coil", "#a7aeb1"],
  ["kit", "Bağlantı seti", "set", "metal-pres", 1, 8, 30, "civata:2,celik-sac:1", 1, "kitBox", "#a98658"],
  ["teneke-kutu", "Teneke kutu", "adet", "metal-pres", 1, 12, 30, "celik-sac:2", 1, "drum", "#c8cdd0"],
  ["yay-seti", "Yay seti", "set", "metal-pres", 1, 6, 35, "celik-tel:6", 1, "coil", "#7f878a"],
  ["kaporta-saci", "Kaporta sacı", "levha", "metal-pres", 2, 4, 50, "celik-sac:10", 3, "plate", "#a7aeb1"],
  ["tencere-seti", "Paslanmaz tencere seti", "takım", "metal-pres", 2, 3, 55, "celik-sac:6,ambalaj:1", 2, "drum", "#dfe3e6"],
  ["metal-raf", "Metal raf sistemi", "adet", "kaynak", 1, 2, 55, "celik-profil:2,civata:1", 8, "shelf", "#5a6266"],
  ["celik-kapi", "Çelik kapı", "adet", "kaynak", 2, 1, 80, "kaporta-saci:2,celik-profil:1,baglanti-plakasi:2", 8, "plate", "#3f4447"],
  ["panel-radyator", "Panel radyatör", "adet", "kaynak", 2, 2, 70, "kaporta-saci:2,metal-boru:1", 6, "plate", "#f4f4ef"],

  // ── İnşaat malzemeleri: çimento, kil, cam ──
  ["hazir-harc", "Hazır harç", "torba", "harc", 1, 6, 30, "cimento:10,kum:20", 2, "sack", "#a8a8a3"],
  ["yalitim-levhasi", "Yalıtım levhası", "levha", "harc", 2, 4, 45, "granul:4,cimento:2", 3, "plate", "#f3e7a0"],
  ["cephe-boyasi", "Dış cephe boyası", "bidon", "harc", 2, 2, 50, "cimento:2,pigment:3,bidon:1", 2, "drum", "#f4f4ef"],
  ["briket", "Briket", "adet", "blok-presi", 1, 12, 35, "cimento:4,kum:10", 2, "block", "#9c998f"],
  ["parke-tasi", "Kilitli parke taşı", "m²", "blok-presi", 1, 15, 35, "cimento:3,kum:8", 2, "block", "#8b877d"],
  ["bahce-duvari", "Bahçe duvarı seti", "set", "blok-presi", 2, 1, 50, "yapi-blogu:6,hazir-harc:2", 12, "block", "#b2afa6"],
  ["prekast-panel", "Prekast beton panel", "adet", "blok-presi", 2, 1, 80, "cimento:10,kum:15,insaat-demiri:2", 20, "plate", "#b2afa6"],
  ["tugla", "Tuğla", "adet", "seramik", 1, 15, 35, "kil:5", 1, "block", "#a0522d"],
  ["kiremit", "Kiremit", "adet", "seramik", 1, 12, 40, "kil:6", 1, "plate", "#b5502d"],
  ["seramik-karo", "Seramik karo", "m²", "seramik", 2, 6, 50, "kil:6,pigment:1", 1, "plate", "#e9e2d2"],
  ["lavabo", "Seramik lavabo", "adet", "seramik", 3, 2, 90, "kil:12,pigment:1", 4, "tub", "#fafafa"],
  ["cam-kavanoz", "Cam kavanoz", "adet", "cam", 1, 12, 35, "kum:4,soda:1", 1, "drum", "#cfe8f5"],
  ["duz-cam", "Düz cam levha", "levha", "cam", 1, 4, 50, "kum:20,soda:5", 2, "plate", "#cfe8f5"],
  ["temperli-cam", "Temperli cam", "levha", "cam", 2, 2, 45, "duz-cam:2", 2, "plate", "#9ec5e8"],
  ["pvc-pencere", "PVC pencere", "adet", "cam", 2, 1, 70, "pvc-profil:3,duz-cam:1,civata:1", 6, "plate", "#f4f4ef"],
  ["oto-cami", "Araç camı", "adet", "cam", 3, 1, 70, "temperli-cam:2,pe-film:1", 3, "plate", "#7fb3d5"],

  // ── Elektronik: bileşen → devre kartı → kontrol ünitesi ──
  ["bos-pcb", "Boş baskı devre kartı", "adet", "pcb", 1, 6, 40, "bakir:1,granul:1", 1, "board", "#2a7f55"],
  ["devre-karti", "Dizgili devre kartı", "adet", "smt", 1, 4, 50, "bos-pcb:1,pasif-bilesen:2,silikon-yonga:1", 1, "board", "#1f6b45"],
  ["led-modul", "LED modül", "adet", "smt", 1, 6, 45, "bos-pcb:1,silikon-yonga:2,pasif-bilesen:1", 1, "board", "#e3b02f"],
  ["sensor", "Sıcaklık sensörü", "adet", "smt", 2, 6, 55, "bos-pcb:1,silikon-yonga:2,pasif-bilesen:2", 1, "board", "#3e6f9a"],
  ["bakir-kablo", "Bakır kablo", "makara", "kablo", 1, 6, 35, "bakir:3,kablo-kilifi:3", 2, "coil", "#b87333"],
  ["konnektor", "Konnektör", "adet", "kablo", 1, 20, 30, "bakir:1,granul:1", 1, "kitBox", "#26292b"],
  ["kablo-demeti", "Kablo demeti", "adet", "kablo", 2, 3, 55, "bakir-kablo:4,konnektor:6", 2, "coil", "#d9822b"],
  ["led-lamba", "LED lamba", "adet", "elektronik-montaj", 1, 6, 45, "led-modul:1,plastik-govde:1,ambalaj:1", 1, "housing", "#f3e7a0"],
  ["sarj-cihazi", "Şarj cihazı", "adet", "elektronik-montaj", 1, 4, 45, "devre-karti:1,plastik-govde:1,bakir-kablo:1", 1, "housing", "#f4f4ef"],
  ["guc-kaynagi", "Güç kaynağı", "adet", "elektronik-montaj", 1, 3, 60, "bos-pcb:1,pasif-bilesen:3,plastik-govde:1,bakir-kablo:1", 1, "housing", "#3f4447"],
  ["kumanda", "Uzaktan kumanda", "adet", "elektronik-montaj", 2, 2, 50, "kontrol-karti:1,plastik-govde:1,dugme:2", 1, "housing", "#26292b"],
  ["kontrol-unitesi", "Kontrol ünitesi", "adet", "elektronik-montaj", 2, 2, 70, "devre-karti:2,plastik-govde:1,bakir-kablo:1", 1, "housing", "#2f6aa3"],
  ["termostat", "Akıllı termostat", "adet", "elektronik-montaj", 2, 3, 60, "sensor:1,devre-karti:1,plastik-govde:1", 1, "housing", "#dfe3e6"],
  ["elektrik-motoru", "Elektrik motoru", "adet", "elektronik-montaj", 2, 3, 65, "bakir:3,celik-sac:2,disli:1", 2, "housing", "#5c7d96"],
  ["guvenlik-kamerasi", "Güvenlik kamerası", "adet", "elektronik-montaj", 3, 2, 90, "sensor:2,devre-karti:2,plastik-govde:1,led-modul:1", 1, "housing", "#f4f4ef"],

  // ── Otomotiv: metal + plastik + elektronik → gelişmiş parçalar ──
  ["jant", "Alüminyum jant", "adet", "dokum", 1, 2, 60, "aluminyum:8", 4, "coil", "#c8cdd0"],
  ["fren-diski", "Fren diski", "adet", "dokum", 1, 4, 50, "alasim-kutuk:5", 2, "coil", "#6d7579"],
  ["motor-blogu", "Motor bloğu", "adet", "dokum", 2, 1, 90, "aluminyum:20", 10, "housing", "#9aa3a6"],
  ["aks-mili", "Aks mili", "adet", "oto-cnc", 1, 2, 60, "alasim-kutuk:6,mil-yatagi:2", 3, "roller", "#7f878a"],
  ["piston", "Piston", "adet", "oto-cnc", 2, 4, 60, "aluminyum:3", 1, "drum", "#dfe3e6"],
  ["sanziman-disli", "Şanzıman dişli seti", "set", "oto-cnc", 2, 2, 80, "disli:4,alasim-kutuk:2", 2, "coil", "#a7aeb1"],
  ["fren-balatasi", "Fren balatası", "adet", "kaplama", 1, 8, 40, "celik-sac:1,kaucuk:1", 1, "block", "#3f4447"],
  ["oto-lastik", "Otomobil lastiği", "adet", "kaplama", 2, 2, 70, "kaucuk:8,celik-tel:2", 6, "coil", "#2b2b2b"],
  ["kapi-paneli", "Araç kapı paneli", "adet", "kaplama", 2, 1, 80, "kaporta-saci:2,konsol-paneli:1", 8, "plate", "#c0392b"],
  ["amortisor", "Amortisör", "adet", "oto-montaj", 1, 3, 55, "metal-boru:1,yay-seti:1,civata:1", 2, "roller", "#e3b02f"],
  ["egzoz", "Egzoz sistemi", "adet", "oto-montaj", 1, 2, 60, "metal-boru:3,kaporta-saci:1", 4, "roller", "#6d7579"],
  ["emniyet-kemeri", "Emniyet kemeri", "adet", "oto-montaj", 2, 4, 50, "kemer-seridi:3,celik-sac:1,plastik-govde:1", 1, "kitBox", "#26292b"],
  ["oto-koltuk", "Araç koltuğu", "adet", "oto-montaj", 2, 1, 90, "celik-profil:1,sunger:2,dosemelik-kumas:2", 8, "chair", "#3f4447"],
  ["far-grubu", "Far grubu", "adet", "oto-montaj", 2, 2, 70, "led-modul:2,plastik-govde:1,temperli-cam:1", 2, "housing", "#dfe3e6"],
  ["motor-kontrol", "Motor kontrol modülü", "adet", "oto-montaj", 3, 1, 100, "kontrol-unitesi:1,kablo-demeti:1,sensor:2", 1, "housing", "#1f6b45"],
  ["cam-mekanizmasi", "Elektrikli cam mekanizması", "adet", "oto-montaj", 3, 1, 110, "elektrik-motoru:1,oto-cami:1,kablo-demeti:1,celik-profil:1", 4, "housing", "#5c7d96"],
  ["komple-motor", "Komple motor", "adet", "oto-montaj", 3, 1, 160, "motor-blogu:1,piston:4,motor-kontrol:1,kablo-demeti:1", 30, "housing", "#3f4447"],
];

/**
 * Eski üretim yollarının ürünleri: kimlikleri kayıtta zaten vardır. Mobilya ürünleri atölye
 * hattında, sanayi ürünleri sektör fabrikasının kendi hattında üretilir; ağ tariflerinde girdi
 * olarak kullanılabilirler ve kendi ekranlarında satılırlar.
 */
export const LEGACY_PLANT_ITEMS: Record<string, { sector: Exclude<Branch, "furniture">; name: string; unit: string }> = {
  "kumas-topu": { sector: "textile", name: "Kumaş topu", unit: "top" },
  "kasa": { sector: "plastics", name: "Plastik kasa", unit: "adet" },
  "un-cuvali": { sector: "food", name: "Un çuvalı", unit: "çuval" },
  "baglanti-plakasi": { sector: "metal", name: "Bağlantı plakası", unit: "adet" },
  "yapi-blogu": { sector: "building", name: "Yapı bloğu", unit: "adet" },
  "kontrol-karti": { sector: "electronics", name: "Kontrol kartı", unit: "adet" },
  "mil-yatagi": { sector: "automotive", name: "Mil yatağı", unit: "adet" },
  "koleksiyon-kolisi": { sector: "fashion", name: "Koleksiyon kolisi", unit: "koli" },
};
