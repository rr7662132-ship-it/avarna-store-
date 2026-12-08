import { Product } from '../types';

export type WateringLevel = 'low' | 'moderate' | 'high';
export type SoilType = 'sandy-gritty' | 'loamy-well-draining' | 'peat-moisture' | 'bark-hydro';
export type MaintenanceLevel = 'easy' | 'moderate' | 'expert';

export interface FloraCriteria {
  light?: 'low' | 'bright-indirect' | 'direct' | 'bathroom' | 'desk';
  experience?: 'beginner' | 'moderate' | 'expert';
  maintenance?: MaintenanceLevel;
  watering?: WateringLevel;
  soil?: SoilType;
  petFriendly?: boolean;
  airPurifying?: boolean;
  flowering?: boolean;
  succulent?: boolean;
  luck?: boolean;
  fragrant?: boolean;
  hanging?: boolean;
  compact?: boolean;
  statement?: boolean;
  outdoor?: boolean;
  indoor?: boolean;
  budgetMax?: number;
  budgetMin?: number;
  accessory?: boolean;
}

export interface RecommendedPlant {
  product: Product;
  score: number;
  reasons: string[];
  explanation: string;
}

export interface FloraConversationState {
  lastCriteria?: FloraCriteria;
  lastPlantId?: string;
  lastSuggestedIds?: string[];
  lastTopic?: 'recommend' | 'care' | 'symptom' | 'general';
}

export interface FloraResponse {
  text: string;
  suggestedProducts?: Array<{
    product: Product;
    score?: number;
    reasons: string[];
    explanation?: string;
  }>;
  quickReplies?: string[];
  nextState: FloraConversationState;
}

export interface ClinicSymptom {
  id: string;
  label: string;
  icon: string;
  shortDesc: string;
  diagnosis: string;
  severity: 'mild' | 'moderate' | 'critical';
  rootCause: string;
  remedySteps: string[];
  wateringAdvice: string;
  lightAdvice: string;
  accessoryIds: string[];
}

export type PlantCareGroup =
  | 'succulent-drought'
  | 'water-hydro'
  | 'epiphyte-orchid'
  | 'humidity-fern'
  | 'sun-bloomer'
  | 'foliage-tropical';

/* ------------------------------------------------------------------ */
/*  Botanical Classification & Attribute Helpers                       */
/* ------------------------------------------------------------------ */

export function isPlantProduct(product: Product): boolean {
  if (product.category === 'pots-accessories') return false;
  const n = product.name.toLowerCase();
  if (
    n.includes('pot') ||
    n.includes('planter') ||
    n.includes('hanger') ||
    n.includes('tool') ||
    n.includes('potting mix')
  ) {
    return false;
  }
  return true;
}

export function isDirectSunlight(sunlight?: string): boolean {
  if (!sunlight) return false;
  return /\bdirect\b/i.test(sunlight);
}

export function isLowLight(sunlight?: string): boolean {
  if (!sunlight) return false;
  return /\b(low|shade)\b/i.test(sunlight);
}

export function isIndirectLight(sunlight?: string): boolean {
  if (!sunlight) return false;
  return /\bindirect\b/i.test(sunlight);
}

export function getPlantCareGroup(product: Product): PlantCareGroup {
  const id = product.id.toLowerCase();
  const name = product.name.toLowerCase();
  const cat = product.category.toLowerCase();

  if (name.includes('lucky bamboo') || (id.includes('lucky-bamboo') && !name.includes('palm'))) {
    return 'water-hydro';
  }
  if (name.includes('orchid') || (id.includes('orchid') && !name.includes('jasmine'))) {
    return 'epiphyte-orchid';
  }
  if (
    cat === 'succulents' ||
    name.includes('cactus') ||
    name.includes('aloe') ||
    name.includes('jade') ||
    name.includes('echeveria') ||
    name.includes('string of pearls') ||
    name.includes('snake plant') ||
    name.includes('sansevieria') ||
    name.includes('zz plant') ||
    name.includes('zamioculcas')
  ) {
    return 'succulent-drought';
  }
  if (
    name.includes('fern') ||
    name.includes('peace lily') ||
    name.includes('anthurium') ||
    name.includes('areca palm') ||
    name.includes('bamboo palm') ||
    name.includes('english ivy') ||
    name.includes('calathea') ||
    name.includes('terrarium')
  ) {
    return 'humidity-fern';
  }
  if (
    cat === 'outdoor' ||
    isDirectSunlight(product.sunlight) ||
    name.includes('bougainvillea') ||
    name.includes('hibiscus') ||
    name.includes('jasmine') ||
    name.includes('mogra') ||
    name.includes('parijat') ||
    name.includes('marigold') ||
    name.includes('allamanda') ||
    name.includes('tulsi') ||
    name.includes('curry')
  ) {
    return 'sun-bloomer';
  }
  return 'foliage-tropical';
}

export function getPlantWateringLevel(product: Product): WateringLevel {
  const w = (product.watering || '').toLowerCase();
  const group = getPlantCareGroup(product);
  const name = product.name.toLowerCase();

  if (
    w.includes('2-3 weeks') ||
    w.includes('once a month') ||
    w.includes('sparingly') ||
    w.includes('drought') ||
    w.includes('soak and dry') ||
    w.includes('dry completely') ||
    w.includes('infrequently') ||
    w.includes('shrivel') ||
    name.includes('bougainvillea') ||
    group === 'succulent-drought'
  ) {
    return 'low';
  }

  if (
    w.includes('daily') ||
    w.includes('2-3 times') ||
    w.includes('consistently moist') ||
    w.includes('evenly moist') ||
    w.includes('keep soil moist') ||
    w.includes('mist daily') ||
    name.includes('hibiscus') ||
    name.includes('fern') ||
    name.includes('peace lily') ||
    name.includes('areca palm') ||
    name.includes('african violet') ||
    name.includes('tulsi')
  ) {
    return 'high';
  }

  return 'moderate';
}

export function getPlantSoilTypes(product: Product): SoilType[] {
  const group = getPlantCareGroup(product);
  const name = product.name.toLowerCase();

  if (group === 'epiphyte-orchid' || group === 'water-hydro') {
    return ['bark-hydro'];
  }
  if (group === 'succulent-drought') {
    if (name.includes('snake') || name.includes('zz') || name.includes('zamioculcas')) {
      return ['sandy-gritty', 'loamy-well-draining'];
    }
    return ['sandy-gritty'];
  }
  if (group === 'humidity-fern') {
    if (name.includes('areca') || name.includes('bamboo palm')) {
      return ['peat-moisture', 'loamy-well-draining'];
    }
    return ['peat-moisture'];
  }
  if (name.includes('african violet') || name.includes('hibiscus') || name.includes('tulsi')) {
    return ['loamy-well-draining', 'peat-moisture'];
  }
  return ['loamy-well-draining'];
}

export function getSoilDisplayLabel(soil: SoilType): string {
  switch (soil) {
    case 'sandy-gritty':
      return 'Sandy / Gritty Mix';
    case 'loamy-well-draining':
      return 'Well-Draining Loamy Mix';
    case 'peat-moisture':
      return 'Moisture-Retentive Cocopeat';
    case 'bark-hydro':
      return 'Chunky Bark / Hydro';
  }
}

export function isOutdoorSuitable(product: Product): boolean {
  const name = product.name.toLowerCase();
  if (product.category === 'outdoor' || isDirectSunlight(product.sunlight)) return true;
  return (
    name.includes('bougainvillea') ||
    name.includes('hibiscus') ||
    name.includes('jasmine') ||
    name.includes('mogra') ||
    name.includes('parijat') ||
    name.includes('tulsi') ||
    name.includes('curry') ||
    name.includes('marigold') ||
    name.includes('allamanda') ||
    name.includes('echeveria') ||
    name.includes('cactus') ||
    name.includes('jade') ||
    name.includes('aloe') ||
    name.includes('croton')
  );
}

export function isIndoorSuitable(product: Product): boolean {
  const name = product.name.toLowerCase();
  if (
    name.includes('bougainvillea') ||
    name.includes('hibiscus') ||
    name.includes('jasmine') ||
    name.includes('mogra') ||
    name.includes('parijat') ||
    name.includes('tulsi') ||
    name.includes('curry') ||
    name.includes('marigold') ||
    name.includes('allamanda')
  ) {
    return false;
  }
  if (product.category === 'outdoor') return false;
  return true;
}

export function isCompactPlant(product: Product): boolean {
  const name = product.name.toLowerCase();
  const size = (product.size || '').toLowerCase();
  if (size.includes('large')) return false;
  if (
    name.includes('fiddle leaf') ||
    name.includes('areca palm') ||
    name.includes('monstera') ||
    name.includes('bamboo palm') ||
    name.includes('bougainvillea') ||
    name.includes('hibiscus')
  ) {
    return false;
  }
  return (
    size.includes('small') ||
    product.category === 'succulents' ||
    name.includes('jade') ||
    name.includes('lucky bamboo') ||
    name.includes('snake') ||
    name.includes('zz') ||
    name.includes('african violet') ||
    name.includes('spider') ||
    name.includes('pothos') ||
    name.includes('money plant') ||
    name.includes('aloe') ||
    name.includes('echeveria') ||
    name.includes('string of pearls') ||
    name.includes('terrarium') ||
    name.includes('aglaonema') ||
    name.includes('chinese evergreen')
  );
}

export function isBloomingPlant(product: Product): boolean {
  const name = product.name.toLowerCase();
  const tags = (product.tags || []).map((t) => t.toLowerCase());
  return (
    product.category === 'flowering' ||
    tags.some((t) => t.includes('flower') || t.includes('bloom')) ||
    name.includes('bougainvillea') ||
    name.includes('hibiscus') ||
    name.includes('jasmine') ||
    name.includes('mogra') ||
    name.includes('parijat') ||
    name.includes('marigold') ||
    name.includes('peace lily') ||
    name.includes('orchid') ||
    name.includes('anthurium') ||
    name.includes('african violet') ||
    name.includes('allamanda')
  );
}

/* ------------------------------------------------------------------ */
/*  Alias & Plant Entity Matching                                      */
/* ------------------------------------------------------------------ */

const PLANT_ALIASES: Record<string, string[]> = {
  'monstera-deliciosa': ['monstera', 'swiss cheese'],
  'fiddle-leaf-fig': ['fiddle leaf', 'fiddle fig', 'lyrata'],
  'pothos-money-plant': ['pothos', 'money plant', 'devils ivy', "devil's ivy"],
  'rubber-plant': ['rubber plant', 'rubber tree', 'ficus elastica'],
  'zz-plant': ['zz plant', 'zz', 'zamioculcas'],
  bougainvillea: ['bougainvillea', 'paper flower'],
  hibiscus: ['hibiscus', 'gudhal', 'shoe flower'],
  jasmine: ['jasmine', 'mogra'],
  'tulsi-holy-basil': ['tulsi', 'holy basil'],
  'curry-leaf-plant': ['curry leaf', 'curry plant', 'kadi patta', 'kari patta'],
  'peace-lily': ['peace lily', 'spathiphyllum'],
  'orchid-phalaenopsis': ['orchid', 'phalaenopsis'],
  anthurium: ['anthurium', 'flamingo flower'],
  'african-violet': ['african violet', 'saintpaulia'],
  marigold: ['marigold', 'genda'],
  echeveria: ['echeveria', 'rosette succulent'],
  'aloe-vera': ['aloe vera', 'aloe'],
  'jade-plant': ['jade plant', 'jade', 'crassula'],
  'string-of-pearls': ['string of pearls', 'pearls plant', 'senecio'],
  'barrel-cactus': ['barrel cactus', 'cactus', 'cacti'],
  'snake-plant': ['snake plant', 'sansevieria', 'mother in law', "mother-in-law"],
  'spider-plant': ['spider plant', 'chlorophytum'],
  'boston-fern': ['boston fern', 'fern'],
  'areca-palm': ['areca palm', 'areca'],
  'english-ivy': ['english ivy', 'ivy'],
  'bamboo-palm': ['bamboo palm', 'parlor palm', 'chamaedorea'],
  'lucky-bamboo': ['lucky bamboo', 'bamboo'],
  philodendron: ['philodendron', 'heartleaf'],
  'chinese-evergreen': ['chinese evergreen', 'aglaonema'],
  'cast-iron-plant': ['cast iron', 'aspidistra'],
  'ceramic-planter-set': ['ceramic planter', 'ceramic pot'],
  'terracotta-pot': ['terracotta', 'clay pot'],
  'macrame-plant-hanger': ['macrame', 'plant hanger', 'hanging rope'],
  'garden-tool-set': ['tool set', 'garden tools', 'trowel', 'pruner'],
  'organic-potting-mix': ['potting mix', 'soil', 'compost'],
  'self-watering-pot': ['self watering', 'self-watering'],
};

export function findMentionedProducts(query: string, products: Product[]): Product[] {
  const q = query.toLowerCase();
  const matched: Product[] = [];

  for (const product of products) {
    const cleanName = product.name.toLowerCase().replace(/\s*\([^)]*\)/g, '').trim();
    const aliases = PLANT_ALIASES[product.id] || [];
    const hitByName = cleanName.length > 2 && q.includes(cleanName);
    const hitByAlias = aliases.some((alias) => {
      const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      return new RegExp(`\\b${escaped}\\b`, 'i').test(q);
    });
    if (hitByName || hitByAlias) {
      matched.push(product);
    }
  }
  return matched;
}

/* ------------------------------------------------------------------ */
/*  Shared Recommendation Scoring Engine                               */
/* ------------------------------------------------------------------ */

function getMaintenanceScoreLevel(criteria: FloraCriteria): MaintenanceLevel | undefined {
  if (criteria.maintenance) return criteria.maintenance;
  if (criteria.experience === 'beginner') return 'easy';
  if (criteria.experience === 'moderate') return 'moderate';
  if (criteria.experience === 'expert') return 'expert';
  return undefined;
}

export function scoreAndRecommendPlants(
  products: Product[],
  criteria: FloraCriteria,
  limit = 4
): RecommendedPlant[] {
  const pool = products.filter((p) => {
    if (criteria.accessory) return p.category === 'pots-accessories';
    return isPlantProduct(p);
  });

  if (pool.length === 0) return [];

  const reqMaintenance = getMaintenanceScoreLevel(criteria);

  // Strict hard eligibility filter — avoid ALL unsuitable plants!
  const eligible = pool.filter((product) => {
    const sun = product.sunlight || '';
    const group = getPlantCareGroup(product);
    const wateringLevel = getPlantWateringLevel(product);
    const soils = getPlantSoilTypes(product);

    // 1. Pet safety (hard exclusion when required)
    if (criteria.petFriendly && product.petFriendly !== true) {
      return false;
    }

    // 2. Budget bounds
    if (criteria.budgetMax !== undefined && product.price > criteria.budgetMax) {
      return false;
    }
    if (criteria.budgetMin !== undefined && product.price < criteria.budgetMin) {
      return false;
    }

    // 3. Indoor / Outdoor conditions
    if (criteria.outdoor && !criteria.indoor) {
      if (!isOutdoorSuitable(product)) return false;
    }
    if (criteria.indoor && !criteria.outdoor) {
      if (!isIndoorSuitable(product)) return false;
    }

    // 4. Sunlight suitability (word-safe, never recommend shade plants for direct sun or cacti for dark corners)
    if (criteria.light === 'low') {
      if (isDirectSunlight(sun)) return false;
      if (product.category === 'succulents') return false;
      if (!isLowLight(sun) && !(isIndirectLight(sun) && !sun.toLowerCase().includes('bright'))) {
        return false;
      }
    } else if (criteria.light === 'bright-indirect') {
      if (isDirectSunlight(sun) && !['echeveria', 'aloe-vera', 'jade-plant'].includes(product.id)) {
        return false;
      }
      if (product.category === 'outdoor') return false;
    } else if (criteria.light === 'direct') {
      if (!isDirectSunlight(sun) && !['aloe-vera', 'jade-plant'].includes(product.id)) {
        return false;
      }
    } else if (criteria.light === 'bathroom') {
      if (group === 'succulent-drought' || isDirectSunlight(sun) || product.category === 'outdoor') {
        return false;
      }
      if (group !== 'humidity-fern' && group !== 'foliage-tropical') {
        return false;
      }
    } else if (criteria.light === 'desk') {
      if (!isCompactPlant(product) || product.category === 'outdoor') {
        return false;
      }
      if (isDirectSunlight(sun) && product.category !== 'succulents') {
        return false;
      }
    }

    // 5. Watering needs (prevent rot/drought mismatches!)
    if (criteria.watering === 'low' && wateringLevel !== 'low') {
      return false;
    }
    if (criteria.watering === 'moderate' && wateringLevel !== 'moderate') {
      return false;
    }
    if (criteria.watering === 'high' && wateringLevel !== 'high') {
      return false;
    }

    // 6. Soil type suitability
    if (criteria.soil && !soils.includes(criteria.soil)) {
      return false;
    }

    // 7. Maintenance / Difficulty level
    if (reqMaintenance === 'easy' && product.difficulty !== 'Easy') {
      return false;
    }
    if (reqMaintenance === 'moderate' && product.difficulty === 'Expert') {
      return false;
    }
    if (reqMaintenance === 'expert' && product.difficulty === 'Easy') {
      return false;
    }

    // 8. Explicit category/goal requirements
    if (criteria.flowering && !isBloomingPlant(product)) {
      return false;
    }
    if (criteria.airPurifying && !product.airPurifying && product.category !== 'air-purifying') {
      return false;
    }
    if (criteria.succulent && product.category !== 'succulents' && group !== 'succulent-drought') {
      return false;
    }

    return true;
  });

  if (eligible.length === 0) return [];

  const scored: RecommendedPlant[] = eligible.map((product) => {
    let score = 58;
    const reasons: string[] = [];
    const explanationParts: string[] = [];
    const sun = product.sunlight || '';
    const n = product.name.toLowerCase();
    const desc = (product.description || '').toLowerCase();
    const tags = (product.tags || []).map((t) => t.toLowerCase());
    const group = getPlantCareGroup(product);
    const wateringLevel = getPlantWateringLevel(product);
    const soils = getPlantSoilTypes(product);

    if (product.inStock) {
      score += 5;
    } else {
      score -= 18;
    }

    // 1. Indoor / Outdoor + Sunlight match
    if (criteria.light === 'low') {
      if (isLowLight(sun)) {
        score += 16;
        reasons.push(`True ${sun.toLowerCase()} tolerance`);
        explanationParts.push(`thrives naturally in low-light indoor corners`);
      } else {
        score += 8;
        reasons.push(`Adapts well to indirect low light`);
        explanationParts.push(`handles shaded indoor light comfortably`);
      }
    } else if (criteria.light === 'bright-indirect') {
      if (sun.toLowerCase().includes('bright') && isIndirectLight(sun)) {
        score += 16;
        reasons.push('Loves bright filtered sun');
        explanationParts.push(`flourishes in bright, indirect window light`);
      } else if (isIndirectLight(sun)) {
        score += 11;
        reasons.push('Thrives in indirect indoor light');
        explanationParts.push(`grows steadily in indirect indoor light`);
      } else {
        score += 7;
        reasons.push(`Adaptable (${sun})`);
        explanationParts.push(`adapts smoothly to indoor indirect light`);
      }
    } else if (criteria.light === 'direct') {
      if (isDirectSunlight(sun)) {
        score += 16;
        reasons.push('Thrives in direct sunlight');
        explanationParts.push(`loves warm, direct outdoor sunlight`);
      } else {
        score += 6;
        reasons.push('Sun-tolerant succulent');
        explanationParts.push(`handles sunny spots well once acclimated`);
      }
    } else if (criteria.light === 'bathroom') {
      if (group === 'humidity-fern') {
        score += 16;
        reasons.push('Loves high humidity');
        explanationParts.push(`thrives in steamy, humid spaces`);
      } else {
        score += 8;
        reasons.push('Humidity friendly');
        explanationParts.push(`enjoys warm ambient humidity`);
      }
    } else if (criteria.light === 'desk') {
      score += 13;
      reasons.push('Compact desk-friendly size');
      explanationParts.push(`stays compact for desks and shelves`);
    } else if (criteria.outdoor && !criteria.indoor) {
      score += 10;
      reasons.push('Ideal for outdoors');
      explanationParts.push(`well suited for outdoor balconies and gardens`);
    } else if (criteria.indoor && !criteria.outdoor) {
      score += 10;
      reasons.push('Indoor friendly');
      explanationParts.push(`well suited for indoor living spaces`);
    }

    // 2. Watering match
    const waterSummary =
      wateringLevel === 'low'
        ? 'infrequent watering (every 2–3 wks)'
        : wateringLevel === 'high'
        ? 'regular moist watering'
        : 'moderate weekly watering';

    if (criteria.watering) {
      score += 9;
      reasons.push(`Watering: ${wateringLevel === 'low' ? 'Low / Drought-tolerant' : wateringLevel === 'high' ? 'Frequent / Moist' : 'Moderate / Weekly'}`);
      explanationParts.push(`matches your ${waterSummary} routine`);
    } else {
      explanationParts.push(`needs ${waterSummary}`);
    }

    // 3. Soil type match
    const primarySoilLabel = getSoilDisplayLabel(
      criteria.soil && soils.includes(criteria.soil) ? criteria.soil : soils[0]
    );
    if (criteria.soil) {
      score += soils[0] === criteria.soil ? 10 : 6;
      reasons.push(primarySoilLabel);
      explanationParts.push(`prefers ${primarySoilLabel.toLowerCase()}`);
    } else {
      explanationParts.push(`best grown in ${primarySoilLabel.toLowerCase()}`);
    }

    // 4. Maintenance / Experience
    if (reqMaintenance === 'easy') {
      score += 6;
      reasons.push('Easy maintenance');
    } else if (reqMaintenance === 'moderate') {
      score += product.difficulty === 'Moderate' ? 9 : 4;
      reasons.push(`${product.difficulty} care`);
    } else if (reqMaintenance === 'expert') {
      score += 9;
      reasons.push(`${product.difficulty} hands-on care`);
    }

    // 5. Pet safety & goals
    if (criteria.petFriendly) {
      score += 5;
      reasons.push('100% Pet-Safe');
      explanationParts.push('is non-toxic for pets');
    }
    if (criteria.airPurifying) {
      score += 6;
      reasons.push('Air-purifying');
    }
    if (criteria.flowering) {
      score += 6;
      reasons.push('Decorative blooms');
    }
    if (criteria.luck) {
      const isLucky =
        n.includes('money') ||
        n.includes('jade') ||
        n.includes('bamboo') ||
        n.includes('tulsi') ||
        n.includes('peace lily') ||
        tags.some((t) => t.includes('luck') || t.includes('vastu') || t.includes('feng'));
      if (isLucky) {
        score += 12;
        reasons.push('Lucky / Vastu');
        explanationParts.push('popular for positive Vastu & good luck');
      } else {
        score -= 10;
      }
    }
    if (criteria.fragrant) {
      const isFragrant =
        ['jasmine', 'tulsi-holy-basil', 'curry-leaf-plant', 'marigold'].includes(product.id) ||
        desc.includes('fragrant') ||
        desc.includes('aromatic');
      if (isFragrant) {
        score += 12;
        reasons.push('Naturally fragrant');
      } else {
        score -= 12;
      }
    }
    if (criteria.hanging) {
      const isTrailing =
        ['pothos-money-plant', 'string-of-pearls', 'english-ivy', 'spider-plant', 'philodendron'].includes(
          product.id
        ) ||
        desc.includes('trail') ||
        desc.includes('cascad') ||
        desc.includes('hang');
      if (isTrailing) {
        score += 12;
        reasons.push('Trailing vines');
      } else {
        score -= 10;
      }
    }
    if (criteria.statement) {
      const isTall =
        product.size?.toLowerCase().includes('large') ||
        ['monstera-deliciosa', 'fiddle-leaf-fig', 'areca-palm', 'rubber-plant', 'bamboo-palm'].includes(
          product.id
        );
      if (isTall) {
        score += 10;
        reasons.push('Statement foliage');
      } else {
        score -= 6;
      }
    }

    if (criteria.budgetMax !== undefined) {
      reasons.unshift(`₹${product.price} (within budget)`);
    }

    // Small rating tie-breaker
    score += ((product.rating || 4.5) - 4.0) * 4;

    const normalizedScore = Math.min(99, Math.max(70, Math.round(score)));
    const uniqueParts = Array.from(new Set(explanationParts));
    const rawExplanation = uniqueParts.join(', ');
    const explanation =
      (rawExplanation.charAt(0).toUpperCase() + rawExplanation.slice(1) + '.').replace(/,\s*([^,]+)$/, ' and $1');

    return {
      product,
      score: normalizedScore,
      reasons: Array.from(new Set(reasons)).slice(0, 3),
      explanation,
    };
  });

  return scored
    .sort((a, b) => b.score - a.score || (b.product.rating || 0) - (a.product.rating || 0))
    .slice(0, limit);
}

/* ------------------------------------------------------------------ */
/*  Symptom Clinic Data & Plant-Aware Prescription Customizer          */
/* ------------------------------------------------------------------ */

export const CLINIC_SYMPTOMS: ClinicSymptom[] = [
  {
    id: 'yellow-leaves',
    label: 'Yellowing Leaves',
    icon: '🍂',
    shortDesc: 'Lower or older leaves turning pale yellow, soft, or translucent',
    diagnosis: 'Overwatering, Poor Drainage, or Nitrogen Deficiency',
    severity: 'moderate',
    rootCause:
      'Excess moisture around the roots blocks oxygen uptake (causing root suffocation), or prolonged lack of nutrients drains chlorophyll from older leaves.',
    remedySteps: [
      'Check the soil 2 inches deep with your finger before watering—never water wet soil.',
      'Ensure drainage holes are completely unblocked and empty any standing water in the saucer.',
      'Snip away fully yellow leaves cleanly at the base with sterilized scissors.',
      'Aerate compacted soil gently with a wooden skewer so air reaches the root zone.',
    ],
    wateringAdvice: 'Wait until the top 1.5–2 inches of soil feel completely dry before watering again.',
    lightAdvice: 'Move to bright, filtered natural light so the plant uses moisture efficiently.',
    accessoryIds: ['organic-potting-mix', 'terracotta-pot', 'garden-tool-set'],
  },
  {
    id: 'brown-tips',
    label: 'Crispy Brown Tips & Edges',
    icon: '🪵',
    shortDesc: 'Leaf tips or edges turning dry, brown, and papery',
    diagnosis: 'Low Humidity, Tap Water Mineral Salts, or Sun Scorch',
    severity: 'mild',
    rootCause:
      'Dry AC/heater air pulls moisture from leaf tips faster than roots replenish it, or dissolved chlorine/fluoride in tap water accumulates at leaf margins.',
    remedySteps: [
      'Switch to filtered/RO water or let tap water sit open overnight before watering.',
      'Place the pot over a tray of wet pebbles (keeping the pot bottom above the water line) to boost humidity.',
      'Move away from direct AC blasts or harsh midday glass-window glare.',
      'Trim only the dead brown edge cleanly following the leaf shape.',
    ],
    wateringAdvice: 'Keep moisture steady without swinging between bone-dry neglect and soggy soil.',
    lightAdvice: 'Provide bright indirect light; shield delicate leaves from harsh afternoon sun.',
    accessoryIds: ['self-watering-pot', 'organic-potting-mix'],
  },
  {
    id: 'drooping',
    label: 'Drooping & Limp Stems',
    icon: '🥀',
    shortDesc: 'Leaves and stems look wilted, curled, or collapsed',
    diagnosis: 'Severe Underwatering (Dry Soil) OR Early Root Suffocation',
    severity: 'moderate',
    rootCause:
      'Both dehydrated roots and rotting soggy roots fail to pump water upward—so checking soil moisture first is critical before adding more water!',
    remedySteps: [
      'Do the Finger Test first: push your finger 2 inches into the soil.',
      'If bone dry & pulling away from pot edges: soak the pot in a basin of water for 20 minutes (bottom watering), then drain.',
      'If soil is already wet & soggy: DO NOT water! Drain excess water, aerate soil, and inspect roots for rot.',
      'Keep in calm, gentle indirect light for 24–48 hours while leaves recover stiffness.',
    ],
    wateringAdvice: 'Never water a drooping plant blindly—hydrate only if the soil 2 inches down is dry.',
    lightAdvice: 'Keep in gentle indirect light while recovering; avoid hot midday sun.',
    accessoryIds: ['self-watering-pot', 'terracotta-pot'],
  },
  {
    id: 'pests',
    label: 'Sticky Residue / Webbing / Bugs',
    icon: '🕸️',
    shortDesc: 'Fine webs, white cottony fuzz, tiny black flies, or sticky leaves',
    diagnosis: 'Mealybugs, Spider Mites, Aphids, or Fungus Gnats',
    severity: 'moderate',
    rootCause:
      'Stagnant indoor air, warm dry foliage (mites/mealybugs), or continually soggy topsoil (fungus gnats) allow sap-sucking pests to multiply.',
    remedySteps: [
      'Isolate the plant immediately away from your other healthy houseplants.',
      'Wipe stems and leaf undersides with a cotton swab dipped in 70% rubbing alcohol (kills mealybugs on contact).',
      'Rinse leaves thoroughly under lukewarm running water to dislodge spider mites and aphids.',
      'Spray Neem Oil + a drop of mild liquid soap across both sides of leaves every 5–7 days for 3 weeks.',
    ],
    wateringAdvice: 'Keep topsoil drier between waterings if you see tiny black fungus gnats flying.',
    lightAdvice: 'Place in bright indirect light with good airflow (gentle fan or open window nearby).',
    accessoryIds: ['garden-tool-set', 'organic-potting-mix'],
  },
  {
    id: 'root-rot',
    label: 'Black Mushy Stems & Foul Odor',
    icon: '⬛',
    shortDesc: 'Stem base turns black/soft, soil smells sour or swampy',
    diagnosis: 'Root & Crown Rot Fungal Infection',
    severity: 'critical',
    rootCause:
      'Waterlogged, airless soil breeds anaerobic fungi that rot roots from the bottom up, preventing any water or nutrient transport.',
    remedySteps: [
      'Remove the plant immediately from its pot and gently wash away all wet, smelly old soil.',
      'Use sterilized shears to cut off every dark, mushy, slimy root—keep only firm white/light-tan roots.',
      'Dip remaining healthy roots in diluted 3% hydrogen peroxide (1 part peroxide : 4 parts water) for 1–2 minutes.',
      'Repot into a clean pot with drainage holes using fresh, airy potting mix—never reuse old infected soil.',
    ],
    wateringAdvice: 'Hold off watering for 3–5 days after repotting so trimmed root cuts callous cleanly.',
    lightAdvice: 'Bright, filtered light with fresh air circulation—avoid dark stagnant corners.',
    accessoryIds: ['terracotta-pot', 'organic-potting-mix', 'garden-tool-set'],
  },
  {
    id: 'stunted',
    label: 'Stunted Growth / Not Blooming',
    icon: '🌱',
    shortDesc: 'No new leaves or flowers for months; small pale foliage',
    diagnosis: 'Insufficient Light, Root-Bound Pot, or Nutrient Depletion',
    severity: 'mild',
    rootCause:
      'Either the plant is not getting enough light energy to grow/bloom, roots have filled the pot tightly, or nutrients in old soil are exhausted.',
    remedySteps: [
      'Check drainage holes at the bottom: if thick roots are poking out, repot into a container 2 inches wider.',
      'Wipe dust gently off leaves with a damp cloth—dust blocks up to 30–40% of sunlight.',
      'Move closer to a brighter window (or direct morning sun for flowering outdoor varieties).',
      'Feed lightly during warm growing months (March–October) with diluted organic fertilizer.',
    ],
    wateringAdvice: 'Maintain a consistent schedule matching the plant’s actual light level.',
    lightAdvice: 'Increase light gradually over 4–5 days to trigger fresh shoots and flower buds.',
    accessoryIds: ['organic-potting-mix', 'ceramic-planter-set', 'garden-tool-set'],
  },
];

export function getPlantTailoredSymptomPrescription(
  symptom: ClinicSymptom,
  plant: Product | undefined
): ClinicSymptom {
  if (!plant) return symptom;

  const group = getPlantCareGroup(plant);
  const tailored: ClinicSymptom = {
    ...symptom,
    remedySteps: [...symptom.remedySteps],
    wateringAdvice: `${plant.watering}.`,
    lightAdvice: `Ideal light for ${plant.name}: ${plant.sunlight}.`,
  };

  if (group === 'succulent-drought') {
    if (symptom.id === 'yellow-leaves' || symptom.id === 'drooping' || symptom.id === 'root-rot') {
      tailored.diagnosis = `${plant.name}: Overwatering Stress / Saturated Roots`;
      tailored.rootCause = `${plant.name} stores water inside its thick leaves/stems. Yellow, translucent, or soft wrinkled leaves almost always mean it stayed wet too long or sits in dense soil.`;
      tailored.remedySteps = [
        `Stop watering your ${plant.name} immediately—do NOT add water even if leaves look wrinkled while soil is still damp.`,
        'Check the base of the stem: if soft or black, lift it out of wet soil and let roots air-dry on paper for 24–48 hours.',
        'Switch to porous, fast-draining terracotta and gritty sandy/perlite soil so water drains out in seconds.',
        'Remove mushy yellowed leaves gently so rot does not spread to the main crown.',
      ];
      tailored.wateringAdvice = `${plant.watering}. Never water on a fixed weekly schedule if the soil is not 100% dry all the way down.`;
    }
  } else if (group === 'water-hydro') {
    if (symptom.id === 'yellow-leaves' || symptom.id === 'brown-tips') {
      tailored.diagnosis = `${plant.name}: Tap Water Chlorine/Fluoride Sensitivity`;
      tailored.rootCause = `${plant.name} is notoriously sensitive to dissolved chlorine, fluoride, and salts in untreated tap water, which rapidly turns stalks and leaf tips yellow.`;
      tailored.remedySteps = [
        'Immediately replace vase water (or flush soil) using RO, filtered, or rainwater.',
        'Trim off any completely yellow stalks right away so bacteria do not spoil the remaining stalks.',
        'Rinse pebbles and the container thoroughly once every 1–2 weeks to prevent algae slime.',
        'Keep out of harsh direct sunlight which overheats the water and bleaches leaves.',
      ];
      tailored.wateringAdvice = `${plant.watering}. Use ONLY filtered/RO or distilled water.`;
    }
  } else if (group === 'epiphyte-orchid') {
    tailored.diagnosis = `${plant.name}: Media / Root Moisture Imbalance`;
    tailored.rootCause = `Unlike regular houseplants, ${plant.name} is an epiphyte whose thick air roots rot rapidly if buried in dense garden soil instead of chunky bark.`;
    tailored.remedySteps = [
      'Ensure your orchid is potted in coarse orchid bark/moss—never regular garden soil.',
      'Soak only the bark pot for 10–15 minutes once a week, then drain every drop of excess water.',
      'Check roots: healthy hydrated roots look plump green/white; trim brown mushy roots cleanly.',
      'Never let water sit trapped inside the central leaf crown (wipe dry with tissue to prevent crown rot).',
    ];
    tailored.wateringAdvice = `${plant.watering}. Silver-grey roots = ready to water; bright green roots = still hydrated.`;
  } else if (group === 'humidity-fern') {
    if (symptom.id === 'brown-tips' || symptom.id === 'drooping') {
      tailored.diagnosis = `${plant.name}: Dry Indoor Air or Missed Moisture`;
      tailored.rootCause = `${plant.name} thrives in lush tropical humidity. Dry AC air or letting soil dry out completely causes crisp brown fronds or sudden dramatic drooping.`;
      tailored.remedySteps = [
        'Feel the soil now: if dry, water deeply until it drains from the bottom (Peace Lilies & Ferns perk back up within hours!).',
        'Use a pebble humidity tray underneath the pot or mist around the plant in the morning.',
        'Move out of direct air-conditioner drafts and hot afternoon sun.',
        'Use filtered/RO water to prevent brown mineral-burn tips.',
      ];
    }
  } else if (group === 'sun-bloomer') {
    if (symptom.id === 'stunted') {
      tailored.diagnosis = `${plant.name}: Insufficient Direct Sunlight for Blooming`;
      tailored.rootCause = `${plant.name} needs strong direct outdoor sunlight (5–6+ hours daily) to set flower buds. Too much shade or excess high-nitrogen fertilizer produces green leaves with zero flowers.`;
      tailored.remedySteps = [
        `Move ${plant.name} to a bright sunny balcony, terrace, or south-facing spot receiving 5–6 hours of direct sun.`,
        'Prune back leggy old tips lightly to trigger branching and fresh flower spurs.',
        'Switch from high-nitrogen leaf food to a potassium/phosphorus-rich bloom tonic (like banana peel compost or organic seaweed).',
        plant.id === 'bougainvillea'
          ? 'Pro Bougainvillea secret: let topsoil dry slightly between waterings—overwatering stops blooming!'
          : `Keep ${plant.name} evenly hydrated during hot afternoons without waterlogging the pot.`,
      ];
    }
  }

  return tailored;
}

/* ------------------------------------------------------------------ */
/*  Natural Language Query Parser                                      */
/* ------------------------------------------------------------------ */

function parseCriteriaFromQuery(query: string): {
  criteria: FloraCriteria;
  hasExplicitCriteria: boolean;
  isFollowUpRefinement: boolean;
} {
  const q = query.toLowerCase();
  const criteria: FloraCriteria = {};
  let hasExplicitCriteria = false;

  const isFollowUpRefinement =
    /^(what about|how about|and |any |make it|something|show me|only |filter|cheaper|smaller|bigger|pet|indoor|outdoor)/i.test(
      q.trim()
    ) ||
    q.includes('cheaper') ||
    q.includes('lower price') ||
    q.includes('instead') ||
    q.includes('those');

  // Light
  if (
    /\b(low light|dim|dark|shade|shady|no sun|without sun|no window|corner|hallway)\b/.test(q) ||
    (q.includes('bedroom') && !q.includes('sunny') && !q.includes('balcony'))
  ) {
    criteria.light = 'low';
    hasExplicitCriteria = true;
  } else if (
    /\b(direct sun|full sun|direct sunlight|balcony|terrace|patio|outdoor sun|hot sun|sunny)\b/.test(q)
  ) {
    criteria.light = 'direct';
    hasExplicitCriteria = true;
  } else if (/\b(bathroom|humid|humidity|shower|washroom)\b/.test(q)) {
    criteria.light = 'bathroom';
    hasExplicitCriteria = true;
  } else if (/\b(desk|office|workstation|tabletop|study table)\b/.test(q)) {
    criteria.light = 'desk';
    hasExplicitCriteria = true;
  } else if (/\b(bright indirect|indirect|living room|window|filtered)\b/.test(q)) {
    criteria.light = 'bright-indirect';
    hasExplicitCriteria = true;
  }

  // Watering needs (parsed before maintenance so "moderate watering" doesn't collide with maintenance)
  if (
    /\b(less water(?:ing)?|rarely water(?:ing)?|low water(?:ing)?|infrequent water(?:ing)?|drought|every 2|every 3|once a month|minimal water(?:ing)?)\b/.test(
      q
    )
  ) {
    criteria.watering = 'low';
    hasExplicitCriteria = true;
  } else if (/\b(weekly water(?:ing)?|moderate water(?:ing)?|once a week)\b/.test(q)) {
    criteria.watering = 'moderate';
    hasExplicitCriteria = true;
  } else if (/\b(daily water(?:ing)?|frequent water(?:ing)?|high water(?:ing)?|high moisture|moist soil|lots of water)\b/.test(q)) {
    criteria.watering = 'high';
    hasExplicitCriteria = true;
  }

  // Maintenance / Difficulty level
  const qNoWater = q.replace(/\bmoderate water(?:ing)?\b/g, '');
  if (
    /\b(easy|beginner|low maintenance|lazy|busy|travel|forget|hard to kill|unkillable)\b/.test(qNoWater)
  ) {
    criteria.maintenance = 'easy';
    criteria.experience = 'beginner';
    hasExplicitCriteria = true;
  } else if (/\bmoderate\b/.test(qNoWater)) {
    criteria.maintenance = 'moderate';
    criteria.experience = 'moderate';
    hasExplicitCriteria = true;
  } else if (/\b(expert|challenging|advanced)\b/.test(qNoWater)) {
    criteria.maintenance = 'expert';
    criteria.experience = 'expert';
    hasExplicitCriteria = true;
  }

  // Soil type
  if (/\b(sandy|gritty|cactus soil|cactus mix|succulent soil|succulent mix|perlite)\b/.test(q)) {
    criteria.soil = 'sandy-gritty';
    hasExplicitCriteria = true;
  } else if (/\b(loamy|loam|garden soil|well[- ]draining soil|well[- ]draining mix)\b/.test(q)) {
    criteria.soil = 'loamy-well-draining';
    hasExplicitCriteria = true;
  } else if (/\b(peat|cocopeat|moisture[- ]retentive|humus)\b/.test(q)) {
    criteria.soil = 'peat-moisture';
    hasExplicitCriteria = true;
  } else if (/\b(bark|orchid bark|hydro|hydroponic|in water|pebbles)\b/.test(q)) {
    criteria.soil = 'bark-hydro';
    hasExplicitCriteria = true;
  }

  // Pet friendly
  if (/\b(pet|pets|cat|cats|dog|dogs|puppy|kitten|non[- ]?toxic|safe for animal)\b/.test(q)) {
    criteria.petFriendly = true;
    hasExplicitCriteria = true;
  }

  // Air purifying
  if (/\b(air[- ]?purify|clean air|purifier|oxygen|fresh air|toxin|pollution|nasa)\b/.test(q)) {
    criteria.airPurifying = true;
    hasExplicitCriteria = true;
  }

  // Flowering
  if (/\b(flower|flowers|flowering|bloom|blooms|blossom|colorful|colourful)\b/.test(q)) {
    criteria.flowering = true;
    hasExplicitCriteria = true;
  }

  // Succulents
  if (/\b(succulent|succulents|cactus|cacti)\b/.test(q)) {
    criteria.succulent = true;
    hasExplicitCriteria = true;
  }

  // Good luck / Vastu / Gift
  if (/\b(luck|lucky|vastu|feng shui|prosperity|wealth|money|gift|gifting|housewarming)\b/.test(q)) {
    criteria.luck = true;
    hasExplicitCriteria = true;
  }

  // Fragrant / Medicinal / Herbs
  if (/\b(fragrant|fragrance|scent|smell|aroma|aromatic|herb|herbs|medicinal|kitchen|puja|pooja)\b/.test(q)) {
    criteria.fragrant = true;
    hasExplicitCriteria = true;
  }

  // Hanging / Vine
  if (/\b(hang|hanging|trail|trailing|vine|vines|cascade|cascading|shelf)\b/.test(q)) {
    criteria.hanging = true;
    hasExplicitCriteria = true;
  }

  // Compact / Small vs Large / Statement
  if (/\b(small|compact|tiny|mini|little|table)\b/.test(q)) {
    criteria.compact = true;
    hasExplicitCriteria = true;
  }
  if (/\b(large|big|tall|statement|floor|corner tree|huge)\b/.test(q)) {
    criteria.statement = true;
    hasExplicitCriteria = true;
  }

  // Indoor vs Outdoor
  if (/\b(outdoor|garden|balcony|terrace|outside|patio)\b/.test(q)) {
    criteria.outdoor = true;
    hasExplicitCriteria = true;
  }
  if (/\b(indoor|inside|home|room|apartment|flat|bedroom|living room|ac)\b/.test(q)) {
    criteria.indoor = true;
    hasExplicitCriteria = true;
  }

  // Budget parsing
  const underMatch = q.match(/(?:under|below|less than|within|max|<=?)\s*(?:rs\.?|inr|₹)?\s*(\d{2,5})/i);
  if (underMatch) {
    criteria.budgetMax = Number(underMatch[1]);
    hasExplicitCriteria = true;
  } else if (/\b(cheap|budget|affordable|inexpensive)\b/.test(q)) {
    criteria.budgetMax = 499;
    hasExplicitCriteria = true;
  } else if (/\b(cheaper)\b/.test(q)) {
    criteria.budgetMax = 450;
    hasExplicitCriteria = true;
  }

  const aboveMatch = q.match(/(?:over|above|more than|>=?)\s*(?:rs\.?|inr|₹)?\s*(\d{2,5})/i);
  if (aboveMatch) {
    criteria.budgetMin = Number(aboveMatch[1]);
    hasExplicitCriteria = true;
  }

  // Accessories (only when explicitly asking for pots/tools/buying soil mix, NOT soil preference!)
  if (
    /\b(pot|pots|planter|planters|hanger|tools|accessories|potting mix)\b/.test(q) &&
    !/\bplant\b/.test(q) &&
    !criteria.soil
  ) {
    criteria.accessory = true;
    hasExplicitCriteria = true;
  }

  return { criteria, hasExplicitCriteria, isFollowUpRefinement };
}

/* ------------------------------------------------------------------ */
/*  Interactive Conversational Engine for Dr. Flora AI                 */
/* ------------------------------------------------------------------ */

export function generateDrFloraResponse(
  rawQuery: string,
  products: Product[],
  prevState: FloraConversationState = {}
): FloraResponse {
  const query = rawQuery.trim();
  const q = query.toLowerCase();

  // 0. Greetings / Thanks
  if (/^(hi|hello|hey|namaste|good morning|good evening|hola)\b[!.\s]*$/i.test(query)) {
    return {
      text: `Hello! 🌿 I'm **Dr. Flora**, Avarna's Botanical AI.\n\nTell me what you're looking for or what's happening with your plant:\n- **Plant Suggestions:** e.g., *"Suggest a low-light pet-safe plant under ₹500"* or *"Flowering plant for sunny balcony"*\n- **Plant Doctor:** e.g., *"Snake plant leaves turning yellow"*, *"Peace lily drooping"*, or *"White bugs on hibiscus"*`,
      quickReplies: [
        'Suggest a low-light easy plant',
        'Pet-safe air-purifying plants',
        'Flowering plants for sunny balcony',
        'Why are my plant leaves turning yellow?',
      ],
      nextState: { ...prevState, lastTopic: 'general' },
    };
  }

  if (/^(thanks|thank you|thx|ok thanks|got it|great|awesome)\b/i.test(query)) {
    return {
      text: `You're very welcome! 🌱 Happy planting—feel free to ask anytime if you want another suggestion or care tip.`,
      quickReplies: ['Suggest a plant for my room', 'Seasonal watering tips in India'],
      nextState: prevState,
    };
  }

  // Detect referenced products in this message (or carry over from context on follow-up questions)
  const mentionedProducts = findMentionedProducts(query, products);
  const activePlant =
    mentionedProducts.find((p) => isPlantProduct(p)) ||
    (prevState.lastPlantId &&
    /\b(it|this|that|this plant|that plant|first one|how much water|sunlight|pet safe|pet friendly|repot|soil|care for it)\b/i.test(
      q
    )
      ? products.find((p) => p.id === prevState.lastPlantId)
      : undefined) ||
    (prevState.lastSuggestedIds?.length &&
    /\b(first one|top one|number 1|#1)\b/i.test(q)
      ? products.find((p) => p.id === prevState.lastSuggestedIds![0])
      : undefined);

  // Intent signals
  const isRecommendationIntent =
    /\b(suggest|recommend|which plant|what plant|best plant|looking for|want a plant|buy|gift|plants for|need a plant|show me|find me|options|matches)\b/i.test(
      q
    ) ||
    /^(indoor|outdoor|flowering|succulent|pet[- ]?friendly|air[- ]?purifying|low light|balcony|bedroom|office|desk|cheap|under \d)/i.test(
      q
    );

  const isSymptomIntent =
    /\b(yellow|brown|crispy|burnt|dry|droop|wilt|limp|mushy|soft|rot|rotting|black|spots|bug|bugs|pest|pests|mealy|mite|aphid|gnat|flies|white fuzz|sticky|web|dying|dead|sick|not blooming|not flowering|not growing|split|fenestrat|falling|drop|curling|curl|hole|holes|mold|fungus)\b/i.test(
      q
    );

  const isCareQuestion =
    /\b(care|water|watering|sunlight|sun|light|fertiliz|feed|repot|soil|pot|prune|pruning|propagat|ac|air condition|monsoon|summer|winter|pet safe|toxic|poison)\b/i.test(
      q
    );

  const { criteria, hasExplicitCriteria, isFollowUpRefinement } = parseCriteriaFromQuery(query);

  // 1. PLANT RECOMMENDATION / SUGGESTION (including interactive follow-up refinements!)
  if (
    isRecommendationIntent ||
    (isFollowUpRefinement && hasExplicitCriteria && prevState.lastTopic === 'recommend' && !isSymptomIntent)
  ) {
    const mergedCriteria: FloraCriteria =
      isFollowUpRefinement && prevState.lastCriteria
        ? { ...prevState.lastCriteria, ...criteria }
        : criteria;

    // If user simply asked "suggest a plant" with zero constraints yet, offer starter picks + interactive questions!
    if (!hasExplicitCriteria && !isFollowUpRefinement) {
      const starterIds = ['snake-plant', 'pothos-money-plant', 'areca-palm', 'peace-lily'];
      const starters = starterIds
        .map((id) => products.find((p) => p.id === id))
        .filter((p): p is Product => Boolean(p))
        .slice(0, 3)
        .map((product) => ({
          product,
          reasons: [`${product.sunlight} • ${product.difficulty} care`, product.petFriendly ? 'Pet-friendly' : 'Air-purifying'],
        }));

      return {
        text: `I'd love to find your perfect plant match! 🌿 To give you the most accurate suggestion, tell me a little about:\n1. **Where will you keep it?** *(Dim bedroom, bright window, or sunny balcony?)*\n2. **Any must-haves?** *(Pet-safe, flowering, low-maintenance, or budget limit?)*\n\nMeanwhile, here are 3 all-time favorites from our store:`,
        suggestedProducts: starters,
        quickReplies: [
          'Low light & easy care',
          'Pet-safe indoor plants',
          'Flowering plants for sunny balcony',
          'Best plants under ₹500',
        ],
        nextState: {
          lastCriteria: {},
          lastSuggestedIds: starters.map((s) => s.product.id),
          lastPlantId: starters[0]?.product.id,
          lastTopic: 'recommend',
        },
      };
    }

    const matches = scoreAndRecommendPlants(products, mergedCriteria, 3);

    if (matches.length === 0) {
      return {
        text: `I found **no plants** in our catalog that match every single one of those strict requirements together — I avoid recommending unsuitable plants that wouldn't thrive for you.\n\nTry relaxing one condition (such as watering frequency, soil type, or budget), or pick a preset below:`,
        quickReplies: [
          'Show easy indoor plants',
          'Show pet-safe plants',
          'Show outdoor sunny plants',
          'Reset filters & suggest starters',
        ],
        nextState: { ...prevState, lastCriteria: mergedCriteria, lastTopic: 'recommend' },
      };
    }

    // Build clear summary of why these match the user's requested conditions
    const summaryTags: string[] = [];
    if (mergedCriteria.indoor && !mergedCriteria.outdoor) summaryTags.push('indoor');
    if (mergedCriteria.outdoor && !mergedCriteria.indoor) summaryTags.push('outdoor');
    if (mergedCriteria.light) summaryTags.push(mergedCriteria.light.replace('-', ' ') + ' light');
    if (mergedCriteria.watering) summaryTags.push(`${mergedCriteria.watering} watering`);
    if (mergedCriteria.soil) summaryTags.push(getSoilDisplayLabel(mergedCriteria.soil).toLowerCase());
    if (mergedCriteria.petFriendly) summaryTags.push('pet-safe');
    if (mergedCriteria.maintenance || mergedCriteria.experience) {
      summaryTags.push(`${mergedCriteria.maintenance || mergedCriteria.experience} care`);
    }
    if (mergedCriteria.airPurifying) summaryTags.push('air-purifying');
    if (mergedCriteria.flowering) summaryTags.push('flowering');
    if (mergedCriteria.succulent) summaryTags.push('succulent');
    if (mergedCriteria.fragrant) summaryTags.push('fragrant');
    if (mergedCriteria.luck) summaryTags.push('lucky/Vastu');
    if (mergedCriteria.hanging) summaryTags.push('hanging/trailing');
    if (mergedCriteria.budgetMax) summaryTags.push(`under ₹${mergedCriteria.budgetMax}`);

    const labelText = summaryTags.length > 0 ? summaryTags.join(', ') : 'your preferences';

    const bullets = matches
      .map(
        (m, idx) =>
          `${idx + 1}. **${m.product.name}** (₹${m.product.price} • ${m.score}% match) — ${m.explanation}`
      )
      .join('\n');

    const nextChips: string[] = [];
    if (!mergedCriteria.petFriendly) nextChips.push('Filter for pet-safe only');
    if (!mergedCriteria.budgetMax) nextChips.push('Show options under ₹500');
    nextChips.push(`How to care for ${matches[0].product.name}`);

    return {
      text: `🌿 Based on **${labelText}**, here are my top recommendations from Avarna:\n\n${bullets}\n\nYou can view or add any of them directly below—or tell me if you'd like to refine by budget, sunlight, or pet safety!`,
      suggestedProducts: matches,
      quickReplies: nextChips.slice(0, 4),
      nextState: {
        lastCriteria: mergedCriteria,
        lastSuggestedIds: matches.map((m) => m.product.id),
        lastPlantId: matches[0]?.product.id,
        lastTopic: 'recommend',
      },
    };
  }

  // 2. SPECIFIC PLANT + SYMPTOM OR CARE QUESTION
  if (activePlant) {
    const group = getPlantCareGroup(activePlant);
    const petNote = activePlant.petFriendly
      ? '✅ **Pet Safety:** Yes, safe for cats & dogs.'
      : '⚠️ **Pet Safety:** Keep out of reach of pets if they chew leaves.';

    // 2a. Plant + Symptom
    if (isSymptomIntent) {
      let matchedSymptom = CLINIC_SYMPTOMS[0];
      if (/\b(brown|crispy|dry edge|scorch|burn)\b/.test(q)) matchedSymptom = CLINIC_SYMPTOMS[1];
      else if (/\b(droop|wilt|limp|curl)\b/.test(q)) matchedSymptom = CLINIC_SYMPTOMS[2];
      else if (/\b(bug|pest|mealy|mite|aphid|gnat|flies|web|sticky|white fuzz|hole)\b/.test(q))
        matchedSymptom = CLINIC_SYMPTOMS[3];
      else if (/\b(black|mushy|rot|smell|odor|sour)\b/.test(q)) matchedSymptom = CLINIC_SYMPTOMS[4];
      else if (/\b(not bloom|not flower|no flower|stunt|no growth|split|fenestrat)\b/.test(q))
        matchedSymptom = CLINIC_SYMPTOMS[5];

      const rx = getPlantTailoredSymptomPrescription(matchedSymptom, activePlant);
      const steps = rx.remedySteps.map((s, i) => `${i + 1}. ${s}`).join('\n');

      // Special case: Monstera fenestration
      if (activePlant.id === 'monstera-deliciosa' && /\b(split|fenestrat)\b/.test(q)) {
        return {
          text: `🌿 **Why Monstera Leaves Aren't Splitting:**\n1. **Increase Light:** Monsteras only form splits (fenestrations) in **bright, indirect sunlight**. Dim corners keep leaves small and whole.\n2. **Age & Maturity:** Young Monsteras take 1–2 years before developing mature splits.\n3. **Add a Moss Pole:** Giving aerial roots a vertical pole to climb triggers large split leaves rapidly!`,
          quickReplies: ['What potting mix does Monstera need?', 'Is Monstera pet safe?'],
          nextState: { ...prevState, lastPlantId: activePlant.id, lastTopic: 'symptom' },
        };
      }

      const accessoryPicks = rx.accessoryIds
        .map((id) => products.find((p) => p.id === id))
        .filter((p): p is Product => Boolean(p))
        .slice(0, 2)
        .map((product) => ({
          product,
          reasons: ['Recommended recovery item'],
        }));

      return {
        text: `🩺 **Diagnosis for ${activePlant.name}: ${rx.diagnosis}**\n\n**Why it happens:** ${rx.rootCause}\n\n**Step-by-step Fix:**\n${steps}\n\n💧 **Watering:** ${rx.wateringAdvice}\n☀️ **Light:** ${rx.lightAdvice}`,
        suggestedProducts: accessoryPicks.length > 0 ? accessoryPicks : undefined,
        quickReplies: [
          `Complete care guide for ${activePlant.name}`,
          `Suggest an easier alternative plant`,
        ],
        nextState: { ...prevState, lastPlantId: activePlant.id, lastTopic: 'symptom' },
      };
    }

    // 2b. Plant + Direct Question (pet safety, watering, sunlight, full care guide)
    const careSummary = [
      `🌿 **${activePlant.name}** *(${activePlant.scientificName || activePlant.category})*`,
      `☀️ **Light:** ${activePlant.sunlight}`,
      `💧 **Watering:** ${activePlant.watering}`,
      `📊 **Difficulty:** ${activePlant.difficulty}`,
      petNote,
    ];

    if (group === 'succulent-drought') {
      careSummary.push(`🪴 **Pro Tip:** Use well-draining gritty soil and a terracotta pot—overwatering is the #1 danger!`);
    } else if (group === 'epiphyte-orchid') {
      careSummary.push(`🪴 **Pro Tip:** Keep it in chunky orchid bark (never dense soil) and drain water completely.`);
    } else if (group === 'water-hydro') {
      careSummary.push(`🪴 **Pro Tip:** Use RO/filtered water only—tap water chlorine turns bamboo stalks yellow.`);
    } else if (group === 'humidity-fern') {
      careSummary.push(`🪴 **Pro Tip:** Mist leaves or keep on a pebble humidity tray away from direct AC blasts.`);
    } else if (group === 'sun-bloomer') {
      careSummary.push(`🪴 **Pro Tip:** Give 5–6+ hours of direct sun and prune faded blooms to encourage new buds!`);
    }

    return {
      text: careSummary.join('\n'),
      suggestedProducts: [
        {
          product: activePlant,
          reasons: [`${activePlant.sunlight}`, `${activePlant.difficulty} care`],
        },
      ],
      quickReplies: [
        `${activePlant.name} leaves turning yellow`,
        `Suggest similar plants to ${activePlant.name}`,
      ],
      nextState: { ...prevState, lastPlantId: activePlant.id, lastTopic: 'care' },
    };
  }

  // 3. GENERAL SYMPTOM / PEST / SEASONAL CARE QUESTIONS (No specific plant named)
  if (q.includes('monsoon') || q.includes('summer') || q.includes('winter') || q.includes('season')) {
    return {
      text: `☀️ **Seasonal Watering Guide for India:**\n- **Summer (Mar–Jun):** Soil dries fast. Water deeply every 2–4 days (indoor) or daily (outdoor hibiscus/jasmine) early in the morning.\n- **Monsoon (Jul–Sep):** High humidity slows evaporation—cut watering by half! Check 2 inches down first (every 6–10 days indoor), and protect pots from standing rainwater.\n- **Winter (Nov–Feb):** Plant growth slows—water indoor plants only every 10–14 days and succulents every 3–4 weeks.`,
      quickReplies: ['What plants love monsoon humidity?', 'Suggest low-maintenance indoor plants'],
      nextState: { ...prevState, lastTopic: 'care' },
    };
  }

  if (q.includes('monstera') || q.includes('split') || q.includes('fenestrat')) {
    return {
      text: `🌿 **Why Monstera Leaves Aren't Splitting:**\n1. **Light is #1:** Monsteras only develop fenestrations (splits) in **bright, indirect light**. A dark corner keeps leaves solid.\n2. **Maturity:** Young plants take 1–2 years to produce split leaves.\n3. **Climbing Support:** Adding a moss/coir pole stimulates large mature split foliage.`,
      quickReplies: ['Show me Monstera Deliciosa', 'Suggest low-light plants instead'],
      nextState: { ...prevState, lastPlantId: 'monstera-deliciosa', lastTopic: 'care' },
    };
  }

  if (q.includes('gnat') || q.includes('flies')) {
    return {
      text: `🪰 **How to Get Rid of Fungus Gnats Naturally:**\nFungus gnats lay eggs only in continually damp topsoil.\n1. **Dry the Top 2 Inches:** Hold off watering until the topsoil is completely dry.\n2. **Cinnamon Dusting:** Sprinkle cinnamon powder lightly on topsoil—natural antifungal that stops larvae.\n3. **Bottom Watering:** Water from the saucer below so the top soil stays dry.\n4. **Yellow Sticky Traps:** Catch flying adults near the pot.`,
      quickReplies: ['Suggest drought-tolerant plants', 'Show Organic Potting Mix'],
      nextState: { ...prevState, lastTopic: 'symptom' },
    };
  }

  if (q.includes('ac') || q.includes('air condition')) {
    return {
      text: `❄️ **Keeping Plants Healthy in AC Bedrooms:**\n1. **Avoid Direct Drafts:** Never put a plant right under cold AC airflow—it causes black cell shock & leaf drop.\n2. **Counter Dry Air:** AC dries the room; place a small bowl of water nearby or pick hardy plants like **Snake Plant**, **ZZ Plant**, or **Cast Iron Plant**.\n3. **Water Less Often:** Cooler rooms evaporate moisture much slower—check 2 inches deep before watering.`,
      quickReplies: ['Suggest best plants for AC bedroom', 'Why are leaf tips turning brown?'],
      nextState: { ...prevState, lastTopic: 'care' },
    };
  }

  if (q.includes('fertiliz') || q.includes('feed') || q.includes('nutrient')) {
    return {
      text: `🌱 **Fertilizing Rules:**\n- Feed indoor plants once every **3–4 weeks** during active growth (March to October) using diluted organic liquid seaweed or compost.\n- **Never fertilize bone-dry soil**—water lightly first so roots don't burn.\n- Pause feeding in peak cold winter dormancy.`,
      quickReplies: ['Why are my plant leaves turning yellow?', 'Show Organic Potting Mix'],
      nextState: { ...prevState, lastTopic: 'care' },
    };
  }

  if (isSymptomIntent) {
    let matchedSymptom = CLINIC_SYMPTOMS[0];
    if (/\b(brown|crispy|dry edge|scorch|burn)\b/.test(q)) matchedSymptom = CLINIC_SYMPTOMS[1];
    else if (/\b(droop|wilt|limp|curl)\b/.test(q)) matchedSymptom = CLINIC_SYMPTOMS[2];
    else if (/\b(bug|pest|mealy|mite|aphid|web|sticky|white fuzz|hole)\b/.test(q))
      matchedSymptom = CLINIC_SYMPTOMS[3];
    else if (/\b(black|mushy|rot|smell|odor|sour)\b/.test(q)) matchedSymptom = CLINIC_SYMPTOMS[4];
    else if (/\b(not bloom|not flower|no flower|stunt|no growth)\b/.test(q))
      matchedSymptom = CLINIC_SYMPTOMS[5];

    const steps = matchedSymptom.remedySteps.map((s, i) => `${i + 1}. ${s}`).join('\n');
    return {
      text: `🩺 **Diagnosis: ${matchedSymptom.diagnosis}**\n\n**Root Cause:** ${matchedSymptom.rootCause}\n\n**Steps to Fix:**\n${steps}\n\n💧 **Watering:** ${matchedSymptom.wateringAdvice}\n☀️ **Light:** ${matchedSymptom.lightAdvice}\n\n*Tip: Tell me which specific plant this is (e.g., "Peace Lily", "Snake Plant", "Hibiscus") for exact species advice!*`,
      quickReplies: [
        'It is a Snake Plant / Succulent',
        'It is a Peace Lily / Indoor Plant',
        'It is an Outdoor Flowering Plant',
      ],
      nextState: { ...prevState, lastTopic: 'symptom' },
    };
  }

  // Fallback for general care / unrecognized queries — interactive & helpful, never generic nonsense!
  if (hasExplicitCriteria) {
    const matches = scoreAndRecommendPlants(products, criteria, 3);
    if (matches.length > 0) {
      const bullets = matches
        .map((m, i) => `${i + 1}. **${m.product.name}** (₹${m.product.price}) — ${m.reasons.join(' • ')}`)
        .join('\n');
      return {
        text: `🌿 Here are the best plants from Avarna matching **"${query}"**:\n\n${bullets}`,
        suggestedProducts: matches,
        quickReplies: [`Care guide for ${matches[0].product.name}`, 'Show pet-safe options'],
        nextState: {
          lastCriteria: criteria,
          lastSuggestedIds: matches.map((m) => m.product.id),
          lastPlantId: matches[0]?.product.id,
          lastTopic: 'recommend',
        },
      };
    }
  }

  return {
    text: `🌿 I'd love to help with **"${query}"**!\n\nTo give you an accurate answer, try telling me either:\n- **Which plant & what symptom** *(e.g., "Jade plant leaves falling off" or "Hibiscus not blooming")*, OR\n- **What kind of plant you want** *(e.g., "Suggest an easy indoor plant under ₹500" or "Pet-safe plant for bedroom")*.`,
    quickReplies: [
      'Suggest a low-light easy plant',
      'Suggest pet-safe plants',
      'Flowering plant for balcony',
      'Seasonal watering guide in India',
    ],
    nextState: { ...prevState, lastTopic: 'general' },
  };
}
