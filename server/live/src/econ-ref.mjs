// OTOMATİK ÜRETİLİR: node scripts/export-econ-ref.mjs (econ-ref.json ile aynı veri). Elle düzenlemeyin.
export default {
 "schema": 1,
 "branches": [
  "furniture",
  "textile",
  "plastics",
  "food",
  "fashion",
  "metal",
  "building",
  "electronics",
  "automotive"
 ],
 "earlyHourlyProfit": 14332800,
 "items": [
  {
   "id": "board",
   "branch": "furniture",
   "kind": "part",
   "store": "material",
   "price": 12000,
   "freight": 502,
   "cost": 11125,
   "costRaws": {
    "tomruk": 10000
   },
   "costOther": 1125,
   "timeMs": 30000,
   "out": 8,
   "tier": 1,
   "buyable": true,
   "sellable": true,
   "supplyBase": 15000
  },
  {
   "id": "kit",
   "branch": "metal",
   "kind": "part",
   "store": "material",
   "price": 8000,
   "freight": 389,
   "cost": 2839,
   "costRaws": {
    "celik-sac": 490
   },
   "costOther": 2349,
   "timeMs": 30000,
   "out": 8,
   "tier": 1,
   "buyable": true,
   "sellable": true,
   "supplyBase": 10000
  },
  {
   "id": "kumas-topu",
   "branch": "textile",
   "kind": "product",
   "store": "plant",
   "price": 76000,
   "freight": 1500,
   "cost": 45250,
   "costRaws": {},
   "costOther": 45250,
   "timeMs": 0,
   "out": 1,
   "tier": 0,
   "buyable": false,
   "sellable": false,
   "supplyBase": 0
  },
  {
   "id": "kasa",
   "branch": "plastics",
   "kind": "product",
   "store": "plant",
   "price": 43000,
   "freight": 1500,
   "cost": 28550,
   "costRaws": {},
   "costOther": 28550,
   "timeMs": 0,
   "out": 1,
   "tier": 0,
   "buyable": false,
   "sellable": false,
   "supplyBase": 0
  },
  {
   "id": "un-cuvali",
   "branch": "food",
   "kind": "product",
   "store": "plant",
   "price": 52000,
   "freight": 1500,
   "cost": 31458,
   "costRaws": {},
   "costOther": 31458,
   "timeMs": 0,
   "out": 1,
   "tier": 0,
   "buyable": false,
   "sellable": false,
   "supplyBase": 0
  },
  {
   "id": "baglanti-plakasi",
   "branch": "metal",
   "kind": "product",
   "store": "plant",
   "price": 58000,
   "freight": 1500,
   "cost": 33533,
   "costRaws": {},
   "costOther": 33533,
   "timeMs": 0,
   "out": 1,
   "tier": 0,
   "buyable": false,
   "sellable": false,
   "supplyBase": 0
  },
  {
   "id": "yapi-blogu",
   "branch": "building",
   "kind": "product",
   "store": "plant",
   "price": 61000,
   "freight": 1500,
   "cost": 32100,
   "costRaws": {},
   "costOther": 32100,
   "timeMs": 0,
   "out": 1,
   "tier": 0,
   "buyable": false,
   "sellable": false,
   "supplyBase": 0
  },
  {
   "id": "kontrol-karti",
   "branch": "electronics",
   "kind": "product",
   "store": "plant",
   "price": 245000,
   "freight": 1500,
   "cost": 153667,
   "costRaws": {},
   "costOther": 153667,
   "timeMs": 0,
   "out": 1,
   "tier": 0,
   "buyable": false,
   "sellable": false,
   "supplyBase": 0
  },
  {
   "id": "mil-yatagi",
   "branch": "automotive",
   "kind": "product",
   "store": "plant",
   "price": 235000,
   "freight": 1500,
   "cost": 150125,
   "costRaws": {},
   "costOther": 150125,
   "timeMs": 0,
   "out": 1,
   "tier": 0,
   "buyable": false,
   "sellable": false,
   "supplyBase": 0
  },
  {
   "id": "koleksiyon-kolisi",
   "branch": "fashion",
   "kind": "product",
   "store": "plant",
   "price": 110000,
   "freight": 1500,
   "cost": 71333,
   "costRaws": {},
   "costOther": 71333,
   "timeMs": 0,
   "out": 1,
   "tier": 0,
   "buyable": false,
   "sellable": false,
   "supplyBase": 0
  },
  {
   "id": "chair",
   "branch": "furniture",
   "kind": "product",
   "store": "goods",
   "price": 85000,
   "freight": 3000,
   "cost": 45000,
   "costRaws": {},
   "costOther": 45000,
   "timeMs": 0,
   "out": 1,
   "tier": 0,
   "buyable": false,
   "sellable": false,
   "supplyBase": 0
  },
  {
   "id": "table",
   "branch": "furniture",
   "kind": "product",
   "store": "goods",
   "price": 260000,
   "freight": 9000,
   "cost": 128000,
   "costRaws": {},
   "costOther": 128000,
   "timeMs": 0,
   "out": 1,
   "tier": 0,
   "buyable": false,
   "sellable": false,
   "supplyBase": 0
  },
  {
   "id": "shelf",
   "branch": "furniture",
   "kind": "product",
   "store": "goods",
   "price": 135000,
   "freight": 4000,
   "cost": 73750,
   "costRaws": {},
   "costOther": 73750,
   "timeMs": 0,
   "out": 1,
   "tier": 0,
   "buyable": false,
   "sellable": false,
   "supplyBase": 0
  },
  {
   "id": "ahsap-kaplama",
   "branch": "furniture",
   "kind": "part",
   "store": "net",
   "price": 13030,
   "freight": 261,
   "cost": 4750,
   "costRaws": {
    "tomruk": 4000
   },
   "costOther": 750,
   "timeMs": 25000,
   "out": 10,
   "tier": 1,
   "buyable": true,
   "sellable": true,
   "supplyBase": 13682
  },
  {
   "id": "ahsap-palet",
   "branch": "furniture",
   "kind": "product",
   "store": "net",
   "price": 100400,
   "freight": 2008,
   "cost": 38625,
   "costRaws": {
    "tomruk": 30000
   },
   "costOther": 8625,
   "timeMs": 35000,
   "out": 2,
   "tier": 1,
   "buyable": true,
   "sellable": true,
   "supplyBase": 105420
  },
  {
   "id": "mdf",
   "branch": "furniture",
   "kind": "part",
   "store": "net",
   "price": 54230,
   "freight": 1085,
   "cost": 14944,
   "costRaws": {
    "tomruk": 7500,
    "tutkal": 3000
   },
   "costOther": 4443.75,
   "timeMs": 45000,
   "out": 4,
   "tier": 1,
   "buyable": true,
   "sellable": true,
   "supplyBase": 56942
  },
  {
   "id": "kontrplak",
   "branch": "furniture",
   "kind": "part",
   "store": "net",
   "price": 64150,
   "freight": 1283,
   "cost": 23100,
   "costRaws": {
    "tomruk": 13333.33,
    "tutkal": 3000
   },
   "costOther": 6766.67,
   "timeMs": 40000,
   "out": 3,
   "tier": 1,
   "buyable": true,
   "sellable": true,
   "supplyBase": 67358
  },
  {
   "id": "ahsap-panel",
   "branch": "furniture",
   "kind": "part",
   "store": "net",
   "price": 61920,
   "freight": 1238,
   "cost": 18125,
   "costRaws": {
    "tomruk": 10000,
    "tutkal": 1500,
    "vernik": 1500
   },
   "costOther": 5125,
   "timeMs": 50000,
   "out": 4,
   "tier": 2,
   "buyable": true,
   "sellable": true,
   "supplyBase": 65016
  },
  {
   "id": "lamine-parke",
   "branch": "furniture",
   "kind": "product",
   "store": "net",
   "price": 30660,
   "freight": 613,
   "cost": 6745,
   "costRaws": {
    "tomruk": 2000,
    "tutkal": 300,
    "vernik": 1500
   },
   "costOther": 2945,
   "timeMs": 60000,
   "out": 10,
   "tier": 2,
   "buyable": true,
   "sellable": true,
   "supplyBase": 32193
  },
  {
   "id": "calisma-masasi",
   "branch": "furniture",
   "kind": "product",
   "store": "net",
   "price": 88300,
   "freight": 1766,
   "cost": 20709,
   "costRaws": {
    "tomruk": 5000,
    "tutkal": 2000,
    "celik-sac": 163.33
   },
   "costOther": 13545.5,
   "timeMs": 60000,
   "out": 3,
   "tier": 1,
   "buyable": true,
   "sellable": true,
   "supplyBase": 92715
  },
  {
   "id": "kitaplik",
   "branch": "furniture",
   "kind": "product",
   "store": "net",
   "price": 113950,
   "freight": 2279,
   "cost": 29838,
   "costRaws": {
    "tomruk": 7500,
    "tutkal": 3000,
    "celik-sac": 245
   },
   "costOther": 19093.25,
   "timeMs": 55000,
   "out": 2,
   "tier": 1,
   "buyable": true,
   "sellable": true,
   "supplyBase": 119648
  },
  {
   "id": "komodin",
   "branch": "furniture",
   "kind": "product",
   "store": "net",
   "price": 57820,
   "freight": 1156,
   "cost": 14338,
   "costRaws": {
    "tomruk": 3333.33,
    "tutkal": 500,
    "vernik": 500,
    "celik-sac": 163.33
   },
   "costOther": 9841.33,
   "timeMs": 45000,
   "out": 3,
   "tier": 1,
   "buyable": true,
   "sellable": true,
   "supplyBase": 60711
  },
  {
   "id": "ic-kapi",
   "branch": "furniture",
   "kind": "product",
   "store": "net",
   "price": 180870,
   "freight": 3617,
   "cost": 39695,
   "costRaws": {
    "tomruk": 10000,
    "tutkal": 1500,
    "vernik": 4500,
    "celik-sac": 245
   },
   "costOther": 23449.5,
   "timeMs": 70000,
   "out": 2,
   "tier": 2,
   "buyable": true,
   "sellable": true,
   "supplyBase": 189914
  },
  {
   "id": "mutfak-dolabi",
   "branch": "furniture",
   "kind": "product",
   "store": "net",
   "price": 214850,
   "freight": 4297,
   "cost": 50989,
   "costRaws": {
    "tomruk": 13333.33,
    "tutkal": 3000,
    "celik-sac": 490,
    "vernik": 3000
   },
   "costOther": 31165.67,
   "timeMs": 90000,
   "out": 2,
   "tier": 2,
   "buyable": true,
   "sellable": true,
   "supplyBase": 225593
  },
  {
   "id": "gardirop",
   "branch": "furniture",
   "kind": "product",
   "store": "net",
   "price": 637710,
   "freight": 12754,
   "cost": 150692,
   "costRaws": {
    "tomruk": 54000,
    "tutkal": 12000,
    "celik-sac": 1470
   },
   "costOther": 83222,
   "timeMs": 110000,
   "out": 1,
   "tier": 3,
   "buyable": true,
   "sellable": true,
   "supplyBase": 669596
  },
  {
   "id": "tekli-koltuk",
   "branch": "furniture",
   "kind": "product",
   "store": "net",
   "price": 167010,
   "freight": 3340,
   "cost": 52663,
   "costRaws": {
    "tomruk": 15000,
    "granul": 5500,
    "pamuk": 1562.5,
    "celik-sac": 245
   },
   "costOther": 30355.75,
   "timeMs": 80000,
   "out": 2,
   "tier": 1,
   "buyable": true,
   "sellable": true,
   "supplyBase": 175361
  },
  {
   "id": "yatak",
   "branch": "furniture",
   "kind": "product",
   "store": "net",
   "price": 556110,
   "freight": 11122,
   "cost": 124365,
   "costRaws": {
    "celik-sac": 2800,
    "granul": 20500,
    "pamuk": 4687.5
   },
   "costOther": 96377.92,
   "timeMs": 120000,
   "out": 1,
   "tier": 2,
   "buyable": true,
   "sellable": true,
   "supplyBase": 583916
  },
  {
   "id": "kanepe",
   "branch": "furniture",
   "kind": "product",
   "store": "net",
   "price": 787530,
   "freight": 15751,
   "cost": 222653,
   "costRaws": {
    "tomruk": 60000,
    "granul": 30000,
    "pamuk": 6250,
    "celik-sac": 980
   },
   "costOther": 125423,
   "timeMs": 150000,
   "out": 1,
   "tier": 2,
   "buyable": true,
   "sellable": true,
   "supplyBase": 826907
  },
  {
   "id": "ofis-koltugu",
   "branch": "furniture",
   "kind": "product",
   "store": "net",
   "price": 368700,
   "freight": 7374,
   "cost": 54224,
   "costRaws": {
    "granul": 8083.33,
    "pigment": 750,
    "pamuk": 781.25,
    "celik-sac": 2800
   },
   "costOther": 41809.38,
   "timeMs": 120000,
   "out": 2,
   "tier": 3,
   "buyable": true,
   "sellable": true,
   "supplyBase": 387135
  },
  {
   "id": "pamuk-ipligi",
   "branch": "textile",
   "kind": "part",
   "store": "net",
   "price": 39960,
   "freight": 799,
   "cost": 6013,
   "costRaws": {
    "pamuk": 3125
   },
   "costOther": 2887.5,
   "timeMs": 35000,
   "out": 4,
   "tier": 1,
   "buyable": true,
   "sellable": true,
   "supplyBase": 41958
  },
  {
   "id": "polyester-iplik",
   "branch": "textile",
   "kind": "part",
   "store": "net",
   "price": 45510,
   "freight": 910,
   "cost": 6300,
   "costRaws": {
    "granul": 3000
   },
   "costOther": 3300,
   "timeMs": 40000,
   "out": 4,
   "tier": 2,
   "buyable": true,
   "sellable": true,
   "supplyBase": 47786
  },
  {
   "id": "ham-bez",
   "branch": "textile",
   "kind": "part",
   "store": "net",
   "price": 21970,
   "freight": 439,
   "cost": 4155,
   "costRaws": {
    "pamuk": 1250
   },
   "costOther": 2905,
   "timeMs": 50000,
   "out": 10,
   "tier": 1,
   "buyable": true,
   "sellable": true,
   "supplyBase": 23069
  },
  {
   "id": "havlu",
   "branch": "textile",
   "kind": "product",
   "store": "net",
   "price": 23220,
   "freight": 464,
   "cost": 4005,
   "costRaws": {
    "pamuk": 1171.88
   },
   "costOther": 2832.81,
   "timeMs": 40000,
   "out": 8,
   "tier": 1,
   "buyable": true,
   "sellable": true,
   "supplyBase": 24381
  },
  {
   "id": "denim",
   "branch": "textile",
   "kind": "part",
   "store": "net",
   "price": 46300,
   "freight": 926,
   "cost": 8570,
   "costRaws": {
    "pamuk": 1953.13,
    "tekstil-boyasi": 1750
   },
   "costOther": 4867.19,
   "timeMs": 70000,
   "out": 8,
   "tier": 2,
   "buyable": true,
   "sellable": true,
   "supplyBase": 48615
  },
  {
   "id": "dosemelik-kumas",
   "branch": "textile",
   "kind": "part",
   "store": "net",
   "price": 55980,
   "freight": 1120,
   "cost": 9656,
   "costRaws": {
    "pamuk": 1562.5,
    "granul": 1500
   },
   "costOther": 6593.75,
   "timeMs": 60000,
   "out": 6,
   "tier": 2,
   "buyable": true,
   "sellable": true,
   "supplyBase": 58779
  },
  {
   "id": "akustik-kece",
   "branch": "textile",
   "kind": "part",
   "store": "net",
   "price": 40990,
   "freight": 820,
   "cost": 6825,
   "costRaws": {
    "granul": 2000
   },
   "costOther": 4825,
   "timeMs": 45000,
   "out": 6,
   "tier": 2,
   "buyable": true,
   "sellable": true,
   "supplyBase": 43040
  },
  {
   "id": "kemer-seridi",
   "branch": "textile",
   "kind": "part",
   "store": "net",
   "price": 36770,
   "freight": 735,
   "cost": 5880,
   "costRaws": {
    "granul": 1800
   },
   "costOther": 4080,
   "timeMs": 60000,
   "out": 10,
   "tier": 3,
   "buyable": true,
   "sellable": true,
   "supplyBase": 38609
  },
  {
   "id": "boyali-kumas",
   "branch": "textile",
   "kind": "part",
   "store": "net",
   "price": 21160,
   "freight": 423,
   "cost": 7075,
   "costRaws": {
    "pamuk": 1250,
    "tekstil-boyasi": 1400
   },
   "costOther": 4425,
   "timeMs": 40000,
   "out": 10,
   "tier": 1,
   "buyable": true,
   "sellable": true,
   "supplyBase": 22218
  },
  {
   "id": "tisort",
   "branch": "textile",
   "kind": "product",
   "store": "net",
   "price": 24060,
   "freight": 481,
   "cost": 6744,
   "costRaws": {
    "pamuk": 625,
    "tekstil-boyasi": 700
   },
   "costOther": 5418.75,
   "timeMs": 45000,
   "out": 8,
   "tier": 1,
   "buyable": true,
   "sellable": true,
   "supplyBase": 25263
  },
  {
   "id": "nevresim",
   "branch": "textile",
   "kind": "product",
   "store": "net",
   "price": 62160,
   "freight": 1243,
   "cost": 17738,
   "costRaws": {
    "pamuk": 1875,
    "tekstil-boyasi": 2100
   },
   "costOther": 13762.5,
   "timeMs": 50000,
   "out": 4,
   "tier": 1,
   "buyable": true,
   "sellable": true,
   "supplyBase": 65268
  },
  {
   "id": "perde",
   "branch": "textile",
   "kind": "product",
   "store": "net",
   "price": 58540,
   "freight": 1171,
   "cost": 18763,
   "costRaws": {
    "tekstil-boyasi": 1750
   },
   "costOther": 17012.5,
   "timeMs": 40000,
   "out": 4,
   "tier": 1,
   "buyable": true,
   "sellable": true,
   "supplyBase": 61467
  },
  {
   "id": "gomlek",
   "branch": "textile",
   "kind": "product",
   "store": "net",
   "price": 60780,
   "freight": 1216,
   "cost": 15492,
   "costRaws": {
    "pamuk": 1250,
    "tekstil-boyasi": 1400,
    "granul": 266.67,
    "pigment": 600
   },
   "costOther": 11975,
   "timeMs": 70000,
   "out": 6,
   "tier": 2,
   "buyable": true,
   "sellable": true,
   "supplyBase": 63819
  },
  {
   "id": "kot-pantolon",
   "branch": "textile",
   "kind": "product",
   "store": "net",
   "price": 82420,
   "freight": 1648,
   "cost": 21169,
   "costRaws": {
    "pamuk": 2604.17,
    "tekstil-boyasi": 2333.33,
    "granul": 583.33
   },
   "costOther": 15647.92,
   "timeMs": 80000,
   "out": 6,
   "tier": 2,
   "buyable": true,
   "sellable": true,
   "supplyBase": 86541
  },
  {
   "id": "is-tulumu",
   "branch": "textile",
   "kind": "product",
   "store": "net",
   "price": 109880,
   "freight": 2198,
   "cost": 26979,
   "costRaws": {
    "pamuk": 2500,
    "tekstil-boyasi": 2800,
    "granul": 583.33
   },
   "costOther": 21095.83,
   "timeMs": 75000,
   "out": 4,
   "tier": 2,
   "buyable": true,
   "sellable": true,
   "supplyBase": 115374
  },
  {
   "id": "canta",
   "branch": "textile",
   "kind": "product",
   "store": "net",
   "price": 74980,
   "freight": 1500,
   "cost": 20579,
   "costRaws": {
    "granul": 583.33
   },
   "costOther": 19995.83,
   "timeMs": 50000,
   "out": 4,
   "tier": 2,
   "buyable": true,
   "sellable": true,
   "supplyBase": 78729
  },
  {
   "id": "yun-ipligi",
   "branch": "fashion",
   "kind": "part",
   "store": "net",
   "price": 51190,
   "freight": 1024,
   "cost": 9200,
   "costRaws": {
    "yun": 5500
   },
   "costOther": 3700,
   "timeMs": 40000,
   "out": 4,
   "tier": 1,
   "buyable": true,
   "sellable": true,
   "supplyBase": 53750
  },
  {
   "id": "yun-kumas",
   "branch": "fashion",
   "kind": "part",
   "store": "net",
   "price": 65380,
   "freight": 1308,
   "cost": 9833,
   "costRaws": {
    "yun": 3666.67
   },
   "costOther": 6166.67,
   "timeMs": 60000,
   "out": 6,
   "tier": 2,
   "buyable": true,
   "sellable": true,
   "supplyBase": 68649
  },
  {
   "id": "orme-kumas",
   "branch": "fashion",
   "kind": "part",
   "store": "net",
   "price": 27080,
   "freight": 542,
   "cost": 4756,
   "costRaws": {
    "pamuk": 1562.5
   },
   "costOther": 3193.75,
   "timeMs": 40000,
   "out": 8,
   "tier": 1,
   "buyable": true,
   "sellable": true,
   "supplyBase": 28434
  },
  {
   "id": "corap",
   "branch": "fashion",
   "kind": "product",
   "store": "net",
   "price": 15130,
   "freight": 303,
   "cost": 2548,
   "costRaws": {
    "pamuk": 520.83,
    "granul": 250
   },
   "costOther": 1777.08,
   "timeMs": 35000,
   "out": 12,
   "tier": 1,
   "buyable": true,
   "sellable": true,
   "supplyBase": 15887
  },
  {
   "id": "kazak",
   "branch": "fashion",
   "kind": "product",
   "store": "net",
   "price": 60390,
   "freight": 1208,
   "cost": 11713,
   "costRaws": {
    "yun": 4125
   },
   "costOther": 7587.5,
   "timeMs": 55000,
   "out": 4,
   "tier": 1,
   "buyable": true,
   "sellable": true,
   "supplyBase": 63410
  },
  {
   "id": "bere-atki",
   "branch": "fashion",
   "kind": "product",
   "store": "net",
   "price": 45470,
   "freight": 909,
   "cost": 5692,
   "costRaws": {
    "yun": 1833.33
   },
   "costOther": 3858.33,
   "timeMs": 45000,
   "out": 6,
   "tier": 2,
   "buyable": true,
   "sellable": true,
   "supplyBase": 47744
  },
  {
   "id": "sweatshirt",
   "branch": "fashion",
   "kind": "product",
   "store": "net",
   "price": 44270,
   "freight": 885,
   "cost": 9372,
   "costRaws": {
    "pamuk": 1302.08
   },
   "costOther": 8069.79,
   "timeMs": 55000,
   "out": 6,
   "tier": 1,
   "buyable": true,
   "sellable": true,
   "supplyBase": 46484
  },
  {
   "id": "elbise",
   "branch": "fashion",
   "kind": "product",
   "store": "net",
   "price": 86850,
   "freight": 1737,
   "cost": 15173,
   "costRaws": {
    "pamuk": 1250,
    "tekstil-boyasi": 1400,
    "granul": 116.67
   },
   "costOther": 12406.67,
   "timeMs": 65000,
   "out": 5,
   "tier": 2,
   "buyable": true,
   "sellable": true,
   "supplyBase": 91193
  },
  {
   "id": "esofman",
   "branch": "fashion",
   "kind": "product",
   "store": "net",
   "price": 108580,
   "freight": 2172,
   "cost": 18530,
   "costRaws": {
    "pamuk": 2343.75,
    "granul": 291.67
   },
   "costOther": 15894.79,
   "timeMs": 70000,
   "out": 4,
   "tier": 2,
   "buyable": true,
   "sellable": true,
   "supplyBase": 114009
  },
  {
   "id": "spor-ayakkabi",
   "branch": "fashion",
   "kind": "product",
   "store": "net",
   "price": 117710,
   "freight": 2354,
   "cost": 16091,
   "costRaws": {
    "pamuk": 781.25,
    "kaucuk": 2500,
    "ambalaj": 150
   },
   "costOther": 12659.38,
   "timeMs": 75000,
   "out": 4,
   "tier": 2,
   "buyable": true,
   "sellable": true,
   "supplyBase": 123596
  },
  {
   "id": "mont",
   "branch": "fashion",
   "kind": "product",
   "store": "net",
   "price": 181380,
   "freight": 3628,
   "cost": 34669,
   "costRaws": {
    "pamuk": 1302.08,
    "tekstil-boyasi": 1166.67,
    "granul": 4777.78
   },
   "costOther": 27422.57,
   "timeMs": 90000,
   "out": 3,
   "tier": 2,
   "buyable": true,
   "sellable": true,
   "supplyBase": 190449
  },
  {
   "id": "palto",
   "branch": "fashion",
   "kind": "product",
   "store": "net",
   "price": 385580,
   "freight": 7712,
   "cost": 65925,
   "costRaws": {
    "yun": 11000,
    "granul": 600,
    "pigment": 1350
   },
   "costOther": 52975,
   "timeMs": 110000,
   "out": 2,
   "tier": 3,
   "buyable": true,
   "sellable": true,
   "supplyBase": 404859
  },
  {
   "id": "takim-elbise",
   "branch": "fashion",
   "kind": "product",
   "store": "net",
   "price": 412800,
   "freight": 8256,
   "cost": 75950,
   "costRaws": {
    "yun": 11000,
    "pamuk": 1250,
    "tekstil-boyasi": 1400,
    "granul": 600,
    "pigment": 1350
   },
   "costOther": 60350,
   "timeMs": 120000,
   "out": 2,
   "tier": 3,
   "buyable": true,
   "sellable": true,
   "supplyBase": 433440
  },
  {
   "id": "pe-film",
   "branch": "plastics",
   "kind": "part",
   "store": "net",
   "price": 39530,
   "freight": 791,
   "cost": 9588,
   "costRaws": {
    "granul": 6000
   },
   "costOther": 3587.5,
   "timeMs": 35000,
   "out": 4,
   "tier": 1,
   "buyable": true,
   "sellable": true,
   "supplyBase": 41507
  },
  {
   "id": "pvc-boru",
   "branch": "plastics",
   "kind": "product",
   "store": "net",
   "price": 32570,
   "freight": 651,
   "cost": 6067,
   "costRaws": {
    "granul": 3333.33
   },
   "costOther": 2733.33,
   "timeMs": 40000,
   "out": 6,
   "tier": 1,
   "buyable": true,
   "sellable": true,
   "supplyBase": 34199
  },
  {
   "id": "sunger",
   "branch": "plastics",
   "kind": "part",
   "store": "net",
   "price": 47160,
   "freight": 943,
   "cost": 8100,
   "costRaws": {
    "granul": 4000
   },
   "costOther": 4100,
   "timeMs": 40000,
   "out": 4,
   "tier": 1,
   "buyable": true,
   "sellable": true,
   "supplyBase": 49518
  },
  {
   "id": "pvc-profil",
   "branch": "plastics",
   "kind": "part",
   "store": "net",
   "price": 48930,
   "freight": 979,
   "cost": 9258,
   "costRaws": {
    "granul": 4000,
    "pigment": 1500
   },
   "costOther": 3758.33,
   "timeMs": 55000,
   "out": 6,
   "tier": 2,
   "buyable": true,
   "sellable": true,
   "supplyBase": 51377
  },
  {
   "id": "kablo-kilifi",
   "branch": "plastics",
   "kind": "part",
   "store": "net",
   "price": 20470,
   "freight": 409,
   "cost": 3240,
   "costRaws": {
    "granul": 1600
   },
   "costOther": 1640,
   "timeMs": 40000,
   "out": 10,
   "tier": 2,
   "buyable": true,
   "sellable": true,
   "supplyBase": 21494
  },
  {
   "id": "dugme",
   "branch": "plastics",
   "kind": "part",
   "store": "net",
   "price": 6700,
   "freight": 134,
   "cost": 1325,
   "costRaws": {
    "granul": 200,
    "pigment": 450
   },
   "costOther": 675,
   "timeMs": 30000,
   "out": 20,
   "tier": 1,
   "buyable": true,
   "sellable": true,
   "supplyBase": 7035
  },
  {
   "id": "tekerlek",
   "branch": "plastics",
   "kind": "part",
   "store": "net",
   "price": 15390,
   "freight": 308,
   "cost": 2375,
   "costRaws": {
    "granul": 800
   },
   "costOther": 1575,
   "timeMs": 35000,
   "out": 10,
   "tier": 1,
   "buyable": true,
   "sellable": true,
   "supplyBase": 16160
  },
  {
   "id": "plastik-govde",
   "branch": "plastics",
   "kind": "part",
   "store": "net",
   "price": 45770,
   "freight": 915,
   "cost": 7917,
   "costRaws": {
    "granul": 2666.67,
    "pigment": 1500
   },
   "costOther": 3750,
   "timeMs": 50000,
   "out": 6,
   "tier": 2,
   "buyable": true,
   "sellable": true,
   "supplyBase": 48059
  },
  {
   "id": "bahce-sandalyesi",
   "branch": "plastics",
   "kind": "product",
   "store": "net",
   "price": 61650,
   "freight": 1233,
   "cost": 12313,
   "costRaws": {
    "granul": 5000,
    "pigment": 2250
   },
   "costOther": 5062.5,
   "timeMs": 45000,
   "out": 4,
   "tier": 2,
   "buyable": true,
   "sellable": true,
   "supplyBase": 64733
  },
  {
   "id": "tampon",
   "branch": "plastics",
   "kind": "product",
   "store": "net",
   "price": 348550,
   "freight": 6971,
   "cost": 55500,
   "costRaws": {
    "granul": 24000,
    "pigment": 9000
   },
   "costOther": 22500,
   "timeMs": 100000,
   "out": 2,
   "tier": 3,
   "buyable": true,
   "sellable": true,
   "supplyBase": 365978
  },
  {
   "id": "konsol-paneli",
   "branch": "plastics",
   "kind": "part",
   "store": "net",
   "price": 324100,
   "freight": 6482,
   "cost": 48663,
   "costRaws": {
    "granul": 17000,
    "pigment": 9000
   },
   "costOther": 22662.5,
   "timeMs": 90000,
   "out": 2,
   "tier": 3,
   "buyable": true,
   "sellable": true,
   "supplyBase": 340305
  },
  {
   "id": "pet-sise",
   "branch": "plastics",
   "kind": "part",
   "store": "net",
   "price": 6890,
   "freight": 138,
   "cost": 1045,
   "costRaws": {
    "granul": 400
   },
   "costOther": 645,
   "timeMs": 30000,
   "out": 20,
   "tier": 1,
   "buyable": true,
   "sellable": true,
   "supplyBase": 7235
  },
  {
   "id": "bidon",
   "branch": "plastics",
   "kind": "part",
   "store": "net",
   "price": 28010,
   "freight": 560,
   "cost": 5533,
   "costRaws": {
    "granul": 2666.67
   },
   "costOther": 2866.67,
   "timeMs": 40000,
   "out": 6,
   "tier": 1,
   "buyable": true,
   "sellable": true,
   "supplyBase": 29411
  },
  {
   "id": "su-deposu",
   "branch": "plastics",
   "kind": "product",
   "store": "net",
   "price": 486180,
   "freight": 9724,
   "cost": 103400,
   "costRaws": {
    "granul": 60000,
    "pigment": 9000
   },
   "costOther": 34400,
   "timeMs": 80000,
   "out": 1,
   "tier": 2,
   "buyable": true,
   "sellable": true,
   "supplyBase": 510489
  },
  {
   "id": "fermuar",
   "branch": "plastics",
   "kind": "part",
   "store": "net",
   "price": 12410,
   "freight": 248,
   "cost": 2142,
   "costRaws": {
    "granul": 583.33
   },
   "costOther": 1558.33,
   "timeMs": 35000,
   "out": 12,
   "tier": 1,
   "buyable": true,
   "sellable": true,
   "supplyBase": 13031
  },
  {
   "id": "oyuncak-seti",
   "branch": "plastics",
   "kind": "product",
   "store": "net",
   "price": 69400,
   "freight": 1388,
   "cost": 10004,
   "costRaws": {
    "granul": 1466.67,
    "pigment": 375,
    "ambalaj": 150
   },
   "costOther": 8012.5,
   "timeMs": 50000,
   "out": 4,
   "tier": 2,
   "buyable": true,
   "sellable": true,
   "supplyBase": 72870
  },
  {
   "id": "un",
   "branch": "food",
   "kind": "part",
   "store": "net",
   "price": 29940,
   "freight": 599,
   "cost": 3438,
   "costRaws": {
    "bugday": 1000
   },
   "costOther": 2437.5,
   "timeMs": 25000,
   "out": 4,
   "tier": 1,
   "buyable": true,
   "sellable": true,
   "supplyBase": 31437
  },
  {
   "id": "kepekli-yem",
   "branch": "food",
   "kind": "product",
   "store": "net",
   "price": 32720,
   "freight": 654,
   "cost": 4125,
   "costRaws": {
    "bugday": 1200
   },
   "costOther": 2925,
   "timeMs": 30000,
   "out": 4,
   "tier": 1,
   "buyable": true,
   "sellable": true,
   "supplyBase": 34356
  },
  {
   "id": "irmik",
   "branch": "food",
   "kind": "part",
   "store": "net",
   "price": 23820,
   "freight": 476,
   "cost": 3300,
   "costRaws": {
    "bugday": 960
   },
   "costOther": 2340,
   "timeMs": 30000,
   "out": 5,
   "tier": 1,
   "buyable": true,
   "sellable": true,
   "supplyBase": 25011
  },
  {
   "id": "makarna",
   "branch": "food",
   "kind": "part",
   "store": "net",
   "price": 23350,
   "freight": 467,
   "cost": 3465,
   "costRaws": {
    "bugday": 480,
    "ambalaj": 60
   },
   "costOther": 2925,
   "timeMs": 45000,
   "out": 10,
   "tier": 2,
   "buyable": true,
   "sellable": true,
   "supplyBase": 24518
  },
  {
   "id": "ekmek",
   "branch": "food",
   "kind": "product",
   "store": "net",
   "price": 16510,
   "freight": 330,
   "cost": 3235,
   "costRaws": {
    "bugday": 400
   },
   "costOther": 2835,
   "timeMs": 30000,
   "out": 10,
   "tier": 1,
   "buyable": true,
   "sellable": true,
   "supplyBase": 17336
  },
  {
   "id": "yufka",
   "branch": "food",
   "kind": "product",
   "store": "net",
   "price": 17250,
   "freight": 345,
   "cost": 4430,
   "costRaws": {},
   "costOther": 4429.83,
   "timeMs": 35000,
   "out": 12,
   "tier": 1,
   "buyable": true,
   "sellable": true,
   "supplyBase": 18113
  },
  {
   "id": "biskuvi",
   "branch": "food",
   "kind": "product",
   "store": "net",
   "price": 16400,
   "freight": 328,
   "cost": 3343,
   "costRaws": {
    "bugday": 250,
    "seker": 366.67,
    "ambalaj": 50
   },
   "costOther": 2676.04,
   "timeMs": 40000,
   "out": 12,
   "tier": 1,
   "buyable": true,
   "sellable": true,
   "supplyBase": 17220
  },
  {
   "id": "paket-kek",
   "branch": "food",
   "kind": "product",
   "store": "net",
   "price": 31120,
   "freight": 622,
   "cost": 4931,
   "costRaws": {
    "bugday": 300,
    "seker": 440,
    "cig-sut": 300,
    "ambalaj": 60
   },
   "costOther": 3831.25,
   "timeMs": 50000,
   "out": 10,
   "tier": 2,
   "buyable": true,
   "sellable": true,
   "supplyBase": 32676
  },
  {
   "id": "cikolata",
   "branch": "food",
   "kind": "product",
   "store": "net",
   "price": 47100,
   "freight": 942,
   "cost": 8190,
   "costRaws": {
    "kakao": 2400,
    "seker": 880,
    "cig-sut": 450,
    "ambalaj": 120
   },
   "costOther": 4340,
   "timeMs": 70000,
   "out": 10,
   "tier": 3,
   "buyable": true,
   "sellable": true,
   "supplyBase": 49455
  },
  {
   "id": "yogurt",
   "branch": "food",
   "kind": "product",
   "store": "net",
   "price": 28840,
   "freight": 577,
   "cost": 4817,
   "costRaws": {
    "cig-sut": 1250,
    "ambalaj": 100
   },
   "costOther": 3466.67,
   "timeMs": 40000,
   "out": 6,
   "tier": 1,
   "buyable": true,
   "sellable": true,
   "supplyBase": 30282
  },
  {
   "id": "beyaz-peynir",
   "branch": "food",
   "kind": "part",
   "store": "net",
   "price": 101960,
   "freight": 2039,
   "cost": 15400,
   "costRaws": {
    "cig-sut": 5000
   },
   "costOther": 10400,
   "timeMs": 60000,
   "out": 3,
   "tier": 1,
   "buyable": true,
   "sellable": true,
   "supplyBase": 107058
  },
  {
   "id": "tereyagi",
   "branch": "food",
   "kind": "product",
   "store": "net",
   "price": 122800,
   "freight": 2456,
   "cost": 16600,
   "costRaws": {
    "cig-sut": 6000,
    "ambalaj": 200
   },
   "costOther": 10400,
   "timeMs": 60000,
   "out": 3,
   "tier": 2,
   "buyable": true,
   "sellable": true,
   "supplyBase": 128940
  },
  {
   "id": "meyve-suyu",
   "branch": "food",
   "kind": "product",
   "store": "net",
   "price": 33830,
   "freight": 677,
   "cost": 6278,
   "costRaws": {
    "meyve": 1800,
    "seker": 366.67,
    "granul": 400
   },
   "costOther": 3711.67,
   "timeMs": 40000,
   "out": 6,
   "tier": 1,
   "buyable": true,
   "sellable": true,
   "supplyBase": 35522
  },
  {
   "id": "recel",
   "branch": "food",
   "kind": "product",
   "store": "net",
   "price": 60400,
   "freight": 1208,
   "cost": 11458,
   "costRaws": {
    "meyve": 2250,
    "seker": 1650,
    "kum": 66.67,
    "soda": 100
   },
   "costOther": 7391.67,
   "timeMs": 45000,
   "out": 4,
   "tier": 1,
   "buyable": true,
   "sellable": true,
   "supplyBase": 63420
  },
  {
   "id": "konserve",
   "branch": "food",
   "kind": "product",
   "store": "net",
   "price": 61530,
   "freight": 1231,
   "cost": 9242,
   "costRaws": {
    "meyve": 1800,
    "celik-sac": 466.67
   },
   "costOther": 6975,
   "timeMs": 50000,
   "out": 4,
   "tier": 2,
   "buyable": true,
   "sellable": true,
   "supplyBase": 64607
  },
  {
   "id": "hazir-yemek",
   "branch": "food",
   "kind": "product",
   "store": "net",
   "price": 106450,
   "freight": 2129,
   "cost": 13933,
   "costRaws": {
    "bugday": 240,
    "ambalaj": 330,
    "cig-sut": 1250
   },
   "costOther": 12112.5,
   "timeMs": 70000,
   "out": 4,
   "tier": 3,
   "buyable": true,
   "sellable": true,
   "supplyBase": 111773
  },
  {
   "id": "celik-profil",
   "branch": "metal",
   "kind": "part",
   "store": "net",
   "price": 60840,
   "freight": 1217,
   "cost": 16050,
   "costRaws": {
    "celik-sac": 8400
   },
   "costOther": 7650,
   "timeMs": 45000,
   "out": 4,
   "tier": 1,
   "buyable": true,
   "sellable": true,
   "supplyBase": 63882
  },
  {
   "id": "metal-boru",
   "branch": "metal",
   "kind": "part",
   "store": "net",
   "price": 56780,
   "freight": 1136,
   "cost": 12400,
   "costRaws": {
    "celik-sac": 5600
   },
   "costOther": 6800,
   "timeMs": 40000,
   "out": 4,
   "tier": 1,
   "buyable": true,
   "sellable": true,
   "supplyBase": 59619
  },
  {
   "id": "celik-tel",
   "branch": "metal",
   "kind": "part",
   "store": "net",
   "price": 15330,
   "freight": 307,
   "cost": 3440,
   "costRaws": {
    "celik-sac": 1400
   },
   "costOther": 2040,
   "timeMs": 30000,
   "out": 10,
   "tier": 1,
   "buyable": true,
   "sellable": true,
   "supplyBase": 16097
  },
  {
   "id": "insaat-demiri",
   "branch": "metal",
   "kind": "part",
   "store": "net",
   "price": 33880,
   "freight": 678,
   "cost": 8200,
   "costRaws": {
    "alasim-kutuk": 3666.67
   },
   "costOther": 4533.33,
   "timeMs": 40000,
   "out": 6,
   "tier": 1,
   "buyable": true,
   "sellable": true,
   "supplyBase": 35574
  },
  {
   "id": "aluminyum-profil",
   "branch": "metal",
   "kind": "product",
   "store": "net",
   "price": 82630,
   "freight": 1653,
   "cost": 18900,
   "costRaws": {
    "aluminyum": 11250
   },
   "costOther": 7650,
   "timeMs": 45000,
   "out": 4,
   "tier": 2,
   "buyable": true,
   "sellable": true,
   "supplyBase": 86762
  },
  {
   "id": "civata",
   "branch": "metal",
   "kind": "part",
   "store": "net",
   "price": 15550,
   "freight": 311,
   "cost": 2606,
   "costRaws": {
    "celik-sac": 560
   },
   "costOther": 2046,
   "timeMs": 30000,
   "out": 10,
   "tier": 1,
   "buyable": true,
   "sellable": true,
   "supplyBase": 16328
  },
  {
   "id": "disli",
   "branch": "metal",
   "kind": "part",
   "store": "net",
   "price": 54370,
   "freight": 1087,
   "cost": 6167,
   "costRaws": {
    "alasim-kutuk": 2750
   },
   "costOther": 3416.67,
   "timeMs": 50000,
   "out": 6,
   "tier": 2,
   "buyable": true,
   "sellable": true,
   "supplyBase": 57089
  },
  {
   "id": "teneke-kutu",
   "branch": "metal",
   "kind": "part",
   "store": "net",
   "price": 11030,
   "freight": 221,
   "cost": 1692,
   "costRaws": {
    "celik-sac": 466.67
   },
   "costOther": 1225,
   "timeMs": 30000,
   "out": 12,
   "tier": 1,
   "buyable": true,
   "sellable": true,
   "supplyBase": 11582
  },
  {
   "id": "yay-seti",
   "branch": "metal",
   "kind": "part",
   "store": "net",
   "price": 30100,
   "freight": 602,
   "cost": 6298,
   "costRaws": {
    "celik-sac": 1400
   },
   "costOther": 4898.33,
   "timeMs": 35000,
   "out": 6,
   "tier": 1,
   "buyable": true,
   "sellable": true,
   "supplyBase": 31605
  },
  {
   "id": "kaporta-saci",
   "branch": "metal",
   "kind": "part",
   "store": "net",
   "price": 81790,
   "freight": 1636,
   "cost": 13125,
   "costRaws": {
    "celik-sac": 7000
   },
   "costOther": 6125,
   "timeMs": 50000,
   "out": 4,
   "tier": 2,
   "buyable": true,
   "sellable": true,
   "supplyBase": 85880
  },
  {
   "id": "tencere-seti",
   "branch": "metal",
   "kind": "product",
   "store": "net",
   "price": 109140,
   "freight": 2183,
   "cost": 14783,
   "costRaws": {
    "celik-sac": 5600,
    "ambalaj": 200
   },
   "costOther": 8983.33,
   "timeMs": 55000,
   "out": 3,
   "tier": 2,
   "buyable": true,
   "sellable": true,
   "supplyBase": 114597
  },
  {
   "id": "metal-raf",
   "branch": "metal",
   "kind": "product",
   "store": "net",
   "price": 146430,
   "freight": 2929,
   "cost": 33853,
   "costRaws": {
    "celik-sac": 8680
   },
   "costOther": 25173,
   "timeMs": 55000,
   "out": 2,
   "tier": 1,
   "buyable": true,
   "sellable": true,
   "supplyBase": 153752
  },
  {
   "id": "celik-kapi",
   "branch": "metal",
   "kind": "product",
   "store": "net",
   "price": 608870,
   "freight": 12177,
   "cost": 157366,
   "costRaws": {
    "celik-sac": 22400
   },
   "costOther": 134966,
   "timeMs": 80000,
   "out": 1,
   "tier": 2,
   "buyable": true,
   "sellable": true,
   "supplyBase": 639314
  },
  {
   "id": "panel-radyator",
   "branch": "metal",
   "kind": "product",
   "store": "net",
   "price": 222730,
   "freight": 4455,
   "cost": 40325,
   "costRaws": {
    "celik-sac": 9800
   },
   "costOther": 30525,
   "timeMs": 70000,
   "out": 2,
   "tier": 2,
   "buyable": true,
   "sellable": true,
   "supplyBase": 233867
  },
  {
   "id": "hazir-harc",
   "branch": "building",
   "kind": "part",
   "store": "net",
   "price": 24350,
   "freight": 487,
   "cost": 3917,
   "costRaws": {
    "cimento": 1000,
    "kum": 666.67
   },
   "costOther": 2250,
   "timeMs": 30000,
   "out": 6,
   "tier": 1,
   "buyable": true,
   "sellable": true,
   "supplyBase": 25568
  },
  {
   "id": "yalitim-levhasi",
   "branch": "building",
   "kind": "product",
   "store": "net",
   "price": 69260,
   "freight": 1385,
   "cost": 9363,
   "costRaws": {
    "granul": 4000,
    "cimento": 300
   },
   "costOther": 5062.5,
   "timeMs": 45000,
   "out": 4,
   "tier": 2,
   "buyable": true,
   "sellable": true,
   "supplyBase": 72723
  },
  {
   "id": "cephe-boyasi",
   "branch": "building",
   "kind": "product",
   "store": "net",
   "price": 172530,
   "freight": 3451,
   "cost": 28117,
   "costRaws": {
    "cimento": 600,
    "pigment": 13500,
    "granul": 1333.33
   },
   "costOther": 12683.33,
   "timeMs": 50000,
   "out": 2,
   "tier": 2,
   "buyable": true,
   "sellable": true,
   "supplyBase": 181157
  },
  {
   "id": "briket",
   "branch": "building",
   "kind": "product",
   "store": "net",
   "price": 14220,
   "freight": 284,
   "cost": 2233,
   "costRaws": {
    "cimento": 200,
    "kum": 166.67
   },
   "costOther": 1866.67,
   "timeMs": 35000,
   "out": 12,
   "tier": 1,
   "buyable": true,
   "sellable": true,
   "supplyBase": 14931
  },
  {
   "id": "parke-tasi",
   "branch": "building",
   "kind": "product",
   "store": "net",
   "price": 11250,
   "freight": 225,
   "cost": 1720,
   "costRaws": {
    "cimento": 120,
    "kum": 106.67
   },
   "costOther": 1493.33,
   "timeMs": 35000,
   "out": 15,
   "tier": 1,
   "buyable": true,
   "sellable": true,
   "supplyBase": 11813
  },
  {
   "id": "bahce-duvari",
   "branch": "building",
   "kind": "product",
   "store": "net",
   "price": 558120,
   "freight": 11162,
   "cost": 232433,
   "costRaws": {
    "cimento": 2000,
    "kum": 1333.33
   },
   "costOther": 229100,
   "timeMs": 50000,
   "out": 1,
   "tier": 2,
   "buyable": true,
   "sellable": true,
   "supplyBase": 586026
  },
  {
   "id": "prekast-panel",
   "branch": "building",
   "kind": "product",
   "store": "net",
   "price": 564850,
   "freight": 11297,
   "cost": 76600,
   "costRaws": {
    "cimento": 6000,
    "kum": 3000,
    "alasim-kutuk": 7333.33
   },
   "costOther": 60266.67,
   "timeMs": 80000,
   "out": 1,
   "tier": 2,
   "buyable": true,
   "sellable": true,
   "supplyBase": 593093
  },
  {
   "id": "tugla",
   "branch": "building",
   "kind": "product",
   "store": "net",
   "price": 11190,
   "freight": 224,
   "cost": 1780,
   "costRaws": {
    "kil": 100
   },
   "costOther": 1680,
   "timeMs": 35000,
   "out": 15,
   "tier": 1,
   "buyable": true,
   "sellable": true,
   "supplyBase": 11750
  },
  {
   "id": "kiremit",
   "branch": "building",
   "kind": "product",
   "store": "net",
   "price": 18440,
   "freight": 369,
   "cost": 2550,
   "costRaws": {
    "kil": 150
   },
   "costOther": 2400,
   "timeMs": 40000,
   "out": 12,
   "tier": 1,
   "buyable": true,
   "sellable": true,
   "supplyBase": 19362
  },
  {
   "id": "seramik-karo",
   "branch": "building",
   "kind": "product",
   "store": "net",
   "price": 48040,
   "freight": 961,
   "cost": 7800,
   "costRaws": {
    "kil": 300,
    "pigment": 1500
   },
   "costOther": 6000,
   "timeMs": 50000,
   "out": 6,
   "tier": 2,
   "buyable": true,
   "sellable": true,
   "supplyBase": 50442
  },
  {
   "id": "lavabo",
   "branch": "building",
   "kind": "product",
   "store": "net",
   "price": 355190,
   "freight": 7104,
   "cost": 38700,
   "costRaws": {
    "kil": 1800,
    "pigment": 4500
   },
   "costOther": 32400,
   "timeMs": 90000,
   "out": 2,
   "tier": 3,
   "buyable": true,
   "sellable": true,
   "supplyBase": 372950
  },
  {
   "id": "cam-kavanoz",
   "branch": "building",
   "kind": "part",
   "store": "net",
   "price": 15460,
   "freight": 309,
   "cost": 2383,
   "costRaws": {
    "kum": 66.67,
    "soda": 100
   },
   "costOther": 2216.67,
   "timeMs": 35000,
   "out": 12,
   "tier": 1,
   "buyable": true,
   "sellable": true,
   "supplyBase": 16233
  },
  {
   "id": "duz-cam",
   "branch": "building",
   "kind": "part",
   "store": "net",
   "price": 75460,
   "freight": 1509,
   "cost": 12000,
   "costRaws": {
    "kum": 1000,
    "soda": 1500
   },
   "costOther": 9500,
   "timeMs": 50000,
   "out": 4,
   "tier": 1,
   "buyable": true,
   "sellable": true,
   "supplyBase": 79233
  },
  {
   "id": "temperli-cam",
   "branch": "building",
   "kind": "part",
   "store": "net",
   "price": 162370,
   "freight": 3247,
   "cost": 29100,
   "costRaws": {
    "kum": 1000,
    "soda": 1500
   },
   "costOther": 26600,
   "timeMs": 45000,
   "out": 2,
   "tier": 2,
   "buyable": true,
   "sellable": true,
   "supplyBase": 170489
  },
  {
   "id": "pvc-pencere",
   "branch": "building",
   "kind": "product",
   "store": "net",
   "price": 486180,
   "freight": 9724,
   "cost": 95581,
   "costRaws": {
    "granul": 12000,
    "pigment": 4500,
    "kum": 1000,
    "soda": 1500,
    "celik-sac": 560
   },
   "costOther": 76021,
   "timeMs": 70000,
   "out": 1,
   "tier": 2,
   "buyable": true,
   "sellable": true,
   "supplyBase": 510489
  },
  {
   "id": "oto-cami",
   "branch": "building",
   "kind": "part",
   "store": "net",
   "price": 605830,
   "freight": 12117,
   "cost": 120988,
   "costRaws": {
    "kum": 2000,
    "soda": 3000,
    "granul": 6000
   },
   "costOther": 109987.5,
   "timeMs": 70000,
   "out": 1,
   "tier": 3,
   "buyable": true,
   "sellable": true,
   "supplyBase": 636122
  },
  {
   "id": "bos-pcb",
   "branch": "electronics",
   "kind": "part",
   "store": "net",
   "price": 38410,
   "freight": 768,
   "cost": 5733,
   "costRaws": {
    "bakir": 2333.33,
    "granul": 666.67
   },
   "costOther": 2733.33,
   "timeMs": 40000,
   "out": 6,
   "tier": 1,
   "buyable": true,
   "sellable": true,
   "supplyBase": 40331
  },
  {
   "id": "devre-karti",
   "branch": "electronics",
   "kind": "part",
   "store": "net",
   "price": 77680,
   "freight": 1554,
   "cost": 11558,
   "costRaws": {
    "bakir": 583.33,
    "granul": 166.67,
    "pasif-bilesen": 2250,
    "silikon-yonga": 3000
   },
   "costOther": 5558.33,
   "timeMs": 50000,
   "out": 4,
   "tier": 1,
   "buyable": true,
   "sellable": true,
   "supplyBase": 81564
  },
  {
   "id": "led-modul",
   "branch": "electronics",
   "kind": "part",
   "store": "net",
   "price": 50050,
   "freight": 1001,
   "cost": 8631,
   "costRaws": {
    "bakir": 388.89,
    "granul": 111.11,
    "silikon-yonga": 4000,
    "pasif-bilesen": 750
   },
   "costOther": 3380.56,
   "timeMs": 45000,
   "out": 6,
   "tier": 1,
   "buyable": true,
   "sellable": true,
   "supplyBase": 52553
  },
  {
   "id": "sensor",
   "branch": "electronics",
   "kind": "part",
   "store": "net",
   "price": 73270,
   "freight": 1465,
   "cost": 10031,
   "costRaws": {
    "bakir": 388.89,
    "granul": 111.11,
    "silikon-yonga": 4000,
    "pasif-bilesen": 1500
   },
   "costOther": 4030.56,
   "timeMs": 55000,
   "out": 6,
   "tier": 2,
   "buyable": true,
   "sellable": true,
   "supplyBase": 76934
  },
  {
   "id": "bakir-kablo",
   "branch": "electronics",
   "kind": "part",
   "store": "net",
   "price": 40250,
   "freight": 805,
   "cost": 10778,
   "costRaws": {
    "bakir": 7000,
    "granul": 800
   },
   "costOther": 2978.33,
   "timeMs": 35000,
   "out": 6,
   "tier": 1,
   "buyable": true,
   "sellable": true,
   "supplyBase": 42263
  },
  {
   "id": "konnektor",
   "branch": "electronics",
   "kind": "part",
   "store": "net",
   "price": 10110,
   "freight": 202,
   "cost": 1455,
   "costRaws": {
    "bakir": 700,
    "granul": 200
   },
   "costOther": 555,
   "timeMs": 30000,
   "out": 20,
   "tier": 1,
   "buyable": true,
   "sellable": true,
   "supplyBase": 10616
  },
  {
   "id": "kablo-demeti",
   "branch": "electronics",
   "kind": "part",
   "store": "net",
   "price": 144320,
   "freight": 2886,
   "cost": 24064,
   "costRaws": {
    "bakir": 10733.33,
    "granul": 1466.67
   },
   "costOther": 11864.44,
   "timeMs": 55000,
   "out": 3,
   "tier": 2,
   "buyable": true,
   "sellable": true,
   "supplyBase": 151536
  },
  {
   "id": "led-lamba",
   "branch": "electronics",
   "kind": "product",
   "store": "net",
   "price": 47270,
   "freight": 945,
   "cost": 7433,
   "costRaws": {
    "bakir": 64.81,
    "granul": 462.96,
    "silikon-yonga": 666.67,
    "pasif-bilesen": 125,
    "pigment": 250,
    "ambalaj": 100
   },
   "costOther": 5763.43,
   "timeMs": 45000,
   "out": 6,
   "tier": 1,
   "buyable": true,
   "sellable": true,
   "supplyBase": 49634
  },
  {
   "id": "sarj-cihazi",
   "branch": "electronics",
   "kind": "product",
   "store": "net",
   "price": 66260,
   "freight": 1325,
   "cost": 14426,
   "costRaws": {
    "bakir": 1895.83,
    "granul": 908.33,
    "pasif-bilesen": 562.5,
    "silikon-yonga": 750,
    "pigment": 375
   },
   "costOther": 9934.17,
   "timeMs": 45000,
   "out": 4,
   "tier": 1,
   "buyable": true,
   "sellable": true,
   "supplyBase": 69573
  },
  {
   "id": "guc-kaynagi",
   "branch": "electronics",
   "kind": "product",
   "store": "net",
   "price": 135980,
   "freight": 2720,
   "cost": 24843,
   "costRaws": {
    "bakir": 3111.11,
    "granul": 1377.78,
    "pasif-bilesen": 4500,
    "pigment": 500
   },
   "costOther": 15353.89,
   "timeMs": 60000,
   "out": 3,
   "tier": 1,
   "buyable": true,
   "sellable": true,
   "supplyBase": 142779
  },
  {
   "id": "kumanda",
   "branch": "electronics",
   "kind": "product",
   "store": "net",
   "price": 283450,
   "freight": 5669,
   "cost": 97367,
   "costRaws": {
    "granul": 1533.33,
    "pigment": 1200
   },
   "costOther": 94633.5,
   "timeMs": 50000,
   "out": 2,
   "tier": 2,
   "buyable": true,
   "sellable": true,
   "supplyBase": 297623
  },
  {
   "id": "kontrol-unitesi",
   "branch": "electronics",
   "kind": "part",
   "store": "net",
   "price": 269400,
   "freight": 5388,
   "cost": 42256,
   "costRaws": {
    "bakir": 4083.33,
    "granul": 1900,
    "pasif-bilesen": 2250,
    "silikon-yonga": 3000,
    "pigment": 750
   },
   "costOther": 30272.5,
   "timeMs": 70000,
   "out": 2,
   "tier": 2,
   "buyable": true,
   "sellable": true,
   "supplyBase": 282870
  },
  {
   "id": "termostat",
   "branch": "electronics",
   "kind": "product",
   "store": "net",
   "price": 143630,
   "freight": 2873,
   "cost": 22035,
   "costRaws": {
    "bakir": 324.07,
    "granul": 981.48,
    "silikon-yonga": 2333.33,
    "pasif-bilesen": 1250,
    "pigment": 500
   },
   "costOther": 16646.3,
   "timeMs": 60000,
   "out": 3,
   "tier": 2,
   "buyable": true,
   "sellable": true,
   "supplyBase": 150812
  },
  {
   "id": "elektrik-motoru",
   "branch": "electronics",
   "kind": "part",
   "store": "net",
   "price": 171630,
   "freight": 3433,
   "cost": 31139,
   "costRaws": {
    "bakir": 14000,
    "celik-sac": 1866.67,
    "alasim-kutuk": 916.67
   },
   "costOther": 14355.56,
   "timeMs": 65000,
   "out": 3,
   "tier": 2,
   "buyable": true,
   "sellable": true,
   "supplyBase": 180212
  },
  {
   "id": "guvenlik-kamerasi",
   "branch": "electronics",
   "kind": "product",
   "store": "net",
   "price": 387080,
   "freight": 7742,
   "cost": 57313,
   "costRaws": {
    "bakir": 1166.67,
    "granul": 1666.67,
    "silikon-yonga": 9000,
    "pasif-bilesen": 4125,
    "pigment": 750
   },
   "costOther": 40604.17,
   "timeMs": 90000,
   "out": 2,
   "tier": 3,
   "buyable": true,
   "sellable": true,
   "supplyBase": 406434
  },
  {
   "id": "jant",
   "branch": "automotive",
   "kind": "product",
   "store": "net",
   "price": 232160,
   "freight": 4643,
   "cost": 53400,
   "costRaws": {
    "aluminyum": 30000
   },
   "costOther": 23400,
   "timeMs": 60000,
   "out": 2,
   "tier": 1,
   "buyable": true,
   "sellable": true,
   "supplyBase": 243768
  },
  {
   "id": "fren-diski",
   "branch": "automotive",
   "kind": "product",
   "store": "net",
   "price": 88140,
   "freight": 1763,
   "cost": 16625,
   "costRaws": {
    "alasim-kutuk": 6875
   },
   "costOther": 9750,
   "timeMs": 50000,
   "out": 4,
   "tier": 1,
   "buyable": true,
   "sellable": true,
   "supplyBase": 92547
  },
  {
   "id": "motor-blogu",
   "branch": "automotive",
   "kind": "part",
   "store": "net",
   "price": 915220,
   "freight": 18304,
   "cost": 220200,
   "costRaws": {
    "aluminyum": 150000
   },
   "costOther": 70200,
   "timeMs": 90000,
   "out": 1,
   "tier": 2,
   "buyable": true,
   "sellable": true,
   "supplyBase": 960981
  },
  {
   "id": "aks-mili",
   "branch": "automotive",
   "kind": "product",
   "store": "net",
   "price": 361510,
   "freight": 7230,
   "cost": 181925,
   "costRaws": {
    "alasim-kutuk": 16500
   },
   "costOther": 165425,
   "timeMs": 60000,
   "out": 2,
   "tier": 1,
   "buyable": true,
   "sellable": true,
   "supplyBase": 379586
  },
  {
   "id": "piston",
   "branch": "automotive",
   "kind": "part",
   "store": "net",
   "price": 129170,
   "freight": 2583,
   "cost": 13275,
   "costRaws": {
    "aluminyum": 5625
   },
   "costOther": 7650,
   "timeMs": 60000,
   "out": 4,
   "tier": 2,
   "buyable": true,
   "sellable": true,
   "supplyBase": 135629
  },
  {
   "id": "sanziman-disli",
   "branch": "automotive",
   "kind": "product",
   "store": "net",
   "price": 354760,
   "freight": 7095,
   "cost": 38233,
   "costRaws": {
    "alasim-kutuk": 11000
   },
   "costOther": 27233.33,
   "timeMs": 80000,
   "out": 2,
   "tier": 2,
   "buyable": true,
   "sellable": true,
   "supplyBase": 372498
  },
  {
   "id": "fren-balatasi",
   "branch": "automotive",
   "kind": "product",
   "store": "net",
   "price": 32560,
   "freight": 651,
   "cost": 4475,
   "costRaws": {
    "celik-sac": 350,
    "kaucuk": 625
   },
   "costOther": 3500,
   "timeMs": 40000,
   "out": 8,
   "tier": 1,
   "buyable": true,
   "sellable": true,
   "supplyBase": 34188
  },
  {
   "id": "oto-lastik",
   "branch": "automotive",
   "kind": "product",
   "store": "net",
   "price": 327690,
   "freight": 6554,
   "cost": 47940,
   "costRaws": {
    "kaucuk": 20000,
    "celik-sac": 1400
   },
   "costOther": 26540,
   "timeMs": 70000,
   "out": 2,
   "tier": 2,
   "buyable": true,
   "sellable": true,
   "supplyBase": 344075
  },
  {
   "id": "kapi-paneli",
   "branch": "automotive",
   "kind": "product",
   "store": "net",
   "price": 685000,
   "freight": 13700,
   "cost": 130913,
   "costRaws": {
    "celik-sac": 14000,
    "granul": 17000,
    "pigment": 9000
   },
   "costOther": 90912.5,
   "timeMs": 80000,
   "out": 1,
   "tier": 2,
   "buyable": true,
   "sellable": true,
   "supplyBase": 719250
  },
  {
   "id": "amortisor",
   "branch": "automotive",
   "kind": "product",
   "store": "net",
   "price": 122480,
   "freight": 2450,
   "cost": 22135,
   "costRaws": {
    "celik-sac": 2520
   },
   "costOther": 19614.78,
   "timeMs": 55000,
   "out": 3,
   "tier": 1,
   "buyable": true,
   "sellable": true,
   "supplyBase": 128604
  },
  {
   "id": "egzoz",
   "branch": "automotive",
   "kind": "product",
   "store": "net",
   "price": 255170,
   "freight": 5103,
   "cost": 49763,
   "costRaws": {
    "celik-sac": 11900
   },
   "costOther": 37862.5,
   "timeMs": 60000,
   "out": 2,
   "tier": 1,
   "buyable": true,
   "sellable": true,
   "supplyBase": 267929
  },
  {
   "id": "emniyet-kemeri",
   "branch": "automotive",
   "kind": "product",
   "store": "net",
   "price": 107520,
   "freight": 2150,
   "cost": 17339,
   "costRaws": {
    "granul": 2016.67,
    "celik-sac": 700,
    "pigment": 375
   },
   "costOther": 14247.5,
   "timeMs": 50000,
   "out": 4,
   "tier": 2,
   "buyable": true,
   "sellable": true,
   "supplyBase": 112896
  },
  {
   "id": "oto-koltuk",
   "branch": "automotive",
   "kind": "product",
   "store": "net",
   "price": 742700,
   "freight": 14854,
   "cost": 125363,
   "costRaws": {
    "celik-sac": 8400,
    "granul": 11000,
    "pamuk": 3125
   },
   "costOther": 102837.5,
   "timeMs": 90000,
   "out": 1,
   "tier": 2,
   "buyable": true,
   "sellable": true,
   "supplyBase": 779835
  },
  {
   "id": "far-grubu",
   "branch": "automotive",
   "kind": "product",
   "store": "net",
   "price": 301960,
   "freight": 6039,
   "cost": 55839,
   "costRaws": {
    "bakir": 388.89,
    "granul": 1444.44,
    "silikon-yonga": 4000,
    "pasif-bilesen": 750,
    "pigment": 750,
    "kum": 500,
    "soda": 750
   },
   "costOther": 47255.56,
   "timeMs": 70000,
   "out": 2,
   "tier": 2,
   "buyable": true,
   "sellable": true,
   "supplyBase": 317058
  },
  {
   "id": "motor-kontrol",
   "branch": "automotive",
   "kind": "part",
   "store": "net",
   "price": 935260,
   "freight": 18705,
   "cost": 168381,
   "costRaws": {
    "bakir": 15594.44,
    "granul": 3588.89,
    "pasif-bilesen": 5250,
    "silikon-yonga": 11000,
    "pigment": 750
   },
   "costOther": 132198.06,
   "timeMs": 100000,
   "out": 1,
   "tier": 3,
   "buyable": true,
   "sellable": true,
   "supplyBase": 982023
  },
  {
   "id": "cam-mekanizmasi",
   "branch": "automotive",
   "kind": "product",
   "store": "net",
   "price": 1236300,
   "freight": 24726,
   "cost": 282441,
   "costRaws": {
    "bakir": 24733.33,
    "celik-sac": 10266.67,
    "alasim-kutuk": 916.67,
    "kum": 2000,
    "soda": 3000,
    "granul": 7466.67
   },
   "costOther": 234057.5,
   "timeMs": 110000,
   "out": 1,
   "tier": 3,
   "buyable": true,
   "sellable": true,
   "supplyBase": 1298115
  },
  {
   "id": "komple-motor",
   "branch": "automotive",
   "kind": "product",
   "store": "net",
   "price": 1997210,
   "freight": 39944,
   "cost": 596946,
   "costRaws": {
    "aluminyum": 172500,
    "bakir": 26327.78,
    "granul": 5055.56,
    "pasif-bilesen": 5250,
    "silikon-yonga": 11000,
    "pigment": 750
   },
   "costOther": 376062.5,
   "timeMs": 160000,
   "out": 1,
   "tier": 3,
   "buyable": true,
   "sellable": true,
   "supplyBase": 2097071
  }
 ],
 "raws": [
  {
   "id": "tomruk",
   "branch": "furniture",
   "price": 40000
  },
  {
   "id": "tutkal",
   "branch": "furniture",
   "price": 3000
  },
  {
   "id": "vernik",
   "branch": "furniture",
   "price": 6000
  },
  {
   "id": "pamuk",
   "branch": "textile",
   "price": 2500
  },
  {
   "id": "tekstil-boyasi",
   "branch": "textile",
   "price": 7000
  },
  {
   "id": "granul",
   "branch": "plastics",
   "price": 4000
  },
  {
   "id": "pigment",
   "branch": "plastics",
   "price": 9000
  },
  {
   "id": "bugday",
   "branch": "food",
   "price": 800
  },
  {
   "id": "cig-sut",
   "branch": "food",
   "price": 1500
  },
  {
   "id": "seker",
   "branch": "food",
   "price": 2200
  },
  {
   "id": "meyve",
   "branch": "food",
   "price": 1800
  },
  {
   "id": "kakao",
   "branch": "food",
   "price": 12000
  },
  {
   "id": "celik-sac",
   "branch": "metal",
   "price": 2800
  },
  {
   "id": "alasim-kutuk",
   "branch": "metal",
   "price": 5500
  },
  {
   "id": "aluminyum",
   "branch": "metal",
   "price": 7500
  },
  {
   "id": "bakir",
   "branch": "electronics",
   "price": 14000
  },
  {
   "id": "cimento",
   "branch": "building",
   "price": 600
  },
  {
   "id": "kum",
   "branch": "building",
   "price": 200
  },
  {
   "id": "kil",
   "branch": "building",
   "price": 300
  },
  {
   "id": "soda",
   "branch": "building",
   "price": 1200
  },
  {
   "id": "silikon-yonga",
   "branch": "electronics",
   "price": 12000
  },
  {
   "id": "pasif-bilesen",
   "branch": "electronics",
   "price": 4500
  },
  {
   "id": "kaucuk",
   "branch": "automotive",
   "price": 5000
  },
  {
   "id": "ambalaj",
   "branch": "food",
   "price": 600
  },
  {
   "id": "yun",
   "branch": "fashion",
   "price": 5500
  },
  {
   "id": "board",
   "branch": "furniture",
   "price": 15000,
   "material": true
  },
  {
   "id": "kit",
   "branch": "metal",
   "price": 10000,
   "material": true
  }
 ],
 "machines": [
  {
   "id": "hizar",
   "branch": "furniture",
   "price": 6000000
  },
  {
   "id": "panel-presi",
   "branch": "furniture",
   "price": 11000000
  },
  {
   "id": "ahsap-cnc",
   "branch": "furniture",
   "price": 16000000
  },
  {
   "id": "doseme",
   "branch": "furniture",
   "price": 14000000
  },
  {
   "id": "iplik",
   "branch": "textile",
   "price": 12000000
  },
  {
   "id": "dokuma",
   "branch": "textile",
   "price": 15000000
  },
  {
   "id": "boyahane",
   "branch": "textile",
   "price": 13000000
  },
  {
   "id": "konfeksiyon",
   "branch": "textile",
   "price": 17000000
  },
  {
   "id": "ekstruder",
   "branch": "plastics",
   "price": 18000000
  },
  {
   "id": "enjeksiyon",
   "branch": "plastics",
   "price": 24000000
  },
  {
   "id": "sisirme",
   "branch": "plastics",
   "price": 20000000
  },
  {
   "id": "plastik-montaj",
   "branch": "plastics",
   "price": 16000000
  },
  {
   "id": "degirmen",
   "branch": "food",
   "price": 22000000
  },
  {
   "id": "firin",
   "branch": "food",
   "price": 26000000
  },
  {
   "id": "sut-isleme",
   "branch": "food",
   "price": 28000000
  },
  {
   "id": "gida-paket",
   "branch": "food",
   "price": 24000000
  },
  {
   "id": "hadde",
   "branch": "metal",
   "price": 32000000
  },
  {
   "id": "metal-pres",
   "branch": "metal",
   "price": 30000000
  },
  {
   "id": "kaynak",
   "branch": "metal",
   "price": 34000000
  },
  {
   "id": "torna",
   "branch": "metal",
   "price": 38000000
  },
  {
   "id": "harc",
   "branch": "building",
   "price": 36000000
  },
  {
   "id": "blok-presi",
   "branch": "building",
   "price": 38000000
  },
  {
   "id": "seramik",
   "branch": "building",
   "price": 45000000
  },
  {
   "id": "cam",
   "branch": "building",
   "price": 52000000
  },
  {
   "id": "pcb",
   "branch": "electronics",
   "price": 60000000
  },
  {
   "id": "smt",
   "branch": "electronics",
   "price": 75000000
  },
  {
   "id": "elektronik-montaj",
   "branch": "electronics",
   "price": 65000000
  },
  {
   "id": "kablo",
   "branch": "electronics",
   "price": 50000000
  },
  {
   "id": "dokum",
   "branch": "automotive",
   "price": 90000000
  },
  {
   "id": "oto-cnc",
   "branch": "automotive",
   "price": 110000000
  },
  {
   "id": "kaplama",
   "branch": "automotive",
   "price": 85000000
  },
  {
   "id": "oto-montaj",
   "branch": "automotive",
   "price": 120000000
  },
  {
   "id": "yun-hatti",
   "branch": "fashion",
   "price": 24000000
  },
  {
   "id": "orme",
   "branch": "fashion",
   "price": 26000000
  },
  {
   "id": "moda-atolyesi",
   "branch": "fashion",
   "price": 30000000
  }
 ]
};
