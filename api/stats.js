// GET /api/stats — 玩法統計總數
//   {players, completions}
//   players = 唔同暱稱數（上過排行榜嘅玩家，tcw:players set）
//   completions = 累計完成詞人挑戰次數（tcw:completions counter）
// 兩個數都由 POST /api/leaderboard 嗰陣順手更新，唔使前端另外送。
// 前端期望：{players: number, completions: number}；players 唔係數字嗰陣
// 統計列會保持隱藏。
import { kv } from '@vercel/kv';
import { cors, sendJson, handleOptions, kvReady, kvUnavailable } from './_lib.js';

const PLAYERS_KEY = 'tcw:players';
const COMPLETIONS_KEY = 'tcw:completions';

export default async function handler(req, res) {
  if (handleOptions(req, res)) return;
  cors(res);

  if (!kvReady()) return kvUnavailable(res);

  try {
    if (req.method === 'GET') {
      const [players, completions] = await Promise.all([
        kv.scard(PLAYERS_KEY),
        kv.get(COMPLETIONS_KEY),
      ]);
      return sendJson(res, 200, {
        players: Number(players) || 0,
        completions: Number(completions) || 0,
      });
    }

    res.setHeader('Allow', 'GET, OPTIONS');
    return sendJson(res, 405, { error: 'METHOD_NOT_ALLOWED' });
  } catch (err) {
    console.error('stats error:', err);
    return kvUnavailable(res);
  }
}
