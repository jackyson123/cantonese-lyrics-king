// GET /api/daily — 今日一曲（全球同一首）
// 用香港日期（Asia/Hong_Kong）做種子揀歌，全日固定，過咗午夜就換新歌。
// 揀歌公式同前端本地 fallback 一模一樣：YYYYMMDD % 歌曲數，
// 所以伺服器有冇返都係同一首歌，唔會跳來跳去。
// 唔用 KV，只讀部署入面嘅 assets/songs.json（vercel.json 用 includeFiles 打包）。
// 前端接受：{index} 或者 {dailyIndex} 或者 {song: 歌名}——呢度三樣都俾齊。
import fs from 'node:fs';
import path from 'node:path';
import { cors, sendJson, handleOptions, hkToday } from './_lib.js';

let cache = null; // warm invocation 唔使次次讀檔

function loadSongs() {
  if (cache) return cache;
  const file = path.join(process.cwd(), 'assets', 'songs.json');
  const doc = JSON.parse(fs.readFileSync(file, 'utf8'));
  const list = Array.isArray(doc.daily) ? doc.daily : doc;
  if (!Array.isArray(list) || list.length === 0) {
    throw new Error('songs.json 冇每日歌曲');
  }
  cache = list;
  return list;
}

export default async function handler(req, res) {
  if (handleOptions(req, res)) return;
  cors(res);

  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET, OPTIONS');
    return sendJson(res, 405, { error: 'METHOD_NOT_ALLOWED' });
  }

  try {
    const list = loadSongs();
    const date = hkToday(); // YYYY-MM-DD（香港時區）
    const key = Number(date.replace(/-/g, ''));
    const index = key % list.length;
    const song = list[index];
    return sendJson(res, 200, {
      date,
      index,
      dailyIndex: index,
      song: song.song,
      desc: song.desc,
      daily: song,
    });
  } catch (err) {
    console.error('daily error:', err);
    return sendJson(res, 503, {
      error: 'SONGS_UNAVAILABLE',
      message: '歌庫讀唔到，請檢查部署入面有冇 assets/songs.json。',
    });
  }
}
