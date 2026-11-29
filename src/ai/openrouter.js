const allowedIntents = new Set([
  'sales_summary',
  'top_products',
  'demand_forecast',
  'procurement',
  'inventory_risks',
  'delivery_groups',
  'unknown'
]);

function localIntent(text) {
  const value = String(text).toLowerCase();
  if (/sales|revenue|বিক্রি|টাকার|বিক্রয়/.test(value)) return 'sales_summary';
  if (/top|popular|demand|চাহিদা|বেশি/.test(value)) return 'top_products';
  if (/buy|purchase|procure|কিনতে|কেনা|কিনবো/.test(value)) return 'procurement';
  if (/forecast|আগামী|পূর্বাভাস/.test(value)) return 'demand_forecast';
  if (/spoil|expiry|expire|নষ্ট|মেয়াদ/.test(value)) return 'inventory_risks';
  if (/route|delivery|ডেলিভারি|রুট/.test(value)) return 'delivery_groups';
  return 'unknown';
}

async function classifyBusinessQuestion(text, options) {
  const apiKey = options.apiKey;
  const models = options.models || [];
  if (!apiKey || models.length === 0) return localIntent(text);

  for (const model of models) {
    try {
      const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
          'X-Title': 'AgriBasket Business Assistant'
        },
        signal: AbortSignal.timeout(options.timeoutMs || 12000),
        body: JSON.stringify({
          model,
          temperature: 0,
          response_format: { type: 'json_object' },
          messages: [
            {
              role: 'system',
              content: `Classify the business question into one intent only: ${[...allowedIntents].join(', ')}. Return JSON exactly as {"intent":"..."}; never answer the business question.`
            },
            { role: 'user', content: text }
          ]
        })
      });
      if (!response.ok) continue;
      const result = await response.json();
      const content = result.choices && result.choices[0] && result.choices[0].message
        && result.choices[0].message.content;
      const parsed = JSON.parse(content);
      if (allowedIntents.has(parsed.intent)) return parsed.intent;
    } catch (error) {
      if (error.name !== 'AbortError' && error.name !== 'TimeoutError') {
        console.warn(`OpenRouter intent classification failed for configured model ${model}.`);
      }
    }
  }
  return localIntent(text);
}

module.exports = { classifyBusinessQuestion, localIntent };
