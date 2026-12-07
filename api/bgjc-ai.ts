export default async function handler(req: any, res: any) {
  if (req.method === 'OPTIONS') {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    // Signal frontend to seamlessly fall back to built-in smart local BGJC AI Engine
    return res.status(501).json({
      error: 'GEMINI_API_KEY is not configured; using built-in smart local engine.',
      fallback: true,
    });
  }

  try {
    let body = req.body;
    if (typeof body === 'string') {
      try {
        body = JSON.parse(body);
      } catch {
        return res.status(400).json({ error: 'Invalid JSON payload' });
      }
    }

    const { prompt, songs, members, currentLeaderIds } = body || {};
    if (!prompt || !Array.isArray(songs) || songs.length === 0) {
      return res.status(400).json({ error: 'prompt and non-empty songs array are required' });
    }

    const systemInstruction = `You are BGJC AI, the Worship Lineup Assistant for Beholding Jesus Church Worship Team.
Given a user prompt (English or Taglish), the church's Song Library, Team Members, and recent rotation counts (days_since_last_sung), create a balanced Sunday worship setlist.

Strict Rules:
1. ONLY select songId values that exist verbatim in the provided songs list. Never invent songs or song IDs.
2. ONLY select leaderId values (at most 3) that exist verbatim in the provided members list.
3. Order songs cleanly from opening upbeat/joyful praise into deeper solemn/slow worship unless requested otherwise.
4. For each song, use the assigned leader's custom key from song.vocal_keys[leaderId] if present, otherwise song.original_key.
5. Respect avoidance instructions (e.g. "avoid recent", "fresh") by prioritizing songs with higher days_since_last_sung or null.
6. Return valid JSON ONLY matching the exact schema requested.`;

    const userMessage = JSON.stringify({
      prompt,
      currentLeaderIds: currentLeaderIds || [],
      songs: songs.slice(0, 120),
      members: (members || []).slice(0, 50),
    });

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`;
    const geminiResp = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemInstruction }] },
        contents: [{ role: 'user', parts: [{ text: userMessage }] }],
        generationConfig: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: 'OBJECT',
            properties: {
              suggestedTitle: { type: 'STRING' },
              suggestedTheme: { type: 'STRING' },
              suggestedNotes: { type: 'STRING' },
              summary: { type: 'STRING' },
              leaderIds: { type: 'ARRAY', items: { type: 'STRING' } },
              songs: {
                type: 'ARRAY',
                items: {
                  type: 'OBJECT',
                  properties: {
                    songId: { type: 'STRING' },
                    category: { type: 'STRING' },
                    selectedKey: { type: 'STRING' },
                    leaderId: { type: 'STRING' },
                    reason: { type: 'STRING' },
                    arrangementNote: { type: 'STRING' },
                  },
                  required: ['songId', 'category', 'selectedKey', 'reason'],
                },
              },
            },
            required: ['suggestedTitle', 'suggestedTheme', 'summary', 'songs'],
          },
          temperature: 0.4,
        },
      }),
    });

    if (!geminiResp.ok) {
      const errText = await geminiResp.text();
      return res.status(502).json({ error: 'Gemini upstream error', details: errText.slice(0, 300) });
    }

    const geminiJson = await geminiResp.json();
    const rawText = geminiJson?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      return res.status(502).json({ error: 'Empty response from Gemini' });
    }

    const parsed = JSON.parse(rawText);
    return res.status(200).json(parsed);
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || 'Unexpected AI handler error' });
  }
}
