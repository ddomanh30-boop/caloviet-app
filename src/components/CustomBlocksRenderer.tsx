import React from 'react';
import {
  Image,
  Linking,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useAppConfig } from '../context/AppConfigContext';
import { SHADOW } from '../theme/colors';
import { CmsScreenKey, CustomCmsBlock, TabKey } from '../types';

interface CustomBlocksRendererProps {
  screen: CmsScreenKey;
  position: 'top' | 'bottom';
  onNavigateTab?: (tab: TabKey) => void;
}

function resolveImageUrl(raw: string | undefined, backendUrl: string): string | null {
  const clean = (raw || '').trim();
  if (!clean) return null;
  if (/^(https?:|data:|file:)/i.test(clean)) return clean;
  const base = backendUrl.replace(/\/+$/, '');
  return `${base}${clean.startsWith('/') ? '' : '/'}${clean}`;
}

export function CustomBlocksRenderer({
  screen,
  position,
  onNavigateTab,
}: CustomBlocksRendererProps) {
  const { config, theme, backendUrl } = useAppConfig();
  const blocks = (config.customBlocks || []).filter(
    (b) => b.enabled !== false && b.screen === screen && b.position === position
  );

  if (blocks.length === 0) return null;

  const handleAction = (block: CustomCmsBlock) => {
    const act = block.ctaAction;
    if (!act || act === 'none') return;
    if (act === 'url' && block.ctaUrl) {
      Linking.openURL(block.ctaUrl).catch(() => {});
      return;
    }
    if (
      onNavigateTab &&
      (act === 'home' ||
        act === 'progress' ||
        act === 'scan' ||
        act === 'formCheck' ||
        act === 'profile')
    ) {
      onNavigateTab(act);
    }
  };

  return (
    <View style={styles.wrap}>
      {blocks.map((block) => {
        const bg = block.bgColor?.trim() || (block.type === 'cta' ? theme.primary : theme.surface);
        const fg = block.textColor?.trim() || (block.type === 'cta' ? '#FFFFFF' : theme.text);
        const subFg = block.type === 'cta' ? '#F8FAFC' : theme.textSecondary;
        const imgUri = resolveImageUrl(block.imageUrl, backendUrl);
        const imgH = Math.max(80, Math.min(360, Number(block.imageHeight) || 150));

        if (block.type === 'cta') {
          return (
            <TouchableOpacity
              key={block.id}
              style={[
                styles.ctaBtn,
                {
                  backgroundColor: bg,
                  borderRadius: theme.buttonRadius,
                },
              ]}
              onPress={() => handleAction(block)}
              activeOpacity={0.85}
            >
              <Text style={[styles.ctaBtnText, { color: fg }]}>
                {block.icon ? `${block.icon} ` : ''}
                {block.title || block.ctaText || 'Xem ngay'}
              </Text>
            </TouchableOpacity>
          );
        }

        if (block.type === 'image') {
          return (
            <TouchableOpacity
              key={block.id}
              disabled={!block.ctaAction || block.ctaAction === 'none'}
              onPress={() => handleAction(block)}
              activeOpacity={0.9}
              style={[
                styles.imageCard,
                SHADOW.card,
                { borderRadius: theme.cardRadius, borderColor: theme.border, backgroundColor: bg },
              ]}
            >
              {imgUri ? (
                <Image
                  source={{ uri: imgUri }}
                  style={{ width: '100%', height: imgH }}
                  resizeMode="cover"
                />
              ) : (
                <View style={[styles.imgPlaceholder, { height: 110, backgroundColor: theme.surfaceAlt }]}>
                  <Text style={{ color: theme.textMuted, fontSize: 12 }}>Chưa gắn ảnh</Text>
                </View>
              )}
              {block.title ? (
                <Text style={[styles.imageCaption, { color: fg }]}>
                  {block.icon ? `${block.icon} ` : ''}
                  {block.title}
                </Text>
              ) : null}
            </TouchableOpacity>
          );
        }

        return (
          <View
            key={block.id}
            style={[
              styles.card,
              SHADOW.card,
              {
                backgroundColor: bg,
                borderColor: theme.border,
                borderRadius: theme.cardRadius,
              },
            ]}
          >
            {imgUri ? (
              <Image
                source={{ uri: imgUri }}
                style={{
                  width: '100%',
                  height: imgH,
                  borderRadius: Math.max(8, theme.buttonRadius - 2),
                  marginBottom: 10,
                }}
                resizeMode="cover"
              />
            ) : null}
            <View style={styles.row}>
              {block.icon ? <Text style={styles.icon}>{block.icon}</Text> : null}
              <View style={{ flex: 1 }}>
                {block.title ? (
                  <Text style={[styles.title, { color: fg }]}>{block.title}</Text>
                ) : null}
                {block.body ? (
                  <Text style={[styles.body, { color: subFg }]}>{block.body}</Text>
                ) : null}
              </View>
            </View>
            {block.ctaText ? (
              <TouchableOpacity
                style={[
                  styles.inlineCta,
                  { backgroundColor: theme.primary, borderRadius: theme.buttonRadius },
                ]}
                onPress={() => handleAction(block)}
              >
                <Text style={styles.inlineCtaText}>{block.ctaText}</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 10,
    marginVertical: 8,
  },
  card: {
    borderWidth: 1,
    padding: 13,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  icon: {
    fontSize: 22,
    lineHeight: 26,
  },
  title: {
    fontSize: 14,
    fontWeight: '800',
  },
  body: {
    fontSize: 12.5,
    lineHeight: 18,
    marginTop: 3,
  },
  inlineCta: {
    marginTop: 10,
    paddingVertical: 9,
    paddingHorizontal: 14,
    alignSelf: 'flex-start',
  },
  inlineCtaText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '700',
  },
  imageCard: {
    borderWidth: 1,
    overflow: 'hidden',
  },
  imgPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  imageCaption: {
    fontSize: 12.5,
    fontWeight: '700',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  ctaBtn: {
    paddingVertical: 13,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaBtnText: {
    fontSize: 14,
    fontWeight: '800',
  },
});
