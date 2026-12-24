import React, { useMemo, useState } from 'react';
import {
  FlatList,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { CustomFoodModal } from '../components/CustomFoodModal';
import { useAppConfig } from '../context/AppConfigContext';
import { FOOD_CATEGORY_LABELS, VIETNAMESE_FOODS } from '../data/vietnameseFoods';
import { COLORS, SHADOW } from '../theme/colors';
import { FoodCategory, VietnameseFoodItem } from '../types';
import { confirmAction } from '../utils/dialog';
import { searchVietnameseFoods } from '../utils/textSearch';

interface FoodLibraryScreenProps {
  favoriteFoodIds: string[];
  customFoods: VietnameseFoodItem[];
  managedFoods?: VietnameseFoodItem[];
  onToggleFavoriteFood: (foodId: string) => void;
  onSelectFood: (food: VietnameseFoodItem) => void;
  onAddCustomFood: (food: VietnameseFoodItem) => void;
  onDeleteCustomFood: (foodId: string) => void;
}

const CATEGORIES: Array<'all' | 'custom' | 'favorites' | FoodCategory> = [
  'all',
  'custom',
  'favorites',
  'rice_noodle',
  'diet_protein',
  'western',
  'drink',
  'snack_fruit',
  'side_veg',
];

type CalorieFilter = 'all' | 'low' | 'mid' | 'high';

const CALORIE_FILTERS: Array<{ key: CalorieFilter; label: string }> = [
  { key: 'all', label: 'Mọi mức calo' },
  { key: 'low', label: 'Ít calo (<300)' },
  { key: 'mid', label: 'Vừa (300–550)' },
  { key: 'high', label: 'Nhiều calo (>550)' },
];

export function FoodLibraryScreen({
  favoriteFoodIds,
  customFoods,
  managedFoods = [],
  onToggleFavoriteFood,
  onSelectFood,
  onAddCustomFood,
  onDeleteCustomFood,
}: FoodLibraryScreenProps) {
  const { theme } = useAppConfig();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'all' | 'favorites' | FoodCategory>('all');
  const [calorieFilter, setCalorieFilter] = useState<CalorieFilter>('all');
  const [customModalOpen, setCustomModalOpen] = useState(false);

  const totalCount = VIETNAMESE_FOODS.length + customFoods.length + managedFoods.length;

  const results = useMemo(() => {
    const base = searchVietnameseFoods(query, category, favoriteFoodIds, customFoods, managedFoods);
    if (calorieFilter === 'low') return base.filter((f) => f.calories < 300);
    if (calorieFilter === 'mid') return base.filter((f) => f.calories >= 300 && f.calories <= 550);
    if (calorieFilter === 'high') return base.filter((f) => f.calories > 550);
    return base;
  }, [query, category, calorieFilter, favoriteFoodIds, customFoods, managedFoods]);

  const renderItem = ({ item }: { item: VietnameseFoodItem }) => {
    const isFav = favoriteFoodIds.includes(item.id);
    const isCustom = item.category === 'custom';

    return (
      <View style={[styles.foodCard, SHADOW.card]}>
        <Text style={styles.foodEmoji}>{item.emoji}</Text>

        <View style={styles.foodInfo}>
          <View style={styles.foodTitleRow}>
            <Text style={styles.foodName} numberOfLines={1}>
              {item.name}
            </Text>
            <View style={styles.rightIcons}>
              <TouchableOpacity
                onPress={() => onToggleFavoriteFood(item.id)}
                hitSlop={8}
              >
                <Ionicons
                  name={isFav ? 'star' : 'star-outline'}
                  size={18}
                  color={isFav ? COLORS.warning : COLORS.textMuted}
                />
              </TouchableOpacity>
              {isCustom && (
                <TouchableOpacity
                  onPress={() =>
                    confirmAction({
                      title: 'Xóa món tự tạo?',
                      message: `Bạn muốn xóa "${item.name}" khỏi Món của tôi?`,
                      confirmText: 'Xóa',
                      destructive: true,
                      onConfirm: () => onDeleteCustomFood(item.id),
                    })
                  }
                  hitSlop={8}
                >
                  <Ionicons name="trash-outline" size={17} color={COLORS.danger} />
                </TouchableOpacity>
              )}
            </View>
          </View>

          <Text style={styles.foodDesc} numberOfLines={1}>
            {item.unitLabel} (~{item.defaultGrams}g) · {item.description}
          </Text>

          <View style={styles.metaRow}>
            <Text style={[styles.kcalText, { color: theme.primaryDark }]}>
              {item.calories} kcal
            </Text>
            <Text style={styles.macroText}>
              P {item.protein}g · C {item.carbs}g · F {item.fat}g
            </Text>
            {item.oilSensitive && (
              <View style={styles.oilTag}>
                <Text style={styles.oilTagText}>Chỉnh dầu</Text>
              </View>
            )}
          </View>
        </View>

        <TouchableOpacity
          style={[styles.addBtn, { backgroundColor: theme.primary }]}
          onPress={() => onSelectFood(item)}
          activeOpacity={0.8}
        >
          <Ionicons name="add" size={20} color="#FFFFFF" />
        </TouchableOpacity>
      </View>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <View style={[styles.topSection, { backgroundColor: theme.background }]}>
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.title, { color: theme.text }]}>
              Kho {totalCount} món Việt &amp; Âu
            </Text>
            <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
              Tìm có dấu/không dấu (VD: “pho bo”, “steak”, “salad”)
            </Text>
          </View>
          <TouchableOpacity
            style={[styles.createBtn, { backgroundColor: theme.primary }]}
            onPress={() => setCustomModalOpen(true)}
          >
            <Ionicons name="add" size={16} color="#FFFFFF" />
            <Text style={styles.createBtnText}>Tạo món của tôi</Text>
          </TouchableOpacity>
        </View>

        {/* Search bar */}
        <View style={styles.searchBox}>
          <Ionicons name="search" size={18} color={COLORS.textMuted} />
          <TextInput
            style={styles.searchInput}
            value={query}
            onChangeText={setQuery}
            placeholder="Tìm tên món ăn hoặc đồ uống..."
            placeholderTextColor={COLORS.textMuted}
            returnKeyType="search"
          />
          {query.length > 0 && (
            <TouchableOpacity onPress={() => setQuery('')} hitSlop={8}>
              <Ionicons name="close-circle" size={18} color={COLORS.textMuted} />
            </TouchableOpacity>
          )}
        </View>

        {/* Category pills */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.categoryScroll}
        >
          {CATEGORIES.map((cat) => {
            const active = category === cat;
            return (
              <TouchableOpacity
                key={cat}
                style={[
                  styles.catChip,
                  active && { backgroundColor: theme.primary, borderColor: theme.primary },
                ]}
                onPress={() => setCategory(cat)}
              >
                <Text style={[styles.catText, active && styles.catTextActive]}>
                  {FOOD_CATEGORY_LABELS[cat]}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Calorie filter pills */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.calorieScroll}
        >
          {CALORIE_FILTERS.map((cf) => {
            const active = calorieFilter === cf.key;
            return (
              <TouchableOpacity
                key={cf.key}
                style={[
                  styles.calChip,
                  {
                    backgroundColor: active ? theme.primarySoft : theme.surface,
                    borderColor: active ? theme.primary : theme.border,
                  },
                ]}
                onPress={() => setCalorieFilter(cf.key)}
              >
                <Text
                  style={[
                    styles.calChipText,
                    { color: active ? theme.primaryDark : theme.textSecondary },
                  ]}
                >
                  {cf.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <FlatList
        data={results}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <Text style={styles.countText}>Hiển thị {results.length} món</Text>
        }
        ListEmptyComponent={
          <View style={styles.emptyWrap}>
            <Text style={styles.emptyEmoji}>🔍</Text>
            <Text style={styles.emptyTitle}>
              {category === 'custom'
                ? 'Bạn chưa tạo món riêng nào'
                : 'Không tìm thấy món phù hợp'}
            </Text>
            <Text style={styles.emptySub}>
              {category === 'custom'
                ? 'Bấm “+ Tạo món của tôi” ở góc trên để lưu công thức hoặc đồ ăn quen thuộc.'
                : 'Thử đổi từ khóa ngắn hơn hoặc dùng tab Scan AI để nhập món tự do.'}
            </Text>
          </View>
        }
      />

      <CustomFoodModal
        visible={customModalOpen}
        onClose={() => setCustomModalOpen(false)}
        onSave={onAddCustomFood}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  topSection: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 10,
    backgroundColor: COLORS.background,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 12,
  },
  title: {
    fontSize: 21,
    fontWeight: '800',
    color: COLORS.text,
  },
  subtitle: {
    fontSize: 11.5,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  createBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 11,
  },
  createBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    paddingHorizontal: 12,
    height: 44,
    marginBottom: 12,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: COLORS.text,
    fontWeight: '500',
  },
  categoryScroll: {
    gap: 8,
    paddingRight: 16,
  },
  catChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  catChipActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  catText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  catTextActive: {
    color: '#FFFFFF',
  },
  calorieScroll: {
    gap: 6,
    paddingTop: 8,
    paddingBottom: 2,
  },
  calChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  calChipText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 28,
  },
  countText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textMuted,
    marginBottom: 8,
    marginTop: 2,
  },
  foodCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: 15,
    padding: 12,
    marginBottom: 9,
    gap: 10,
  },
  foodEmoji: {
    fontSize: 28,
  },
  foodInfo: {
    flex: 1,
  },
  foodTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  rightIcons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  foodName: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.text,
  },
  foodDesc: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 5,
  },
  kcalText: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.primaryDark,
  },
  macroText: {
    fontSize: 11,
    color: COLORS.textMuted,
    fontWeight: '600',
  },
  oilTag: {
    backgroundColor: COLORS.warningSoft,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 6,
  },
  oilTagText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#92400E',
  },
  addBtn: {
    width: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyWrap: {
    alignItems: 'center',
    paddingVertical: 48,
    paddingHorizontal: 20,
  },
  emptyEmoji: {
    fontSize: 34,
    marginBottom: 8,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.text,
  },
  emptySub: {
    fontSize: 13,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: 4,
    lineHeight: 19,
  },
});
