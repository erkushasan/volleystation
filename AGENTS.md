# VoleyStat — Proje Rehberi (AI asistanı için kod haritası)

> Bu dosya, her görevde tüm kodu baştan okumamak için hazırlandı. **Kodda değişiklik yaptıktan sonra bu dosyayı da güncelle**
> (özellikle satır numaraları, veri modeli ve "Açık sorunlar" bölümü).
> Satır numaraları `VoleyStat.html` dosyasının 2026-11-05 tarihli halinedir (toplam 2140 satır), yaklaşık kabul et.

## 1. Proje özeti
- Volleystation / DataVolley benzeri, **kişisel kullanım için** voleybol istatistik (scouting) uygulaması.
- **Tek dosya, framework yok, build yok**: HTML + CSS + vanilla JS. İnternetsiz çalışır, veriler `localStorage`'da.
- Arayüz dili: menüler/raporlar/ayarlar **Türkçe**; Canlı Maç ekranı, beceri/değerlendirme adları ve "Match report" çıktısı **bilinçli olarak İngilizce** (Volleystation terminolojisi). Bu karışımı koru.

## 2. Dosyalar
| Dosya | Açıklama |
|---|---|
| `VoleyStat.html` | Uygulamanın tamamı (CSS + HTML iskelet + JS). |
| `web/index.html` | **`VoleyStat.html` ile birebir aynı** (hash aynı). PWA olarak yayınlanan kopya. |
| `web/sw.js` | Service worker. Cache adı `voleystat-v6`. HTML: network-first (3 sn timeout) → cache. Diğerleri: cache-first + arka planda güncelle (hata yutulur). |
| `web/manifest.webmanifest` | PWA manifesti (tr, standalone, tema `#0f2747`; ikonlar `any` ve `maskable` ayrı girişler). |
| `web/icon-192.png`, `icon-512.png`, `apple-touch-icon.png` | İkonlar. Kökte de `apple-touch-icon.png` kopyası var. |
| `.claude/launch.json` | Yerel sunucu: `python -m http.server 8765 --bind 127.0.0.1` (kökten servis eder → `http://127.0.0.1:8765/web/index.html`). |
| `volleystation_tr_profesyonel_voleybol_i_statistik_uygulamas.html` | **Eski Gemini sürümü** (kullanıcının ilk verdiği dosya, değiştirilmedi). Tailwind/Font Awesome/Google Fonts CDN'lerine bağlı, rotasyon etiketleri hatalı. VoleyStat bunun yerine yazıldı; geliştirme yapma. |

### İçe aktarma ve PDF (2026-11-30)
- Yayın deposunda (erkushasan/volleystation) `index.html` esastır; `VoleyStat.html` ona eşitlenir (`Copy-Item index.html VoleyStat.html -Force`).
- İçe aktarma hattı: `decodeImportBuffer` (UTF-8/BOM, UTF-16) → `parseImportText` (JSON değilse `isCsvReport` ile Excel/CSV özet raporlarını tanıyıp Türkçe yönlendirme verir) → `normalizeImport` (tek maç / yedek / sarmalı) → `sanitizeImport`
  (geçersiz kimlikler referanslarla birlikte yeniden atanır; bilinmeyen alanlar korunur; beceri/değerlendirme hatası nedenle reddedilir) → `mergeImport`
  (aynı maç: atla / kopya / üzerine yaz). Hatalar `importError` modalında gösterilir.
- Maç JSON dışa aktarma: maç açıkken üst çubukta (`renderTop`), menü/sekme satırında (`renderNav`, Maç Raporu yanında), Maç Raporu/Ayarlar ekranında ve Maçlar listesindeki her satırda `Maçı indir (.json)` düğmesi (`exportMatch` → `matchFileName`: `<takım>-<rakip>-<tarih>.json` + toast yönlendirmesi).
- Yazdırma: tüm düğmeler `printOrShare(view)`; iOS Ana Ekran uygulamasında yazdırılabilir HTML paylaşılır (`buildPrintHtml`), diğerlerinde `window.print()` (hata → HTML indirme). `#print=<görünüm>` adresi açılınca yazdırmayı dener.
- Testler: tarayıcı konsolunda `selfTestImport()`, `selfTestPrint()` ya da adrese `#selftest` ekle.

### iPad / iPhone notları
- iPadOS'ta Safari yerel `file://` HTML açmaz; Dosyalar uygulaması **Quick Look** ile önizler ve JavaScript çalıştırmaz. Bu yüzden
  `#content` içinde statik `.nojs` açıklaması var (JS çalışınca `render()` siler). Tek gerçek yol: `web/` klasörünü https'te yayınlayıp
  Safari → Paylaş → Ana Ekrana Ekle.
- Durum çubuğu `default` (black-translucent içerik çubuğun altına giriyordu). `#app` = `100dvh` + safe-area padding.
- `IS_IOS` (iPadOS Mac gibi görünür → `maxTouchPoints > 1`), `IS_STANDALONE`. iOS'ta `download()` Web Share API ile paylaşım
  menüsü açar (`anchorDownload` yedek yol). Safari sekmesinde açıksa `showIosHint()` 7 günde bir "Ana Ekrana Ekle" çubuğu gösterir.
- Dokunmatik: `:hover` kuralları `@media (hover:hover)` içinde, `pointer:coarse`'ta input 16px (zoom olmasın), `tapGuard()` 400 ms çift dokunuş koruması.

> [!IMPORTANT]
> HTML'de değişiklik yapınca **iki dosyayı da** güncelle (`VoleyStat.html` ve `web/index.html` aynı kalmalı). Önbelleğe alınan
> dosya listesi değişirse `sw.js` içindeki `CACHE` sürümünü artır.

Ortamda `git` ve `node` yok (PowerShell, Windows). Python var.

## 3. Mimari
- **Global durum**: `db` (kalıcı, localStorage) ve `ui` (geçici ekran durumu).
- **Event sourcing**: Her maç bir `events` dizisi tutar. Skor, servis, rotasyon, set/maç sonu ve tüm istatistikler `compute(m)` ile
  her seferinde olaylardan **yeniden hesaplanır**. Geri al = son olayı `pop()`; düzenle/sil = diziyi değiştirip yeniden hesapla.
- **Render**: `render()` → `renderNav()` + `renderTop()` + `VIEWS[ui.view]()`. Her görünüm `#content.innerHTML`'i template string ile
  baştan yazar. Olaylar inline `onclick="fonk(...)"` ile bağlanır (fonksiyonlar global olmak zorunda).
- **Modallar**: `openModal(html, cls, backdropClose)` tek bir `#modal-root` kullanır (aynı anda tek modal). `closeModal()` ayrıca
  `ui.lineup`, `ui.sub`, `ui.edit`'i sıfırlar. Onay için `ask(msg, okLabel, fn, danger)` → `runAsk()`.
- **Bildirim**: `toast(msg, 'info'|'ok'|'warn'|'bad')`.
- **Güvenlik**: Kullanıcı metni HTML'e her zaman `esc()` ile basılır. Id'ler (`uid()`) onclick içine ham basılır.
- **İkonlar**: `ICONS` sözlüğü (SVG path) + `I(name)`.

## 4. Veri modeli
```js
db = {
  version: 1,
  teams: [Team], matches: [Match],
  currentMatchId: string|null, activeTeamId: string|null,
  settings: { flow: Flow, suggest: boolean }
}
Team   = { id, name, players: [Player] }
Player = { id, num: 0-99 (number), name, pos: 'S'|'OH'|'OP'|'MB'|'L'|'U' }
Match  = { id, teamId, teamName, opp, date:'YYYY-MM-DD', place, comp, created:ts,
           bestOf: 5|3|0 (0 = serbest, en çok 5 set), setPts: 25, tiePts: 15,
           players: [Player]   // maç anındaki kadro kopyası (snapshot)
           flow: Flow,         // maça özel sayı kuralları (oluşturulurken settings.flow kopyalanır)
           events: [Event] }
Flow   = { [skill]: { [effect]: 'U' | 'O' | '' } }  // U=bize sayı, O=rakibe sayı, ''=rally devam
```
`STORE_KEY = 'voleystat_tr_v1'`. Şema değişikliğinde `migrate(d)` güncellenmeli (yükleme ve içe aktarmada çağrılır).

### Olay (Event) tipleri — hepsinde `id`, `ts`, `set` var
| `t` | Alanlar | Etki |
|---|---|---|
| `start` | `zones:{1..6:pid}`, `libs:[pid]`, `setter:pid\|null`, `serve:'U'\|'O'` | Seti başlatır (ilk 6). Silinmez, `openLineup` ile düzenlenir. |
| `act` | `pid`, `sk` (S R A B D E F), `ev` (# + ! - / =) | Oyuncu aksiyonu. `flow[sk][ev]` sayı üretirse rally biter. |
| `opp` | `kind:'err'\|'pt'`, `ty:'S'\|'A'\|'B'\|'F'` | Rakip hatası (+1 biz) / rakip sayısı (+1 rakip). |
| `pt` | `team:'U'\|'O'` | Detaysız sayı. **compute destekliyor ama UI'da oluşturan buton yok.** |
| `sub` | `out`, `in` | Oyuncu değişikliği (giren, çıkanın bölgesine; libero ise libero listesinde değişir). |
| `rot` | `dir: 1\|-1` | Elle rotasyon düzeltme. |
| `srv` | `team` | Elle servis düzeltme (rotasyon yapmaz). |
| `to` | `team` | Mola. |
| `end` | – | Seti elle bitir (`forced`). |
| `close` | – | Maçı elle bitir. `commit` değil doğrudan push edilir (`askCloseMatch`). |

`LIVE_TYPES = ['act','opp','pt','sub','rot','srv','to','end']` → `commit()` bunlar için aktif set ister ve `set`'i otomatik atar.

## 5. Oyun kuralları (compute)
- **Rotasyon** (`rotateZones(z, 1)`): 2→1, 1→6, 6→5, 5→4, 4→3, 3→2. Sadece **biz side-out alınca** (rakip servisindeyken sayı biz) döneriz.
- **Rotasyon numarası (P1–P6)** = pasörün (`setter`, yoksa set başında 1. bölgedeki oyuncu = `ref`) bulunduğu bölge. Değişiklikte `ref`/`setter` girene geçer.
- **Servis**: sayıyı kazanan servis atar. Servisçi = `zones[1]`.
- **Set sonu**: `max(us,them) >= setTarget && |fark| >= 2` veya `end` olayı. `setTarget` = son set (bestOf≠0 iken) `tiePts`, diğerleri `setPts`.
- **Maç sonu**: `close` olayı, `setsToWin` (bo5→3, bo3→2, serbest→99) veya `maxSets` (bo3→3, diğer→5) kadar set bitti.
- **Durum** `R.status`: `'need'` (ilk 6 gerekli, `R.nextSet`), `'live'`, `'over'`.
- **Ara skorlar**: 8/16/21'e ilk ulaşıldığı andaki skor (`s.partials`).
- **Varsayılan flow** (`defaultFlow`): S#→U, S=→O; R=→O; A#→U, A/→O, A=→O; B#→U, B/→O, B=→O; D=→O; E/→O, E=→O; F=→O.

### compute(m) çıktısı `R`
```
R.sets[n]  : set durumu s = { n, us, them, serve, firstServe, zones, startZones, libs, startLibs, setter, ref,
               ended, forced, winner, partials, subs, toU, toO, entered:Set, subIns:Set, startTs, lastTs, rally }
s.rally    : { set, rot, serve, ctx, n, lastSk, lastEv, winner?, endId? }   // ctx: son R#/R+/.. , 'D', 'F' (hücum bağlamı)
R.list     : işlenen olaylar (sırayla)          R.info[eventId] : { set, scoreU, scoreO (olaydan ÖNCEKİ skor), rot, phase:'BP'|'SO', res:'U'|'O'|'', after? }
R.acts     : [{e, info}] oyuncu aksiyonları      R.opps, R.manual : rakip / detaysız olaylar
R.rallies  : biten ralliler (rot, serve, winner)  R.cur : son başlamış set    R.wonU/wonO, R.over, R.winner, R.closed
```
`info.after` (sadece A için): hücumdan önceki bağlam → `attackSplit` (iyi karşılama sonrası / kötü karşılama sonrası / kontra / diğer).

## 6. İstatistik tanımları
- `statOf(list)` → `{pts, err, bp, n, S:{t,#,+,!,-,/,=}, R:{..}, ...}`. `pts` = sonucu U olan aksiyonlar, `err` = sonucu O olanlar,
  `bp` = servis bizdeyken (phase BP) alınan oyuncu sayıları.
- `rPos` = (#+)/R.t, `rExc` = #/R.t, `aKill` = A#/A.t, `aEff` = (A# − A= − A/)/A.t (yüzde, tam sayı; payda 0 → null).
- `scopeData(C, scope)` scope: `'all'` veya set numarası. `participants(m, C, scope)`: sahaya giren + aksiyonu olan oyuncular.
- `setSymbol` → başlangıç bölgesi `1..6`, libero `L`, sonradan giren `*`.
- `rallyStats` → SO / BP kazanma, rotasyon bazında. `pointSources` → `SRC_US` / `SRC_THEM` anahtarları.
- Rakip oyuncu bazında **tutulmaz**; rapordaki rakip tablosu `oppDerived()` ile bizim kayıtlardan türetilir.

## 7. Ekranlar ve fonksiyon haritası (`VoleyStat.html`)
| Bölüm | Satır | Fonksiyonlar |
|---|---|---|
| CSS | 14–422 | Bölümler: Layout, Topbar, Common UI, Live, Tables, Report, Volleystation tarzı rapor (`.vsr`, `.vt`, `.vb`, ~254), KPI, Modal, Responsive (1300/900/760px, ~366), `pointer:coarse`, `#iosHint`, `.nojs`, Print (A4 dikey, ~403). |
| HTML iskelet | 424–449 | `#sidebar` (`#nav`, `#sideFoot`), `#topbar`, `#content` (içinde statik `.nojs` uyarısı), `#modal-root`, `#toasts`, gizli `#fileIn`. |
| Sabitler | 460–493 | `SKILLS`, `SK`, `EFFECTS`, `EF_CLASS`, `EFFECT_GENERIC`, `EFFECT_LABELS`, `POS`, `POS_SHORT`, `OPP_ERR`, `OPP_PT`, `ROT_ORDER`, `defaultFlow` |
| Yardımcılar | 497–540 | `$`, `esc`, `uid`, `clone`, `byNum`, `range`, `pad`, `pct`, `DOT`, `dv`, `pv`, `pmv`, `todayIso`, `fmtDate`, `shortName`, `slug`, `ICONS`, `I` |
| Saklama | 544–583 | `defaultDb`, `migrate`, `loadDb`, `saveDb`, `db`, `ui`, `curMatch`, `activeTeam`, `pById`, `maxSets`, `setsToWin`, `setTarget` |
| Rotasyon + motor | 587–681 | `rotateZones`, `zoneOf`, **`compute`** (~596) |
| İstatistik | 684–760 | `emptyStat`, `statOf`, `rPos`, `rExc`, `aKill`, `aEff`, `scopeData`, `participants`, `setSymbol`, `rallyStats`, `SRC_US/THEM`, `pointSources`, `attackSplit`, `setDur` |
| Olay metni | 762–782 | `pName`, `descEvent`, `plainDesc` |
| Render çatısı | 785–829 | `NAV`, `VIEWS`, `render`, `go`, `renderNav`, `renderTop` (skorbord, set hapları, rotasyon), `emptyState` |
| Kayıt/geri al | 832–891 | `LIVE_TYPES`, **`commit`**, `postChange` (set/maç bitince `showEndModal`), `suggestion`, `applySuggestion`, `undo`, `delEvent` |
| Canlı Maç | 894–1048 | `renderLive`, `welcomeHtml`, `gateHtml` (set arası/maç sonu), `courtHtml`, `inputHtml`, `feedHtml`, `feedRow`, `STAT_HEAD1/2`, `statCells`, `miniStatsHtml` |
| Canlı eylemler | 1051–1073 | `selPlayer`, `selSkill`, `clearSel`, `tapGuard`, `pickEffect`, `oppEv`, `manualRot`, `toggleServe`, `timeout`, `askEndSet`, `askCloseMatch` |
| Hızlı kod | 1075–1106 | `SK_MAP`, `parseToken`, `previewCode`, `submitCode` |
| Modal/onay/toast | 1109–1123 | `openModal`, `closeModal`, `ask`, `runAsk`, `toast` |
| İlk 6 (diziliş) | 1126–1252 | `openLineup`, `firstEmpty`, `slotGet/Set`, `slotOfPid`, `lnSlot`, `lnPlayer`, `lnClear`, `lnSetter`, `lnRotate`, `lnServe`, `renderLineup`, `lnAddPlayer`, `lnSave` |
| Değişiklik | 1255–1269 | `openSub`, `renderSub`, `subSave` |
| Set/maç sonu | 1272–1299 | `showEndModal` |
| Maç Raporu | 1302–1523 | `renderReport`, `srcList`, `attackRow` (**kullanılmıyor**), `hhmm`, `dateSlash`, `wonBreakdown`, `oppDerived`, `repCells`, `oppCells`, `repHead`, `pwRows`, **`reportSheet`** (Volleystation düzeni), `extrasHtml`, `csvCell`, `IS_IOS`, `IS_STANDALONE`, `download` (iOS: Web Share), `anchorDownload`, `statCsv`, `STAT_CSV_HEAD`, `exportReportCsv` |
| Set Analizi | 1526–1614 | `METRICS`, `setsChart` (SVG), `renderSets` |
| Oyuncu Analizi | 1617–1667 | `openPlayer`, `renderPlayer` |
| Aksiyon Listesi | 1670–1726 | `renderLog`, `editEvent`, `renderEdit`, `saveEdit` |
| Maçlar | 1729–1795 | `renderMatches`, `openMatch`, `delMatch`, `matchForm`, `readMatchForm`, `openNewMatch`, `newMatchObj`, `createMatch`, `openMatchInfo`, `saveMatchInfo` |
| Takım & Kadro | 1798–1902 | `addPlayerTo`, `syncCurrentMatch`, `renderTeams`, `addTeam`, `renameTeam`, `delTeam`, `addPlayerUI`, `updPlayer`, `playerUsed`, `delPlayer`, `POS_WORDS(2)`, `bulkAdd` |
| Sezon Raporu | 1905–1969 | `renderSeason`, `toggleSeason`, `exportSeasonCsv` (`ui._season` önbelleği) |
| Ayarlar & Yedek | 1972–2041 | `renderSettings` (iPad/telefon kullanım kartı dahil), `setFlow`, `resetFlow`, `applyFlowToMatch`, `exportAll`, `exportMatch`, `importFile` (Birleştir/Değiştir), `wipeAll` |
| Demo | 2044–2105 | `mulberry32` (sabit tohum), `loadDemo`, `simulateDemo` |
| Başlangıç | 2108–2137 | Klavye (Ctrl+Z geri al, Esc modal kapat), PWA kaydı (sadece http/https), storage testi, `showIosHint`/`hideIosHint`, ilk `render()` |

### `ui` alanları
`view, selPid, selSk, miniScope ('set'|'all'), reportScope ('all'|n|'stack'), playerPid, playerScope, setMetric, logSet, logPid, logType,
seasonSel (Set), seasonTeam, lineup ({set, d:{zones,libs,setter,serve}, active:'z1'..'z6'|'l1'|'l2', editId}), sub ({out, inn}), edit, _ask, _season, _lastTap`
(localStorage'da ayrıca `vs_ioshint` = iPad ipucunun son kapatılma zamanı.)

## 8. Canlı giriş akışı
1. Oyuncu (saha/libero/yedek çipi) → 2. Beceri → 3. Değerlendirme butonu → `commit({t:'act', ...})`.
2. Her commit sonrası `applySuggestion`: rally başı bizim servisimizse servisçi + S, değilse R; R/D/F/E sonrası A önerilir (`db.settings.suggest`).
3. Rakip kutuları: `oppEv('err'|'pt', ty)`.
4. Hızlı kod: `9A#  5R+  12S=`, `oe`/`rh` = rakip hatası (ty F), `op`/`rs` = rakip sayısı (ty A). Türkçe harf eşlemeleri: K→R, H→A, P→E, T→F.

## 9. Değişiklik yaparken kontrol listesi
- [ ] `VoleyStat.html` ve `web/index.html` aynı mı?
- [ ] Yeni veri alanı → `migrate()` ve gerekiyorsa `defaultDb()` güncellendi mi? Eski yedekler hâlâ açılıyor mu?
- [ ] Yeni olay tipi → `compute`, `descEvent`, `LIVE_TYPES`, `renderLog` (düzenle/sil), `playerUsed` gözden geçirildi mi?
- [ ] Kullanıcı metni `esc()` ile mi basılıyor?
- [ ] Mobil (≤760px), iPad (820×1180 / 1180×820) ve yazdırma (`@media print`) görünümü bozulmadı mı?
- [ ] Bu dosyadaki satır numaraları ve "Açık sorunlar" güncellendi mi?

## 10. Açık sorunlar (2026-11-02 incelemesi; 2026-11-05'te H4, H11 ve E8'in manifest/ikon/sw maddeleri düzeltildi)
Ayrıntılar sohbette raporlandı; düzeltildikçe bu listeden çıkar.

**Hatalar**
- H1 `lnSave`: pasör seçilmemiş uyarısında "Vazgeç" → `closeModal()` `ui.lineup`'ı siler, girilen tüm diziliş kaybolur.
- H2 Hızlı kod `oe` hep `ty:'F'`, `op` hep `ty:'A'` → rapordaki rakip servis hatası / Ser-Atk-Blk dağılımı yanlış.
- H3 `ui.logSet` / `ui.logPid` maç değişince sıfırlanmıyor → Aksiyon Listesi boş görünebilir.
- H5 Raporda "Reception" sayısı = rakip servis rallileri (rakip servis hataları dahil); rakip tarafında da bizim servis hatalarımız dahil. `oppDerived.rTot` ile tutarsız.
- H6 Bitmiş setten sonra gelen olaylar `compute`'ta işlenmeye devam eder (kayıt düzenleme/diziliş düzeltme sonrası skor hedefi aşabilir); düzenleme sonrası set biterse uyarı/modal yok.
- H7 Geçmiş set dizilişi düzenlenince sonraki `sub` olayları sessizce uygulanamayabilir (çıkan oyuncu sahada değil) ama sayaç artar.
- H8 Berabere skorda "End set" → kazanan `null`, kimseye set yazılmaz; uyarı yok.
- H9 `wonBreakdown`: S/A/B dışı becerilerden gelen sayılar "Op.Er" sütununa yazılıyor.
- H10 İçe aktarılan JSON'daki id'ler onclick içine ham basılıyor (kötü niyetli dosyada JS çalıştırma riski).

**Eksikler**
- E1 `pt` (detaysız sayı) olayı için buton yok. E2 Libero otomatik değişimi yok. E3 Değişiklik (6) / mola (2) / geri dönüş kuralı uyarısı yok.
- E4 Geri al sadece son olayı siler; düzenleme/silme/diziliş/kural değişikliği geri alınamaz. E5 Yedek "Birleştir" mevcut maçı güncellemez.
- E6 localStorage ~5 MB; her tıklamada tüm db yazılıyor → çok maçta kota/performans riski (IndexedDB düşünülebilir).
- E7 Volleystation çekirdek özellikleri: top bölgeleri (başlangıç/bitiş), hücum kombinasyonu, blokçu sayısı, rakip oyuncu scout'u, skor akışı grafiği, video senkronu yok.
- E8 Küçükler: `attackRow` ölü kod, `pwRows` `coaches` parametresi kullanılmıyor, `timeout()` başarısız commit'te de toast gösteriyor.
- E9 iPad/iPhone gerçek cihazda henüz denenmedi (sadece tarayıcıda 820×1180 / 1180×820 emülasyonu + JS kapalı iframe ile Quick Look benzetimi). Özellikle Web Share ile yedek kaydetme ve Ana Ekran modunda yazdırma doğrulanmalı.
