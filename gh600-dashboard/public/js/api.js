async function call(method, url, body) {
  const res = await fetch(url, {
    method,
    headers: body ? { 'content-type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(JSON.stringify(data.errors || data.error || res.status));
  return data;
}

export const getDashboard = () => call('GET', '/api/dashboard');
export const postDaily = (date, body) => call('POST', `/api/daily/${date}`, body);
export const getLessons = () => call('GET', '/api/lessons');
export const generateQuiz = body => call('POST', '/api/quiz/generate', body);
export const getQuizJob = id => call('GET', `/api/quiz/job/${id}`);
export const submitQuiz = body => call('POST', '/api/quiz/submit', body);
export const createWeakSpot = body => call('POST', '/api/weak-spots', body);
export const patchWeakSpot = (slug, body) => call('PATCH', `/api/weak-spots/${slug}`, body);
export const patchConfig = body => call('PATCH', '/api/config', body);
