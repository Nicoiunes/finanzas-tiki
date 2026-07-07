import { getData } from './state.js';
import { SUBCATEGORIES } from './categories.js';

const MODEL = 'claude-sonnet-4-6';
const API_URL = 'https://api.anthropic.com/v1/messages';

const allSubcategories = [
  ...SUBCATEGORIES.life,
  ...SUBCATEGORIES.invest,
  ...SUBCATEGORIES.save
];

function buildTool() {
  return {
    name: 'extract_movement',
    description: 'Extrae los datos estructurados de un movimiento financiero descripto en lenguaje natural.',
    input_schema: {
      type: 'object',
      properties: {
        amount: { type: 'number', description: 'Monto del movimiento, siempre positivo.' },
        type: { type: 'string', enum: ['life', 'invest', 'save'], description: 'life = gasto de vida (disfrute), invest = inversión, save = ahorro hacia un objetivo.' },
        subcategory: { type: 'string', enum: allSubcategories, description: 'Subcategoría más adecuada según el tipo elegido.' },
        description: { type: 'string', description: 'Descripción breve y limpia del movimiento.' }
      },
      required: ['amount', 'type', 'subcategory', 'description']
    }
  };
}

export class AiError extends Error {}

export async function suggestMovement(text) {
  const apiKey = getData().settings.apiKey;
  if (!apiKey) throw new AiError('Configurá tu API key de Claude en Ajustes para usar la sugerencia automática.');

  let response;
  try {
    response = await fetch(API_URL, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true'
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 300,
        tools: [buildTool()],
        tool_choice: { type: 'tool', name: 'extract_movement' },
        messages: [{
          role: 'user',
          content: `Categorizá este movimiento financiero personal en pesos argentinos: "${text}"`
        }]
      })
    });
  } catch (err) {
    throw new AiError('No se pudo conectar con la API de Claude. Revisá tu conexión.');
  }

  if (!response.ok) {
    if (response.status === 401) throw new AiError('La API key no es válida. Revisala en Ajustes.');
    if (response.status === 429) throw new AiError('Se alcanzó el límite de uso de la API. Probá de nuevo en un rato.');
    throw new AiError('La API de Claude respondió con un error.');
  }

  const json = await response.json();
  const toolUse = (json.content || []).find((block) => block.type === 'tool_use');
  if (!toolUse || !toolUse.input) throw new AiError('No se pudo interpretar la respuesta de Claude.');

  const { amount, type, subcategory, description } = toolUse.input;
  if (typeof amount !== 'number' || amount <= 0) throw new AiError('Claude no pudo determinar un monto válido.');
  if (!['life', 'invest', 'save'].includes(type)) throw new AiError('Claude no pudo determinar la categoría.');

  return {
    amount: Math.abs(amount),
    type,
    subcategory: SUBCATEGORIES[type].includes(subcategory) ? subcategory : SUBCATEGORIES[type][SUBCATEGORIES[type].length - 1],
    description: description || ''
  };
}
