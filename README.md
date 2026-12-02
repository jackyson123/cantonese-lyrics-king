# 粵語填詞王

聽一段原創旋律，揀啱聲調嘅字填詞：每粒音對應一個粵語聲調（九聲），揀錯字意思同音感都唔同晒。

Cantonese lyrics game — listen to a melody, pick the character whose tone (one of the nine Cantonese tones) matches each note. Free, no account needed.

## 點玩 / How to play

開 `index.html` 就玩得（或者去部署好嘅網址）。內容包括：

- 12 課闖關（兒歌篇、古風篇、流行篇、電影金曲篇），逐課解鎖，3 星評分
- 每日一曲（3 首輪換，全球同一首）、60 秒詞人挑戰、無限挑戰、朋友對戰
- 歌詞收集冊、詞人等級＋徽章、每日任務、九聲教室、填好朗讀
- 永久儲存（localStorage：關卡、星星、每日完成狀態、挑戰最高分、等級）
- 全球排行榜、報錯通道、玩法統計（要後端，見下面）

進度、暱稱全部存喺自己瀏覽器，唔會上傳。全球排行榜、報錯、每日一曲同步、玩法統計就要後端（見下面）。

## 檔案 / Files

| 檔案 | 用途 |
| --- | --- |
| `index.html` | 成隻遊戲（單一 HTML，題庫內嵌） |
| `assets/songs.json` | 12 課＋每日一曲歌庫（JSON，見 API 一節） |
| `assets/og-cover.png` | 分享封面圖 1200×630 |
| `api/*.js` | Vercel serverless functions（見下面） |

## 歌庫 / songs.json

`GET /assets/songs.json` — 唔使 key，任攞：

```js
fetch('assets/songs.json').then(r => r.json())
// { name, count: 12, dailyCount: 3, levels: [...], daily: [...] }
```

每課格式：

```json
{
  "title": "第一課",
  "song": "星光小夜曲",
  "desc": "由最高音學起……",
  "focus": ["一聲 · 高平", "三聲 · 中平"],
  "punctAfter": 4,
  "slots": [
    { "blank": true, "midi": 76, "opts": [{ "t": "星", "j": "sing1", "tone": 1 }], "ans": 0, "why": "……" },
    { "t": "光", "j": "gwong1", "midi": 74 }
  ]
}
```

- `slots` 係一格格音符：`blank: true` 係要填嘅空格（`opts` 係同音唔同調嘅候選字，`ans` 係正確選項編號，`why` 係解說）；冇 `blank` 嘅係固定歌詞字。
- `midi` 係旋律音高（MIDI 號碼），`tone` 係粵語聲調 1–6（入聲字用 6 號標示，字尾收 -k/-t/-p）。
- `daily` 係每日一曲 3 首（海港清晨、茶餐廳之歌、山頂纜車），同 `levels` 格式一樣，冇 `title`/`focus`。

## API

全部回 JSON，CORS 已開（任何網域都 call 得）。冇連 KV 嘅話，`/api/leaderboard`、`/api/report`、`/api/stats` 會回 `503 {error:"KV_UNAVAILABLE"}`，遊戲本身照玩（排行榜顯示本地最佳成績、每日一曲用返本地日期輪換、統計列隱藏）。

### `GET /api/leaderboard` — 全球排行榜頭 50 名

```json
{ "entries": [{ "name": "阿強", "score": 850, "date": "2026-12-02" }], "total": 42 }
```

### `POST /api/leaderboard` — 上傳詞人挑戰分數

```json
{ "name": "阿強", "score": 850, "date": "2026-12-02" }
```

- `name`（暱稱）1–20 字，`score` 0–100000 整數；`nickname` 亦接受（同 `name` 一樣）。
- 每 IP 每分鐘最多 10 次；只保留頭 50 名；回 `{ok:true, rank}`。
- 每次上傳同時計入統計：暱稱加入玩家名單，完成次數 +1。

### `POST /api/report` — 報錯

```json
{ "song": "星光小夜曲", "type": "錯音", "note": "第三格旋律同聲調唔夾", "date": "2026-12-02" }
```

- `type` 限：錯音 / 錯詞 / 其他；`song` 可以係空字串（未揀歌曲嗰陣）；`note` 最多 300 字。
- 每 IP 每分鐘最多 5 次；最多存 500 條；回 `{ok:true, count, issueCreated}`。
- 有設 `GITHUB_TOKEN` 嘅話，會喺 GitHub repo 開一個 Issue 通知（見部署第 4 步）。
- `GET /api/report` 只回 `{count}`，唔會公開列出報錯內容。

### `GET /api/daily` — 今日一曲（全球同一首）

```json
{ "date": "2026-12-02", "index": 1, "dailyIndex": 1, "song": "茶餐廳之歌", "desc": "……", "daily": { "song": "茶餐廳之歌", "slots": [/* … */] } }
```

用香港日期（Asia/Hong_Kong）做種子，全日固定，午夜換歌。揀歌公式同遊戲本地 fallback 一模一樣（`YYYYMMDD % 3`），所以伺服器有冇返都係同一首。唔用 KV。

### `GET /api/stats` — 玩法統計

```json
{ "players": 12, "completions": 34 }
```

- `players` 係唔同暱稱數（上過排行榜嘅玩家），`completions` 係累計完成詞人挑戰次數。
- 兩個數都由 `POST /api/leaderboard` 嗰陣順手更新，唔使前端另外送。

## 部署 / Deploy

1. 推去 GitHub（public repo，例如 `cantonese-lyrics-king`）。
2. Vercel → Add New Project → Import 呢個 repo → Deploy。
3. **KV（排行榜／報錯／統計先用到）：** Vercel dashboard → Storage → Create Database → KV，揀返呢個 project 連結。`KV_REST_API_URL` 同 `KV_REST_API_TOKEN` 會自動寫入 env var，唔使手動填。再部署一次就生效。
   - 未連 KV 嗰陣遊戲照玩，只係排行榜顯示本地最佳成績、報錯送唔出、統計列隱藏。
   - 注意：`@vercel/kv` 已被 Vercel 棄用，新 project 嘅 Storage 可能只提供 **Upstash Redis**（Marketplace 整合），佢會設 `UPSTASH_REDIS_REST_URL`／`UPSTASH_REDIS_REST_TOKEN`——`api/_lib.js` 已經識得將呢兩個變數對應返 KV 用，唔使改 code。
4. **報錯通知（可選）：** 想玩家報錯嗰陣自動開 GitHub Issue 通知你，喺 Vercel dashboard → Settings → Environment Variables 加：
   - `GITHUB_REPO` = `jackyson123/cantonese-lyrics-king`（預設值，唔填都得）
   - `GITHUB_TOKEN` = 一個 fine-grained token（Issues: Read and write，淨係呢個 repo，唔好放喺 code 入面）
   - 唔設 token 嗰陣報錯照樣存入 KV，只係唔開 Issue。
5. 每日一曲、歌庫 JSON 唔使 KV，部署完即刻用得。

本地試 API：`npm install` 然後 `npx vercel dev`（要裝 Vercel CLI；未連 KV 嗰陣 API 會回 503，係正常）。

## 授權 / License

歌詞內容同遊戲程式免費使用。API 唔保證永久運作；排行榜分數如發現作弊可清除。
