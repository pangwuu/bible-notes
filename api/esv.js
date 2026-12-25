/**
 * Vercel function: GET /api/esv?q=John+3:16
 * Adds the ESV token on the server, so it never ships in the app bundle.
 */

const ESV_API_URL = 'https://api.esv.org/v3/passage/text/';
const MAX_QUERY_LENGTH = 200;
const LOCAL_ORIGIN = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Vary', 'Origin');

  // The deployed site is same-origin; only the local dev server needs CORS.
  const origin = req.headers.origin;
  if (origin && LOCAL_ORIGIN.test(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
  }

  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  if (!q || q.length > MAX_QUERY_LENGTH) {
    return res.status(400).json({ error: 'Invalid passage' });
  }

  const token = process.env.ESV_API_TOKEN;
  if (!token) {
    console.error('ESV_API_TOKEN is not set');
    return res.status(503).json({ error: 'ESV is not configured' });
  }

  const params = new URLSearchParams({
    q,
    'include-footnotes': 'false',
    'include-headings': 'true',
    'include-passage-references': 'false',
    'include-verse-numbers': 'true',
  });

  try {
    const upstream = await fetch(`${ESV_API_URL}?${params}`, {
      headers: { Authorization: `Token ${token}` },
    });
    if (!upstream.ok) {
      console.error(`ESV API responded ${upstream.status}`);
      return res.status(upstream.status === 429 ? 429 : 502).json({ error: 'ESV request failed' });
    }
    const data = await upstream.json();
    return res.status(200).json({ passages: data.passages || [] });
  } catch (error) {
    console.error('ESV API unreachable:', error);
    return res.status(502).json({ error: 'ESV request failed' });
  }
};
