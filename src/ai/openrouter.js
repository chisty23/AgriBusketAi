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
  if (/buy|purchase|procure|কিনতে|কেনা|কিনবো/.test(value)) return 'procurement';
  if (/forecast|আগামী|পূর্বাভাস/.test(value)) return 'demand_forecast';
  if (/top|popular|demand|চাহিদা|বেশি/.test(value)) return 'top_products';
  if (/spoil|expiry|expire|নষ্ট|মেয়াদ/.test(value)) return 'inventory_risks';
  if (/route|delivery|ডেলিভারি|রুট/.test(value)) return 'delivery_groups';
  return 'unknown';
}

function isSimpleGreeting(text) {
  const value = String(text || '').trim().toLowerCase()
    .replace(/[.!?,،؟。]+$/g, '')
    .replace(/\\s+/g, ' ');
  return /^(?:hi|hello|hey|hiya|howdy|good morning|good afternoon|good evening|assalamu alaikum|salam|হাই|হ্যালো|আসসালামু আলাইকুম|সালাম)(?: there)?$/.test(value);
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

async function generateBusinessAnswer(question, intent, data, options = {}) {
  const apiKey = options.apiKey;
  const models = options.models || [];
  if (!apiKey || !models.length) return null;
  const bangla = /[\\u0980-\\u09FF]/.test(question);
  const facts = JSON.stringify({ intent, data });
  const history = Array.isArray(options.history) ? options.history
    .filter(message => message && ['user', 'assistant'].includes(message.role)
      && typeof message.content === 'string')
    .slice(-12)
    .map(message => ({ role: message.role, content: message.content.slice(0, 2000) })) : [];
  const messages = [
    { role: 'system', content: 'You are AgriBasket’s helpful operations assistant. Reply like a knowledgeable colleague: natural, clear, direct, and conversational. Handle ordinary conversation, greetings, explanations and follow-up questions as well as operations questions. Use the user’s language; answer Bangla questions in Bangla. Remember the conversation context. Use only supplied Firestore facts for business numbers, stock, sales, dates, and operational claims. Never invent missing values, physical stock, quality inspections, supplier details, or completed actions. If data is missing or marked demo/sample, say so plainly. Explain what figures mean and suggest one practical next step when useful. Do not mention internal intent labels or raw JSON.' },
    ...history,
    { role: 'user', content: question + '\\n\\nCurrent verified business context (the only source of business facts): ' + facts + '\\nIf the question is unrelated to business data, answer normally without forcing this context into the reply. Reply naturally in ' + (bangla ? 'Bangla' : 'English') + '.' }
  ];
  for (const model of models) {
    try {
      const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + apiKey, 'Content-Type': 'application/json', 'X-Title': 'AgriBasket Business Assistant' },
        signal: AbortSignal.timeout(options.timeoutMs || 18000),
        body: JSON.stringify({ model, temperature: 0.55, max_tokens: 800, messages })
      });
      if (!response.ok) {
        console.warn('OpenRouter answer request failed with HTTP ' + response.status + ' for model ' + model + '.');
        continue;
      }
      const result = await response.json();
      const answer = result.choices && result.choices[0] && result.choices[0].message && result.choices[0].message.content;
      if (typeof answer === 'string' && answer.trim()) return answer.trim();
      console.warn('OpenRouter returned no text for model ' + model + '.');
    } catch (error) {
      console.warn('OpenRouter answer generation failed for model ' + model + ': ' + error.name);
    }
  }
  return null;
}

module.exports = { classifyBusinessQuestion, generateBusinessAnswer, isSimpleGreeting, localIntent };
