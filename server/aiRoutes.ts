import type { Express } from 'express';
import type { GoogleGenAI } from '@google/genai';

export function registerAiRoutes(app: Express, genAI: GoogleGenAI | null) {
  // API endpoint: AI Team Photo Player / Face Detection
  app.post('/api/ai/detect-players', async (req, res) => {
    try {
      const { imageBase64 } = req.body || {};
      if (!imageBase64) return res.status(400).json({ error: 'imageBase64 is required' });

      if (!genAI) {
        return res.status(503).json({ error: 'Gemini API not configured' });
      }

      const cleanBase64 = imageBase64.replace(/^data:image\/[a-z]+;base64,/, '');
      const mimeMatch = imageBase64.match(/^data:(image\/[a-zA-Z0-9.+]+);base64,/);
      const mimeType = mimeMatch ? mimeMatch[1] : 'image/jpeg';

      const response = await genAI.models.generateContent({
        model: 'gemini-3.8-flash',
        contents: [
          {
            role: 'user',
            parts: [
              {
                inlineData: {
                  data: cleanBase64,
                  mimeType
                }
              },
              {
                text: 'You are a computer vision face detection expert. Analyze this team sports group photo and detect ONLY human faces/heads of the players and coaches in the team (both standing row and kneeling row). For each detected person, provide a tight square bounding box focusing on their face and head (from chin to forehead/hair, ear to ear). STRICTLY EXCLUDE balls, knees, socks, trophies, jerseys without heads, logos, or background spectators. Return a JSON array of objects with normalized coordinates from 0 to 1000: [{"ymin": number, "xmin": number, "ymax": number, "xmax": number}]. Return ONLY the raw JSON array, with no explanations, text, or markdown formatting.'
              }
            ]
          }
        ]
      });

      const text = response.text || '';
      const jsonMatch = text.match(/\[[\s\S]*\]/);
      if (!jsonMatch) {
        return res.json({ boxes: [] });
      }

      const rawBoxes = JSON.parse(jsonMatch[0]);
      const boxes = (Array.isArray(rawBoxes) ? rawBoxes : []).map((b: any, idx: number) => ({
        id: `ai_${Date.now()}_${idx}`,
        ymin: (Number(b.ymin) || 0) / 1000,
        xmin: (Number(b.xmin) || 0) / 1000,
        ymax: (Number(b.ymax) || 0) / 1000,
        xmax: (Number(b.xmax) || 0) / 1000
      }));

      return res.json({ boxes });
    } catch (err: any) {
      console.error('Error in /api/ai/detect-players:', err);
      return res.status(500).json({ error: err.message || 'Detection failed' });
    }
  });
}
