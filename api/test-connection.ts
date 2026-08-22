import { testProviderConnection } from '../src/server/provider-settings-api';

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const result = await testProviderConnection(req.body || {});
  return res.status(result.statusCode).json(result.body);
}
