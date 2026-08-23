export default async function handler(req: any, res: any) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  return res.status(200).json({
    google: !!(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim()),
    openai: !!(process.env.OPENAI_API_KEY && process.env.OPENAI_API_KEY.trim()),
    xai: !!(process.env.XAI_API_KEY && process.env.XAI_API_KEY.trim()),
  });
}
