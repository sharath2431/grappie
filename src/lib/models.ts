// The list of FREE text models, loaded live from OpenRouter (public list, no key needed).
export interface ModelOption {
  id: string;
  name: string;
}

// Models that gave good, reliable answers in our tests come first.
const PREFERRED = ['baidu/ernie-5.5-flash-preview:free', 'nvidia/nemotron-3-ultra-550b-a55b:free', 'google/gemma-4-31b-it:free'];

export function pickFreeTextModels(data: any[]): ModelOption[] {
  const free = data.filter(
    (m) =>
      m.pricing?.prompt === '0' &&
      m.pricing?.completion === '0' &&
      (m.architecture?.output_modalities ?? ['text']).includes('text') &&
      (m.architecture?.input_modalities ?? ['text']).includes('text') &&
      !/router|embed|lyria|music|audio|image/i.test(`${m.id} ${m.name}`),
  );
  const rank = (id: string) => {
    const i = PREFERRED.indexOf(id);
    return i < 0 ? PREFERRED.length : i;
  };
  return free
    .map((m) => ({ id: m.id as string, name: String(m.name ?? m.id) }))
    .sort((a, b) => rank(a.id) - rank(b.id) || a.name.localeCompare(b.name));
}

export async function fetchFreeModels(): Promise<ModelOption[]> {
  const res = await fetch('https://openrouter.ai/api/v1/models');
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const { data } = await res.json();
  return pickFreeTextModels(data);
}
