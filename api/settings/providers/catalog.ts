import { getProviderCatalogResponse } from '../../../src/server/provider-settings-api';

export default async function handler(req: any, res: any) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const payload = await getProviderCatalogResponse();
  return res.status(200).json(payload);
}
