// GET /api/report — 只回報錯總數 {count}（唔公開列出報錯內容）
// POST /api/report — 儲存一條報錯 {song, type, note?, date?}
// type 限：錯音 / 錯詞 / 其他（同遊戲入面回報表單嘅選項一致）。
// song 可以係空字串（未揀歌曲嗰陣回報）。list 上限 500 條，舊嘅先刪。
import { kv} from '@vercel/kv';
import {
cors,
sendJson,
handleOptions,
readJsonBody,
kvReady,
kvUnavailable,
rateLimit,
getClientIp,
hkToday,
} from './_lib.js';

const KEY = 'tcw:reports';
const MAX_REPORTS = 500;
const TYPES = ['錯音', '錯詞', '其他'];
const GITHUB_REPO =
process.env.GITHUB_REPO || 'jackyson123/cantonese-lyrics-king';

/**
* 有報錯就喺 GitHub 開一個 issue 通知 Jack（GITHUB_TOKEN 未設定就跳過，
* 唔會阻住儲存報錯）。失敗唔掟錯，只係回 false。
*/
async function createGithubIssue(report) {
const token = process.env.GITHUB_TOKEN;
if (!token) return false;
try {
const title = `${report.song || '未指明歌曲'}`;
const body = [
`**歌曲：** ${report.song || '（未指明）'}`,
`**類別：** ${report.type}`,
report.note? `**補充：** ${report.note}`: null,
`**日期：** ${report.date}`,
'',
'_由粵語填詞王報錯通道自動建立。_',
]
.filter((line) => line!== null)
.join('\n');
const resp = await fetch(
`https://api.github.com/repos/${GITHUB_REPO}/issues`,
{
method: 'POST',
headers: {
Authorization: `Bearer ${token}`,
Accept: 'application/vnd.github+json',
'Content-Type': 'application/json',
'User-Agent': 'tian-ci-wang-game',
},
body: JSON.stringify({ title, body, labels: ['報錯']}),
},
);
return resp.ok;
} catch (err) {
console.error('github issue error:', err);
return false;
}
}

export default async function handler(req, res) {
if (handleOptions(req, res)) return;
cors(res);

if (!kvReady()) return kvUnavailable(res);

try {
if (req.method === 'GET') {
const count = await kv.llen(KEY);
return sendJson(res, 200, { count});
}

if (req.method === 'POST') {
const ip = getClientIp(req);
const rl = await rateLimit(ip, 'report', 5, 60);
if (!rl.allowed) {
return sendJson(res, 429, {
error: 'RATE_LIMITED',
message: '報錯太密，休息一分鐘再試。',
});
}

let body;
try {
body = await readJsonBody(req);
} catch {
return sendJson(res, 400, { error: 'BAD_JSON', message: 'JSON 格式唔啱。'});
}

const song = typeof body.song === 'string'? body.song.trim(): '';
if (song.length > 200) {
return sendJson(res, 400, {
error: 'BAD_SONG',
message: 'song 最多 200 個字。',
});
}
const type = typeof body.type === 'string'? body.type: '其他';
if (!TYPES.includes(type)) {
return sendJson(res, 400, {
error: 'BAD_TYPE',
message: 'type 只可以係：錯音、錯詞、其他。',
});
}
const note =
typeof body.note === 'string'? body.note.trim().slice(0, 300): '';
const date =
typeof body.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.date)
? body.date
: hkToday();

const report = { song, type, note, date, ts: Date.now()};
await kv.lpush(KEY, JSON.stringify(report));
await kv.ltrim(KEY, 0, MAX_REPORTS - 1);
const count = await kv.llen(KEY);
const issueCreated = await createGithubIssue(report);
return sendJson(res, 200, { ok: true, count, issueCreated});
}

res.setHeader('Allow', 'GET, POST, OPTIONS');
return sendJson(res, 405, { error: 'METHOD_NOT_ALLOWED'});
} catch (err) {
console.error('report error:', err);
return kvUnavailable(res);
}
}
