import centerMountImg from '../assets/images/center_mount_1788721138616.webp';
import centerMountTransparentImg from '../assets/images/center-mount-transparent.webp';
import airVentImg from '../assets/images/air_vent_mount.webp';
import headrestMountImg from '../assets/images/headrest_mount.webp';
import tableStandImg from '../assets/images/table_stand_mount.webp';
import wallStandImg from '../assets/images/wall_stand_mount.webp';
import combinedImg from '../assets/images/3in1 copy.webp';
import universalPadImg from '../assets/images/Universal_.webp';
import fronxEtcImg from '../assets/images/Fronx, Taisor, Glanza and Baleno.webp';
import ertigaImg from '../assets/images/Ertiga.webp';
import swiftDzireImg from '../assets/images/Dzire and Swift.webp';
import threeXoImg from '../assets/images/3XO.webp';

export interface SearchItem {
  id: string;
  name: string;
  category: string;
  type: 'Combo' | 'Vehicle Dock' | 'Charger' | 'Mount' | 'Category';
  description: string;
  price: string;
  oldPrice?: string;
  savings?: string;
  image: string;
  link: string;
  tags: string[];
  compatibility: string[];
}

export const SEARCH_CATALOG: SearchItem[] = [
  // Combos
  {
    id: 'combo-ultimate',
    name: '5-in-1 Car Combo',
    category: 'Combos & Bundles',
    type: 'Combo',
    description: 'Complete 25W Qi2 wireless charger ecosystem with 5 mounts: table stand, wall mount, air vent, car pad, and rear seat headrest.',
    price: '₹2,634',
    oldPrice: '₹3,455',
    savings: 'Save ₹821',
    image: combinedImg,
    link: '/category/5-in-1-car-combo-25-world-wireless-car-charging-pad-plus-four-stands',
    tags: ['bundle', 'combo', 'magsafe', 'qi2', '5-in-1', 'full kit', 'fast wireless'],
    compatibility: ['Universal', 'All Cars', 'Desk', 'Office', 'Wall', 'Home', 'Fronx', 'Baleno', 'Glanza', 'Taisor', 'Ertiga', 'Swift', 'Dzire', 'Mahindra XUV 3XO']
  },
  {
    id: 'combo-car',
    name: '3-in-1 Car Combo (Front & Rear)',
    category: 'Combos & Bundles',
    type: 'Combo',
    description: 'Automotive charging kit with 25W magnetic dock, anti-slip center console pad, 360° air vent clip, and rear seat passenger clamp.',
    price: '₹2,335',
    oldPrice: '₹3,007',
    savings: 'Save ₹672',
    image: centerMountImg,
    link: '/category/3-in-1-car-combo-25W-wireless-charger',
    tags: ['car combo', '3-in-1', 'vehicle pack', 'automotive', 'air vent', 'headrest', 'cockpit', 'magsafe'],
    compatibility: ['All Cars', 'Sedan', 'SUV', 'Hatchback', 'Fronx', 'Baleno', 'Glanza', 'Taisor', 'Ertiga', 'Swift', 'Dzire', 'Mahindra XUV 3XO']
  },
  {
    id: 'combo-home-office',
    name: '2-in-1 Home and Office Combo',
    category: 'Combos & Bundles',
    type: 'Combo',
    description: 'Workstation wireless charging package with weighted CNC aluminum table stand and damage-free magnetic wall base.',
    price: '₹2,335',
    oldPrice: '₹3,007',
    savings: 'Save ₹672',
    image: tableStandImg,
    link: '/category/home-and-office-combo-25W-wireless-charger',
    tags: ['2-in-1 home and office combo', 'home & office combo', 'workstation', 'desk', 'office', 'table stand', 'wall mount', 'bedside', 'nightstand'],
    compatibility: ['Desk', 'Wall', 'Home Office', 'Workstation', 'Nightstand']
  },
  {
    id: 'combo-vehicle-3xo',
    name: 'Mahindra XUV 3XO Car Combo | 25W Wireless Charger',
    category: 'Vehicle Specific',
    type: 'Vehicle Dock',
    description: 'Seamless fit 25W magnetic wireless charger designed to integrate cleanly into your Mahindra XUV 3XO centre console.',
    price: '₹2,152',
    oldPrice: '₹2,836',
    savings: '24% OFF',
    image: threeXoImg,
    link: '/category/vehicle-specific/Mahindra3XO-wireless-charging-combo',
    tags: ['vehicle specific', '3xo', 'mahindra xuv 3xo', 'console dock', 'car charger'],
    compatibility: ['Mahindra XUV 3XO']
  },
  {
    id: 'combo-vehicle-fronx',
    name: 'Maruti Suzuki Fronx Car Combo | 25W Wireless Charger',
    category: 'Vehicle Specific',
    type: 'Vehicle Dock',
    description: 'Seamless fit 25W magnetic wireless charger designed to integrate cleanly into your Maruti Suzuki Fronx centre console.',
    price: '₹2,152',
    oldPrice: '₹2,836',
    savings: '24% OFF',
    image: fronxEtcImg,
    link: '/category/vehicle-specific/Fronx-wireless-charging-combo',
    tags: ['vehicle specific', 'fronx', 'maruti suzuki fronx', 'console dock', 'car charger'],
    compatibility: ['Maruti Suzuki Fronx']
  },
  {
    id: 'combo-vehicle-baleno',
    name: 'Maruti Suzuki Baleno Car Combo | 25W Wireless Charger',
    category: 'Vehicle Specific',
    type: 'Vehicle Dock',
    description: 'Seamless fit 25W magnetic wireless charger designed to integrate cleanly into your Maruti Suzuki Baleno centre console.',
    price: '₹2,152',
    oldPrice: '₹2,836',
    savings: '24% OFF',
    image: fronxEtcImg,
    link: '/category/vehicle-specific/Baleno-wireless-charging-combo',
    tags: ['vehicle specific', 'baleno', 'maruti suzuki baleno', 'console dock', 'car charger'],
    compatibility: ['Maruti Suzuki Baleno']
  },
  {
    id: 'combo-vehicle-swift',
    name: 'Maruti Suzuki Swift Car Combo | 25W Wireless Charger',
    category: 'Vehicle Specific',
    type: 'Vehicle Dock',
    description: 'Seamless fit 25W magnetic wireless charger designed to integrate cleanly into your Maruti Suzuki Swift centre console.',
    price: '₹2,152',
    oldPrice: '₹2,836',
    savings: '24% OFF',
    image: swiftDzireImg,
    link: '/category/vehicle-specific/Swift-wireless-charging-combo',
    tags: ['vehicle specific', 'swift', 'swfit', 'maruti suzuki swift', 'console dock', 'car charger'],
    compatibility: ['Maruti Suzuki Swift']
  },
  {
    id: 'combo-vehicle-dzire',
    name: 'Maruti Suzuki Dzire Car Combo | 25W Wireless Charger',
    category: 'Vehicle Specific',
    type: 'Vehicle Dock',
    description: 'Seamless fit 25W magnetic wireless charger designed to integrate cleanly into your Maruti Suzuki Dzire centre console.',
    price: '₹2,152',
    oldPrice: '₹2,836',
    savings: '24% OFF',
    image: swiftDzireImg,
    link: '/category/vehicle-specific/Dzire-wireless-charging-combo',
    tags: ['vehicle specific', 'dzire', 'maruti suzuki dzire', 'console dock', 'car charger'],
    compatibility: ['Maruti Suzuki Dzire']
  },
  {
    id: 'combo-vehicle-ertiga',
    name: 'Maruti Suzuki Ertiga Car Combo | 25W Wireless Charger',
    category: 'Vehicle Specific',
    type: 'Vehicle Dock',
    description: 'Seamless fit 25W magnetic wireless charger designed to integrate cleanly into your Maruti Suzuki Ertiga centre console.',
    price: '₹2,152',
    oldPrice: '₹2,836',
    savings: '24% OFF',
    image: ertigaImg,
    link: '/category/vehicle-specific/Ertiga-wireless-charging-combo',
    tags: ['vehicle specific', 'ertiga', 'maruti suzuki ertiga', 'console dock', 'car charger'],
    compatibility: ['Maruti Suzuki Ertiga']
  },
  {
    id: 'combo-vehicle-taisor',
    name: 'Toyota Taisor Car Combo | 25W Wireless Charger',
    category: 'Vehicle Specific',
    type: 'Vehicle Dock',
    description: 'Seamless fit 25W magnetic wireless charger designed to integrate cleanly into your Toyota Taisor centre console.',
    price: '₹2,152',
    oldPrice: '₹2,836',
    savings: '24% OFF',
    image: fronxEtcImg,
    link: '/category/vehicle-specific/Taisor-wireless-charging-combo',
    tags: ['vehicle specific', 'taisor', 'toyota taisor', 'console dock', 'car charger'],
    compatibility: ['Toyota Taisor']
  },
  {
    id: 'combo-vehicle-glanza',
    name: 'Toyota Glanza Car Combo | 25W Wireless Charger',
    category: 'Vehicle Specific',
    type: 'Vehicle Dock',
    description: 'Seamless fit 25W magnetic wireless charger designed to integrate cleanly into your Toyota Glanza centre console.',
    price: '₹2,152',
    oldPrice: '₹2,836',
    savings: '24% OFF',
    image: fronxEtcImg,
    link: '/category/vehicle-specific/Glanza-wireless-charging-combo',
    tags: ['vehicle specific', 'glanza', 'toyota glanza', 'console dock', 'car charger'],
    compatibility: ['Toyota Glanza']
  }
];

// Levenshtein distance for fuzzy matching
export function getLevenshteinDistance(a: string, b: string): number {
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;

  const matrix: number[][] = [];
  for (let i = 0; i <= b.length; i++) {
    matrix[i] = [i];
  }
  for (let j = 0; j <= a.length; j++) {
    matrix[0][j] = j;
  }

  for (let i = 1; i <= b.length; i++) {
    for (let j = 1; j <= a.length; j++) {
      if (b.charAt(i - 1) === a.charAt(j - 1)) {
        matrix[i][j] = matrix[i - 1][j - 1];
      } else {
        matrix[i][j] = Math.min(
          matrix[i - 1][j - 1] + 1, // substitution
          matrix[i][j - 1] + 1,     // insertion
          matrix[i - 1][j] + 1      // deletion
        );
      }
    }
  }

  return matrix[b.length][a.length];
}

// Tokenize text into normalized unique words
export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\w\s]/g, ' ')
    .split(/\s+/)
    .filter(t => t.length > 0);
}

// Check if a query token matches a candidate word (exact, prefix, or fuzzy)
export function matchToken(queryToken: string, candidateToken: string): { matches: boolean; score: number } {
  if (queryToken === candidateToken) {
    return { matches: true, score: 1.0 };
  }

  // Prefix match (e.g., 'charg' -> 'charger')
  if (candidateToken.startsWith(queryToken) && queryToken.length >= 3) {
    return { matches: true, score: 0.9 };
  }

  // Substring match
  if (candidateToken.includes(queryToken) && queryToken.length >= 4) {
    return { matches: true, score: 0.8 };
  }

  // Fuzzy match tolerance:
  // length 4-6: allow 1 edit distance
  // length > 6: allow 2 edit distances
  const qLen = queryToken.length;
  const maxDistance = qLen >= 7 ? 2 : qLen >= 4 ? 1 : 0;

  if (maxDistance > 0 && Math.abs(qLen - candidateToken.length) <= maxDistance) {
    const dist = getLevenshteinDistance(queryToken, candidateToken);
    if (dist <= maxDistance) {
      const score = dist === 1 ? 0.75 : 0.55;
      return { matches: true, score };
    }
  }

  return { matches: false, score: 0 };
}

export interface SearchResult {
  item: SearchItem;
  score: number;
  matchedAttributes: string[];
}

export function searchEngine(query: string): SearchResult[] {
  const cleanQuery = query.trim().toLowerCase();
  if (!cleanQuery) return [];

  const queryTokens = tokenize(cleanQuery);
  if (queryTokens.length === 0) return [];

  const results: SearchResult[] = [];

  for (const item of SEARCH_CATALOG) {
    let totalScore = 0;
    const matchedTokensCount = new Set<string>();
    const matchedAttributes: string[] = [];

    const nameTokens = tokenize(item.name);
    const categoryTokens = tokenize(item.category);
    const descTokens = tokenize(item.description);
    const tagTokens = item.tags.flatMap(t => tokenize(t));
    const compatTokens = item.compatibility.flatMap(c => tokenize(c));

    // Direct exact name match bonus
    if (item.name.toLowerCase().includes(cleanQuery)) {
      totalScore += 120;
      matchedAttributes.push('Name');
    }

    // Token-based matching: evaluate each query token
    for (const qToken of queryTokens) {
      let tokenMaxScore = 0;
      let attributeMatched = '';

      // Check Name tokens (Highest weight)
      for (const nToken of nameTokens) {
        const { matches, score } = matchToken(qToken, nToken);
        if (matches && score * 50 > tokenMaxScore) {
          tokenMaxScore = score * 50;
          attributeMatched = 'Name';
        }
      }

      // Check Compatibility tokens (High weight for car models like Fronx, Baleno, etc.)
      for (const cToken of compatTokens) {
        const { matches, score } = matchToken(qToken, cToken);
        if (matches && score * 45 > tokenMaxScore) {
          tokenMaxScore = score * 45;
          attributeMatched = 'Compatibility';
        }
      }

      // Check Category / Type tokens
      for (const catToken of [...categoryTokens, tokenize(item.type)].flat()) {
        const { matches, score } = matchToken(qToken, catToken);
        if (matches && score * 35 > tokenMaxScore) {
          tokenMaxScore = score * 35;
          attributeMatched = 'Category';
        }
      }

      // Check Tag / Keyword tokens
      for (const tToken of tagTokens) {
        const { matches, score } = matchToken(qToken, tToken);
        if (matches && score * 30 > tokenMaxScore) {
          tokenMaxScore = score * 30;
          attributeMatched = 'Tags';
        }
      }

      // Check Description tokens
      for (const dToken of descTokens) {
        const { matches, score } = matchToken(qToken, dToken);
        if (matches && score * 20 > tokenMaxScore) {
          tokenMaxScore = score * 20;
          attributeMatched = 'Description';
        }
      }

      if (tokenMaxScore > 0) {
        totalScore += tokenMaxScore;
        matchedTokensCount.add(qToken);
        if (attributeMatched && !matchedAttributes.includes(attributeMatched)) {
          matchedAttributes.push(attributeMatched);
        }
      }
    }

    // For multi-word queries, reward items matching all or most query tokens
    const matchRatio = matchedTokensCount.size / queryTokens.length;
    if (queryTokens.length > 1) {
      if (matchRatio === 1) {
        totalScore += 50; // Matched all words
      } else if (matchRatio >= 0.65) {
        totalScore += 20;
      } else {
        // Did not match enough tokens of the query
        totalScore *= 0.3;
      }
    }

    if (totalScore >= 20) {
      results.push({
        item,
        score: Math.round(totalScore),
        matchedAttributes
      });
    }
  }

  // Sort by score descending
  results.sort((a, b) => b.score - a.score);

  return results;
}
