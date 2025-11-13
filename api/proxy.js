/**
 * Vercel Serverless Function - /api/proxy.js
 * * * 支持多店铺的动态API代理 *
 * * 百度秒搭的请求格式:
 * /api/proxy?store_id=[ID]&path=[SHOPIFY_PATH]
 *
 * 示例:
 * /api/proxy?store_id=1&path=products.json
 * /api/proxy?store_id=2&path=orders.json?status=any
 *
 * Vercel环境变量需要配置:
 * STORE_1_NAME = "store-a-name"
 * STORE_1_TOKEN = "shpat_token_for_store_a"
 * STORE_2_NAME = "store-b-name"
 * STORE_2_TOKEN = "shpat_token_for_store_b"
 * ...
 */

export default async function handler(request, response) {
  
  // 1. 从查询参数中获取 "store_id" 和 "path"
  const { store_id, path } = request.query;

  if (!store_id) {
    return response.status(400).json({ error: 'Missing "store_id" parameter. Example: ?store_id=1' });
  }

  if (!path) {
    return response.status(400).json({ error: 'Missing "path" parameter. Example: ?path=products.json' });
  }

  // 2. 根据 "store_id" 动态查找对应的环境变量
  // 例如: 如果 store_id = 1, 我们查找 STORE_1_NAME 和 STORE_1_TOKEN
  const storeNameKey = `STORE_${store_id}_NAME`;
  const apiTokenKey = `STORE_${store_id}_TOKEN`;

  const storeName = process.env[storeNameKey];
  const apiToken = process.env[apiTokenKey];
  
  // 3. 检查环境变量是否存在
  if (!storeName || !apiToken) {
    return response.status(500).json({ 
      error: `Configuration error. Could not find environment variables for store_id "${store_id}".`,
      details: `Please set ${storeNameKey} and ${apiTokenKey} in Vercel.`
    });
  }

  // 4. (与之前相同) 构建Shopify URL并发起请求
  const apiVersion = process.env.SHOPIFY_API_VERSION || '2024-04'; // 统一的API版本
  const shopifyUrl = `https://${storeName}.myshopify.com/admin/api/${apiVersion}/${path}`;

  try {
    const shopifyResponse = await fetch(shopifyUrl, {
      method: request.method,
      headers: {
        'X-Shopify-Access-Token': apiToken, // **关键：** 使用动态找到的Token
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
      body: request.method !== 'GET' ? JSON.stringify(request.body) : null,
    });

    const data = await shopifyResponse.json();

    if (!shopifyResponse.ok) {
      return response.status(shopifyResponse.status).json(data);
    }

    // 7. 成功返回数据
    return response.status(200).json(data);
    
  } catch (error) {
    return response.status(502).json({ error: 'Proxy request failed', details: error.message });
  }
}
