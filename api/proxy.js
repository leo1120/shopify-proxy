/**
 * Vercel Serverless Function - /api/proxy.js
 * * 这是一个动态API代理函数。
 * 它会捕获所有 /api/proxy/* 的请求，并将其转发到Shopify
 *
 * 例如：
 * Vercel的请求: /api/proxy/products.json
 * 转发到Shopify: https://[YOUR_STORE].myshopify.com/admin/api/2024-04/products.json
 */

export default async function handler(request, response) {

  // 1. 从环境变量中安全地获取您的Shopify信息
  // (我们将在Vercel后台设置它们，而不是写死在代码里)
  const storeName = process.env.SHOPIFY_STORE_NAME; // 例如: "your-store-name"
  const apiToken = process.env.SHOPIFY_API_TOKEN;   // 例如: "shpat_..."
  const apiVersion = process.env.SHOPIFY_API_VERSION || '2024-04'; // 默认API版本

  if (!storeName || !apiToken) {
    return response.status(500).json({ error: 'Shopify Sotre Name or API Token not configured on server.' });
  }

  // 2. 获取百度秒搭请求的“路径”
  // request.query.path 应该是像 "products.json" 或 "orders/12345.json" 这样的字符串
  const { path } = request.query;

  if (!path) {
    return response.status(400).json({ error: 'Missing "path" parameter. Example: /api/proxy?path=products.json' });
  }

  // 3. 构建完整的Shopify API URL
  const shopifyUrl = `https://${storeName}.myshopify.com/admin/api/${apiVersion}/${path}`;

  try {
    // 4. 使用Node.js的fetch API向Shopify发起真正的请求
    const shopifyResponse = await fetch(shopifyUrl, {
      method: request.method, // 保持与百度秒搭的请求方法一致 (GET, POST, etc.)
      headers: {
        'X-Shopify-Access-Token': apiToken, // **关键：** 添加Shopify的认证头
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
      // 如果是POST或PUT请求，传递body
      body: request.method !== 'GET' ? JSON.stringify(request.body) : null,
    });

    // 5. 获取Shopify返回的数据
    const data = await shopifyResponse.json();

    // 6. 检查Shopify是否返回错误
    if (!shopifyResponse.ok) {
      // 如果Shopify报错（如404, 401），将错误信息返回给百度秒搭
      return response.status(shopifyResponse.status).json(data);
    }

    // 7. 成功！将Shopify数据原封不动地返回给百度秒搭
    return response.status(200).json(data);

  } catch (error) {
    // 捕捉网络层面的错误
    return response.status(502).json({ error: 'Proxy request failed', details: error.message });
  }
}