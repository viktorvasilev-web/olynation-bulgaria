const { createHash, timingSafeEqual } = require('node:crypto');

function query(days) {
  return `SELECT event, properties.$pathname,
    multiIf(event IN ('video_started','video_ended'),toString(properties.video),
      event='control_clicked',toString(properties.control),
      event='scroll_depth',toString(properties.percent),'') AS detail,
    count(), uniqExact(distinct_id)
    FROM events WHERE properties.$pathname IN ('/info','/viktorvasilev')
    AND event IN ('$pageview','signup_started','signup_attempted','signup_confirmed','video_started','video_ended','control_clicked','scroll_depth')
    AND timestamp >= toStartOfDay(toTimeZone(now(),'Europe/Sofia')) - INTERVAL ${days-1} DAY
    GROUP BY 1,2,3 ORDER BY 1,2,3 LIMIT 250`;
}

module.exports = async (req,res) => {
  res.setHeader('Cache-Control','private, no-store');
  res.setHeader('X-Robots-Tag','noindex');
  const hash = process.env.OLY_DASH_HASH?.trim();
  if (!hash || !/^[a-f0-9]{64}$/.test(hash)) return res.status(503).end();
  const pass = (req.headers.authorization || '').replace(/^Bearer /,'');
  if (!pass || !timingSafeEqual(createHash('sha256').update(pass).digest(),Buffer.from(hash,'hex')))
    return res.status(401).end();
  const days = Number(req.query.days);
  if (![1,7,30].includes(days)) return res.status(400).end();
  const token = process.env.POSTHOG_PERSONAL_API_KEY?.trim();
  if (!token) return res.status(503).json({error:'setup'});
  try {
    const response = await fetch('https://eu.posthog.com/api/projects/402132/query/',{
      method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
      body:JSON.stringify({query:{kind:'HogQLQuery',query:query(days)}}),
      signal:AbortSignal.timeout(20000)
    });
    if (!response.ok) throw Error();
    const data = await response.json();
    if (!Array.isArray(data.results)) throw Error();
    res.json({rows:data.results});
  } catch { res.status(502).json({error:'source'}); }
};
