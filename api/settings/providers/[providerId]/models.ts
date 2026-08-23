import { getProviderModelsResponse } from '../../../../src/server/provider-settings-api';

export default async function handler(req: any, res: any) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const providerId = Array.isArray(req.query?.providerId) ? req.query.providerId[0] : req.query?.providerId;
  const apiKey = Array.isArray(req.query?.apiKey) ? req.query.apiKey[0] : req.query?.apiKey;
  const result = await getProviderModelsResponse(providerId, apiKey);
  return res.status(result.statusCode).json(result.body);
}
