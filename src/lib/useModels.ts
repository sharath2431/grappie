// Free models (live from OpenRouter) + the server's default model. Shared by Setup, Coach and Lab.
import { useEffect, useState } from 'react';
import { apiFetch } from './api';
import { fetchFreeModels, type ModelOption } from './models';

export function useModels(initial = '') {
  const [models, setModels] = useState<ModelOption[]>([]);
  const [model, setModel] = useState(initial);
  useEffect(() => {
    Promise.all([
      fetchFreeModels().catch(() => []),
      apiFetch<{ defaultModel: string | null }>('/api/config').catch(() => ({ defaultModel: null })),
    ]).then(([list, config]) => {
      setModels(list);
      setModel((m) => m || config.defaultModel || list[0]?.id || '');
    });
  }, []);
  return { models, model, setModel };
}
