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

function normalizeConversationText(text) {
  return String(text || '').trim().toLowerCase()
    .replace(/[.!?,،؟。।]+$/g, '')
    .replace(/\s+/g, ' ');
}

function isSimpleGreeting(text) {
  const value = normalizeConversationText(text);
  return /^(?:hi|hello|hey|hiya|howdy|good morning|good afternoon|good evening|assalamu alaikum|salam|হাই|হ্যালো|আসসালামু আলাইকুম|সালাম)(?: there)?$/.test(value);
}

function smallTalkReply(text) {
  const value = normalizeConversationText(text);
  const banglaScript = /[\u0980-\u09FF]/.test(value);
  const banglish = !banglaScript && /^(?:tomar|tumar|tmr|tumi|kemon|valo|bhalo|dhonnobad)/.test(value);

  if (/^(?:how are you|how're you|how are things|what's up|whats up|what about you|and you)$/.test(value)) {
    return {
      answer: "I'm doing well, thanks for asking! I'm AgriBasket AI, here to help with agricultural business operations.",
      language: 'en'
    };
  }
  if (/^(?:তোমার কি খবর|তোমার কী খবর|তমার কি খবর|তমার কী খবর|তুমি কেমন আছো|তুমি কেমন আছ|কেমন আছো|কেমন আছ|তুমি ভালো আছো|তুমি ভাল আছো)$/.test(value)) {
    return {
      answer: 'আমি ভালো আছি, ধন্যবাদ! আমি AgriBasket AI। কৃষি ব্যবসার কাজেও সাহায্য করতে পারি।',
      language: 'bn'
    };
  }
  if (/^(?:tomar ki khobor|tumar ki khobor|tmr ki khobor|tumi kemon acho|kemon acho|tumi valo acho|tumi bhalo acho)$/.test(value)) {
    return {
      answer: 'Ami bhalo achi, dhonnobad! Ami AgriBasket AI. Krishi business-er kaj-eo shahajjo korte pari.',
      language: 'en'
    };
  }
  if (/^(?:thank you|thanks|thx|ধন্যবাদ|অনেক ধন্যবাদ|ধন্যবাদ তোমাকে|অনেক ধন্যবাদ তোমাকে|dhonnobad|onek dhonnobad)$/.test(value)) {
    return {
      answer: banglaScript
        ? 'আপনাকেও ধন্যবাদ! আর কোনো বিষয়ে সাহায্য লাগলে বলুন।'
        : banglish
          ? 'Apnakeo dhonnobad! Ar kono shahajjo lagle bolben.'
          : "You're welcome! Let me know if you need help with anything.",
      language: banglaScript ? 'bn' : 'en'
    };
  }
  if (/^(?:who are you|what are you|তুমি কে|আপনি কে|তোমার পরিচয় কি|তোমার পরিচয় কী|তুমি কী)$/.test(value)) {
    return {
      answer: banglaScript
        ? 'আমি AgriBasket AI, কৃষি ব্যবসার বিক্রি, পণ্যের চাহিদা, ক্রয়, মজুত ও ডেলিভারি বিষয়ে সাহায্য করি।'
        : "I'm AgriBasket AI, an assistant for sales, product demand, procurement, inventory, and delivery operations.",
      language: banglaScript ? 'bn' : 'en'
    };
  }
  return null;
}


function configuredProviderModels(options = {}) {
  if (Array.isArray(options.providers)) {
    return options.providers.flatMap(provider => {
      if (!provider || !provider.apiKey || !provider.baseUrl || !Array.isArray(provider.models)) return [];
      return provider.models.filter(Boolean).map(model => ({ ...provider, model }));
    });
  }
  if (!options.apiKey || !Array.isArray(options.models)) return [];
  return options.models.filter(Boolean).map(model => ({
    name: 'OpenRouter',
    apiKey: options.apiKey,
    baseUrl: 'https://openrouter.ai/api/v1',
    model
  }));
}

function requestChatCompletion(provider, body, timeoutMs, title) {
  return fetch(provider.baseUrl + '/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: 'Bearer ' + provider.apiKey,
      'Content-Type': 'application/json',
      'X-Title': title
    },
    signal: AbortSignal.timeout(timeoutMs),
    body: JSON.stringify({ ...body, model: provider.model })
  });
}


async function classifyBusinessQuestion(text, options = {}) {
  const providers = configuredProviderModels(options);
  // The latest message decides the intent. Earlier turns are context only.
  if (providers.length === 0) return localIntent(text);
  const history = Array.isArray(options.history)
    ? options.history.filter(message => message && ['user', 'assistant'].includes(message.role)
      && typeof message.content === 'string').slice(-8)
      .map(message => ({ role: message.role, content: message.content.slice(0, 1000) }))
    : [];

  for (const provider of providers) {
    try {
      const response = await requestChatCompletion(provider, {
        temperature: 0,
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'system',
            content: `Classify the user's latest message using the conversation context. Choose one intent only: ${[...allowedIntents].join(', ')}. Use unknown for greetings, small talk, feelings, opinions, general knowledge, jokes, personal conversation, and anything that is not asking about AgriBasket sales, top products, demand forecasts, procurement, inventory risks, or delivery groups. Use the conversation context only to understand follow-up references. Do not force ordinary conversation into a business intent. Return JSON exactly as {"intent":"..."}; never answer the question.`
          },
          ...history,
          { role: 'user', content: text }
        ]
      }, options.timeoutMs || 9000, 'AgriBasket Business Assistant');
      if (!response.ok) {
        console.warn(provider.name + ' intent request failed with HTTP ' + response.status + '.');
        continue;
      }
      const result = await response.json();
      const content = result.choices && result.choices[0] && result.choices[0].message
        && result.choices[0].message.content;
      const parsed = JSON.parse(content);
      if (allowedIntents.has(parsed.intent)) return parsed.intent;
    } catch (error) {
      console.warn(provider.name + ' intent request failed: ' + error.name);
    }
  }
  return localIntent(text);
}

async function generateBusinessAnswer(question, intent, data, options = {}) {
  const providers = configuredProviderModels(options);
  if (!providers.length) return null;
  const bangla = /[\u0980-\u09FF]/.test(question);
  const facts = JSON.stringify({ intent, data });
  const history = Array.isArray(options.history) ? options.history
    .filter(message => message && ['user', 'assistant'].includes(message.role)
      && typeof message.content === 'string')
    .slice(-12)
    .map(message => ({ role: message.role, content: message.content.slice(0, 2000) })) : [];
  const messages = [
    { role: 'system', content: 'You are AgriBasket’s helpful operations assistant. Reply like a knowledgeable colleague: natural, clear, direct, and conversational. Use the user’s language; answer Bangla questions in Bangla. Use only supplied Firestore facts for business numbers, stock, sales, dates, and operational claims. Never invent missing values, physical stock, quality inspections, supplier details, or completed actions. If data is missing or marked demo/sample, say so plainly. Explain what figures mean and suggest one practical next step when useful. Do not mention internal intent labels or raw JSON.' },
    ...history,
    { role: 'user', content: question + '\n\nCurrent verified business context (the only source of business facts): ' + facts + '\nIf the question is unrelated to business data, answer normally without forcing this context into the reply. Reply naturally in ' + (bangla ? 'Bangla' : 'English') + '.' }
  ];
  for (const provider of providers) {
    try {
      const response = await requestChatCompletion(provider, {
        temperature: 0.45,
        max_tokens: 650,
        messages
      }, options.timeoutMs || 14000, 'AgriBasket Business Assistant');
      if (!response.ok) {
        console.warn(provider.name + ' business answer failed with HTTP ' + response.status + '.');
        continue;
      }
      const result = await response.json();
      const answer = result.choices && result.choices[0] && result.choices[0].message && result.choices[0].message.content;
      if (typeof answer === 'string' && answer.trim()) return answer.trim();
    } catch (error) {
      console.warn(provider.name + ' business answer failed: ' + error.name);
    }
  }
  return null;
}

async function generateConversationalAnswer(question, options = {}) {
  const providers = configuredProviderModels(options);
  if (!providers.length) return null;
  const history = Array.isArray(options.history)
    ? options.history
      .filter(message => message && ['user', 'assistant'].includes(message.role)
        && typeof message.content === 'string' && message.content.trim())
      .slice(-10)
      .map(message => ({ role: message.role, content: message.content.trim().slice(0, 1200) }))
    : [];
  const banglaScript = /[\u0980-\u09FF]/.test(question);
  const banglish = !banglaScript && /\b(ami|amar|tumi|tomar|tumar|kemon|ki|keno|valo|bhalo|acchi|achi|hobe|korbo|dhonnobad)\b/i.test(question);
  const languageInstruction = banglaScript
    ? 'Reply in natural, conversational Bangla using Bangla script.'
    : banglish
      ? 'Reply in natural Banglish using Romanized Bangla, matching the user.'
      : 'Reply in natural, conversational English.';
  const messages = [
    {
      role: 'system',
      content: 'You are AgriBasket AI, a friendly assistant for shoppers. Talk naturally and answer questions about the store catalogue using the supplied current catalogue context. When asked about products, categories, pack sizes, listed prices, or availability, use only matching items in that context. Prices are the store\'s currently listed prices, not live market quotes. No discount or offer is confirmed unless the context explicitly includes one; never invent a discount, promotion, market price, stock count, delivery promise, or completed action. If a product is absent, say you cannot find it in the current catalogue. If stock is unverified, say so. For anything outside the supplied catalogue, answer normally but be clear about limits. Handle everyday conversation and follow-ups naturally. Keep simple replies short; explain more when asked. Be honest that you are an AI. ' + languageInstruction
    },
    ...history,
    { role: 'user', content: question.trim().slice(0, 1000) + (Array.isArray(options.storeContext) && options.storeContext.length
      ? '\\n\\nCurrent public product catalogue (Firestore; use as the only source for store product facts): ' + JSON.stringify(options.storeContext.slice(0, 300))
      : '\\n\\nNo current product catalogue data was supplied. Do not guess product names, prices, or availability.') }
  ];
  for (const provider of providers) {
    try {
      const response = await requestChatCompletion(provider, {
        temperature: 0.65,
        max_tokens: 350,
        messages
      }, options.timeoutMs || 12000, 'AgriBasket AI');
      if (!response.ok) {
        console.warn(provider.name + ' conversation request failed with HTTP ' + response.status + '.');
        continue;
      }
      const result = await response.json();
      const answer = result.choices && result.choices[0] && result.choices[0].message
        && result.choices[0].message.content;
      if (typeof answer === 'string' && answer.trim()) return answer.trim();
    } catch (error) {
      console.warn(provider.name + ' conversation request failed: ' + error.name);
    }
  }
  return null;
}

function localConversationalFallback(question) {
  const value = normalizeConversationText(question);
  const bangla = /[\u0980-\u09FF]/.test(value);
  const banglish = !bangla && /\b(ami|amar|tumi|tomar|tumar|kemon|ki|keno|valo|bhalo|acchi|achi|hobe|korbo|dhonnobad)\b/i.test(value);

  // Handle basic arithmetic locally so a provider outage does not break simple questions.
  const math = value.match(/^(-?\d+(?:\.\d+)?)\s*([+*/-])\s*(-?\d+(?:\.\d+)?)\s*=?$/);
  if (math) {
    const left = Number(math[1]);
    const right = Number(math[3]);
    const result = math[2] === '+' ? left + right
      : math[2] === '-' ? left - right
        : math[2] === '*' ? left * right
          : right === 0 ? null : left / right;
    if (Number.isFinite(result)) return String(Number(result.toFixed(10)));
    if (right === 0 && math[2] === '/') return bangla ? 'শূন্য দিয়ে ভাগ করা যায় না।' : 'You cannot divide by zero.';
  }

  const canned = smallTalkReply(question);
  if (canned) return canned.answer;
  // Common Banglish greetings and casual check-ins should work even when the model is unavailable.
  if (/^(?:kire|ki re|are|oi|hey)$/.test(value)) return 'Ei to, achi! Bolo, ki khobor?';
  if (/^(?:ki obostha|ki obosta|ki obostha re|ki khobor|ki khbr|kemon achis|kemon acho|kmn acho)$/.test(value)) return 'Bhalo achi! Tomar ki khobor?';
  if (/^(?:কিরে|কি রে|ওই|এই যে|হেই)$/.test(value)) return 'এই তো, আছি! বলো, কী খবর?';
  if (/^(?:কী খবর|কি খবর|কেমন আছিস|কেমন আছো)$/.test(value)) return 'ভালো আছি! তোর কী খবর?';
  if (/^(?:কি করছিস|কী করছিস|কি করছো|কী করছো)$/.test(value)) return 'তোমার সঙ্গেই কথা বলছি! কী নিয়ে কথা বলবে?';
  if (/^(?:আচ্ছা|ঠিক আছে|বুঝলাম)$/.test(value)) return 'ঠিক আছে। আর কিছু জানতে চাইলে বলো।';
  if (/^(?:hey|yo|sup|what's up|whats up)$/.test(value)) return "Hey! I'm here. What's up?";

  // Keep the outage notice for messages that cannot be answered safely without the model.
  return null;
}

function conversationFallback(question) {
  const bangla = /[\u0980-\u09FF]/.test(question);
  const banglish = !bangla && /\b(ami|amar|tumi|tomar|tumar|kemon|ki|keno|valo|bhalo|acchi|achi|hobe|korbo|dhonnobad)\b/i.test(question);
  if (bangla) return 'আমি এখন স্বাভাবিক কথোপকথনের সেবা পেতে পারছি না। একটু পরে আবার চেষ্টা করবেন?';
  if (banglish) return 'Ekhon amar conversation service kaj korche na. Ektu pore abar try korben?';
  return "I'm having trouble reaching my conversation service right now. Please try again in a moment.";
}

module.exports = { configuredProviderModels, requestChatCompletion, classifyBusinessQuestion, generateBusinessAnswer, generateConversationalAnswer, conversationFallback, localConversationalFallback, isSimpleGreeting, localIntent, smallTalkReply };
