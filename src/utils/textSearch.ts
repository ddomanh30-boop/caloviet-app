import { VIETNAMESE_FOODS } from '../data/vietnameseFoods';
import { FoodCategory, VietnameseFoodItem } from '../types';

export function normalizeVietnamese(input: string): string {
  return input
    .toLowerCase()
    .replace(/đ/g, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function searchVietnameseFoods(
  query: string,
  category: 'all' | 'favorites' | FoodCategory,
  favoriteIds: string[],
  customFoods: VietnameseFoodItem[] = [],
  managedFoods: VietnameseFoodItem[] = []
): VietnameseFoodItem[] {
  const normalizedQuery = normalizeVietnamese(query);
  const allFoods = [...customFoods, ...managedFoods, ...VIETNAMESE_FOODS];

  return allFoods.filter((food) => {
    if (category === 'favorites') {
      if (!favoriteIds.includes(food.id)) return false;
    } else if (category !== 'all' && food.category !== category) {
      return false;
    }

    if (!normalizedQuery) return true;

    const haystacks = [
      normalizeVietnamese(food.name),
      ...food.aliases.map((a) => normalizeVietnamese(a)),
      normalizeVietnamese(food.description),
    ];

    if (haystacks.some((h) => h.includes(normalizedQuery))) {
      return true;
    }

    const queryTokens = normalizedQuery.split(' ').filter(Boolean);
    const combined = haystacks.join(' ');
    return queryTokens.every((tok) => combined.includes(tok));
  });
}
