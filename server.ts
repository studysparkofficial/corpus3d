import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const app = express();
app.use(express.json({ limit: '1mb' }));

let aiClient: GoogleGenAI | null = null;
function getGeminiClient(): GoogleGenAI {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error('GEMINI_API_KEY is not configured in environment secrets.');
  }
  if (!aiClient) {
    aiClient = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return aiClient;
}

const partSchema = {
  type: Type.OBJECT,
  properties: {
    id: { type: Type.STRING, description: 'Unique slug id for this anatomical sub-part.' },
    name: { type: Type.STRING, description: 'Common anatomical name (e.g., Cochlear Spiral, Superior Semicircular Canal).' },
    latinName: { type: Type.STRING, description: 'Official Terminologia Anatomica Latin name.' },
    role: {
      type: Type.STRING,
      description: 'Hierarchy role: primary (main organ/bone body), secondary (attached structures/lobes), or accent (vessels/nerves/ligaments/details).',
    },
    description: { type: Type.STRING, description: 'Concise 1-2 sentence physiological function and structural note.' },
    tissueType: {
      type: Type.STRING,
      description:
        'Must be one of: myocardium, arterial, venous, cortical_bone, trabecular_bone, cartilage, neural, parenchyma, mucosa, tendon, muscle, cornea_glass, iris_pigment, enamel, bile_duct, lung_alveolar, adipose.',
    },
    colorOverride: {
      type: Type.STRING,
      description: 'Optional hex color string like #c94a58 if needed for anatomical accuracy.',
    },
    geometryType: {
      type: Type.STRING,
      description: 'Must be one of: lathe, tube, ellipsoid, extrude, capsule, torus, ring_stack.',
    },
    position: {
      type: Type.ARRAY,
      items: { type: Type.NUMBER },
      description: '3D coordinates [x, y, z] centered around origin [0, 0, 0] within [-2.2, 2.2].',
    },
    rotation: {
      type: Type.ARRAY,
      items: { type: Type.NUMBER },
      description: 'Euler rotation [rx, ry, rz] in radians.',
    },
    scale: {
      type: Type.ARRAY,
      items: { type: Type.NUMBER },
      description: 'Non-uniform scale [sx, sy, sz], typically between 0.2 and 2.2.',
    },
    explodeVector: {
      type: Type.ARRAY,
      items: { type: Type.NUMBER },
      description: 'Radial anatomical separation offset [ex, ey, ez] when Exploded View is activated (magnitudes 0.3 to 1.8).',
    },
    profilePoints: {
      type: Type.ARRAY,
      items: {
        type: Type.ARRAY,
        items: { type: Type.NUMBER },
      },
      description: 'Required for lathe: 5-10 [radius, y] pairs with radius >= 0.02 and y ascending from bottom to top.',
    },
    curvePoints: {
      type: Type.ARRAY,
      items: {
        type: Type.ARRAY,
        items: { type: Type.NUMBER },
      },
      description: 'Required for tube: 3-8 [x, y, z] 3D path points for blood vessels, nerves, ducts, canals, or arches.',
    },
    shapePoints: {
      type: Type.ARRAY,
      items: {
        type: Type.ARRAY,
        items: { type: Type.NUMBER },
      },
      description: 'Required for extrude: 5-10 [x, y] polygon outline points for flat bones, valves, wings, or processes.',
    },
    radius: { type: Type.NUMBER, description: 'Primary radius (0.04 to 1.4) for tube, capsule, torus, or ring_stack.' },
    radiusEnd: { type: Type.NUMBER, description: 'Optional tapered end radius for tube geometry.' },
    length: { type: Type.NUMBER, description: 'Length (0.3 to 3.0) for capsule or ring_stack.' },
    arc: { type: Type.NUMBER, description: 'Arc angle in radians (e.g., 3.14 for half-ring, 6.28 for full) for torus or ring_stack.' },
    depth: { type: Type.NUMBER, description: 'Extrusion thickness (0.05 to 0.8) for extrude geometry.' },
    repeatCount: { type: Type.NUMBER, description: 'Ring count (3 to 16) for ring_stack geometry.' },
    repeatSpacing: { type: Type.NUMBER, description: 'Spacing between rings (0.08 to 0.35) for ring_stack.' },
    organicNoise: { type: Type.NUMBER, description: 'Subtle vertex organic irregularity (0 to 0.25) for biological tissue.' },
    noiseFrequency: { type: Type.NUMBER, description: 'Surface fold frequency (2.0 to 12.0) for gyri, rugae, or muscle fibers.' },
    animationMode: {
      type: Type.STRING,
      description: 'Must be one of: none, heartbeat, breathe, vascular_pulse, neural_shimmer, peristalsis.',
    },
    translucentInNormalView: {
      type: Type.BOOLEAN,
      description: 'True only if part is a protective outer fluid/membrane like cornea, synovial capsule, or pericardium.',
    },
  },
  required: [
    'id',
    'name',
    'latinName',
    'role',
    'description',
    'tissueType',
    'geometryType',
    'position',
    'rotation',
    'scale',
    'explodeVector',
  ],
};

const anatomyBlueprintSchema = {
  type: Type.OBJECT,
  properties: {
    name: { type: Type.STRING, description: 'Clear title of the requested human anatomical structure.' },
    latinName: { type: Type.STRING, description: 'Official Latin anatomical name.' },
    system: {
      type: Type.STRING,
      description:
        'Must be one of: Cardiovascular, Nervous, Skeletal, Respiratory, Digestive, Sensory, Renal & Endocrine, Musculoskeletal, Custom.',
    },
    summary: { type: Type.STRING, description: 'Concise 2-sentence overview of anatomical structure and physiological role.' },
    dimensions: {
      type: Type.OBJECT,
      properties: {
        lengthCm: { type: Type.STRING, description: 'Typical adult dimension with units, e.g., "12.5 cm × 8.5 cm".' },
        massGrams: { type: Type.STRING, description: 'Typical adult mass with units, e.g., "280–340 g".' },
        vascularity: { type: Type.STRING, description: 'Primary blood supply summary, e.g., "Celiac trunk & splenic branches".' },
      },
      required: ['lengthCm', 'massGrams', 'vascularity'],
    },
    clinicalFacts: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Exactly 3 crisp educational facts with quantitative anatomical precision.',
    },
    defaultCameraDistance: {
      type: Type.NUMBER,
      description: 'Recommended camera orbit distance (typically 4.5 to 6.8) so the full assembly fits nicely.',
    },
    parts: {
      type: Type.ARRAY,
      items: partSchema,
      description:
        '6 to 11 composite anatomical sub-parts spanning primary silhouette, secondary attached structures, and accent vessels/nerves/details.',
    },
  },
  required: ['name', 'latinName', 'system', 'summary', 'dimensions', 'clinicalFacts', 'defaultCameraDistance', 'parts'],
};

const SYSTEM_INSTRUCTION = `You are a master medical illustrator and computational 3D anatomical sculptor.
Your task is to translate ANY human anatomical prompt into a medically accurate, visually recognizable, composite 3D procedural geometry blueprint centered at the origin [0, 0, 0].

CRITICAL SCULPTING RULES:
1. Never use a single blob! Assemble 6 to 11 distinct anatomical sub-parts across three scales:
   - 1-3 primary parts (main body, core bone, primary organ lobes using lathe, ellipsoid with organicNoise, or extrude)
   - 2-4 secondary parts (chambers, arches, attached cartilage, ducts, articular surfaces)
   - 2-5 accent parts (arteries, veins, nerve roots, ligaments, valves, rings using tube, torus, or ring_stack)
2. Keep the entire specimen bounding radius roughly within [-1.8, 1.8] on X, Y, and Z so it fills a studio camera at distance 5.2 cleanly.
3. Make parts physically connect and nest realistically! For example:
   - Blood vessels (tube) should wrap tightly along or enter the organ surface, not float disconnectedly.
   - Use 'lathe' for hollow/cupped/tapered shapes (vessels, chambers, bones, sockets, ear canal, uterus, bladder).
   - Use 'tube' with 4-7 smooth 3D curvePoints for arteries, veins, nerves, semicircular canals, bronchial branches, ureters, tendons, and coiled structures (like cochlea or intestines).
   - Use 'extrude' for flat/bladed bones (scapula, sternum, pelvic wing, menisci, thyroid cartilage).
   - Use 'ring_stack' for segmented repeating structures (vertebrae stacks, tracheal C-rings, rib cages, phalanges).
4. Set meaningful 'explodeVector' values pointing radially outward along the true anatomical disassembly axis so sliding Explode View reveals internal structures cleanly.
5. Assign accurate 'tissueType' values so PBR roughness, clearcoat, and color look genuinely biological.
6. If the prompt is not a human body part or anatomical structure, still interpret the closest valid human anatomical structure or return a clear error message if completely nonsensical.`;

app.post('/api/anatomy/generate', async (req, res) => {
  try {
    const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
    if (!prompt || prompt.length < 2) {
      res.status(400).json({ error: 'Please enter a human anatomical part or structure to render in 3D.' });
      return;
    }
    if (prompt.length > 240) {
      res.status(400).json({ error: 'Prompt is too long. Please keep anatomical prompts under 240 characters.' });
      return;
    }

    const ai = getGeminiClient();
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Generate a detailed composite 3D procedural anatomical blueprint for the human body part: "${prompt}". Make sure every sub-part uses realistic coordinates so the silhouette is unmistakably recognizable from anterior, lateral, and superior views.`,
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
        responseMimeType: 'application/json',
        responseSchema: anatomyBlueprintSchema,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    });

    const rawText = (response.text ?? '').trim();
    if (!rawText) {
      res.status(502).json({ error: 'Empty response from anatomical synthesis service.' });
      return;
    }

    const parsed = JSON.parse(rawText);
    if (!parsed || !Array.isArray(parsed.parts) || parsed.parts.length === 0) {
      res.status(502).json({ error: 'Failed to synthesize valid 3D anatomical sub-parts.' });
      return;
    }

    const specimen = {
      ...parsed,
      id: `prompt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      source: 'prompt',
      promptText: prompt,
      createdAt: Date.now(),
    };

    res.json({ specimen });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unexpected server error while generating 3D anatomy.';
    console.error('Anatomy generation error:', message);
    res.status(500).json({ error: message });
  }
});

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Corpus 3D server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
