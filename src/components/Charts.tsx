import React from 'react';
import { View } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { useTheme } from '../theme/ThemeProvider';
import { BodyText, SubtitleText } from './ui';

export interface BarChartDatum {
  label: string;
  value: number;
  secondaryValue?: number;
}

export function SimpleBarChart({
  data,
  emptyLabel = 'Not enough data yet',
  primaryLabel = 'Primary',
  secondaryLabel,
  height = 170,
}: {
  data: BarChartDatum[];
  emptyLabel?: string;
  primaryLabel?: string;
  secondaryLabel?: string;
  height?: number;
}) {
  const { theme } = useTheme();

  if (!data || data.length === 0) {
    return (
      <View style={{ paddingVertical: 20, alignItems: 'center' }}>
        <BodyText muted>{emptyLabel}</BodyText>
      </View>
    );
  }

  const maxVal = Math.max(
    1,
    ...data.map((d) => Math.max(d.value, d.secondaryValue ?? 0))
  );

  const chartWidth = 320;
  const plotHeight = height - 34;
  const slotWidth = chartWidth / data.length;
  const hasSecondary = data.some((d) => typeof d.secondaryValue === 'number');

  return (
    <View>
      <Svg width="100%" height={height} viewBox={`0 0 ${chartWidth} ${height}`}>
        {data.map((item, idx) => {
          const xBase = idx * slotWidth + slotWidth * 0.18;
          const barW = hasSecondary ? slotWidth * 0.28 : slotWidth * 0.62;
          const h1 = Math.max(2, (item.value / maxVal) * (plotHeight - 16));
          const y1 = plotHeight - h1;

          const h2 =
            hasSecondary && item.secondaryValue !== undefined
              ? Math.max(2, (item.secondaryValue / maxVal) * (plotHeight - 16))
              : 0;
          const y2 = plotHeight - h2;

          return (
            <G key={`${item.label}-${idx}`}>
              <Rect
                x={xBase}
                y={y1}
                width={barW}
                height={h1}
                rx={4}
                fill={theme.colors.primary}
              />
              {hasSecondary ? (
                <Rect
                  x={xBase + barW + 4}
                  y={y2}
                  width={barW}
                  height={h2}
                  rx={4}
                  fill={theme.colors.accent}
                />
              ) : null}
              <SvgText
                x={idx * slotWidth + slotWidth / 2}
                y={height - 8}
                fontSize={10}
                fill={theme.colors.textSecondary}
                textAnchor="middle"
              >
                {item.label.slice(0, 8)}
              </SvgText>
            </G>
          );
        })}
      </Svg>

      <View style={{ flexDirection: 'row', gap: 16, marginTop: 4 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: theme.colors.primary }} />
          <SubtitleText small>{primaryLabel}</SubtitleText>
        </View>
        {hasSecondary && secondaryLabel ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: theme.colors.accent }} />
            <SubtitleText small>{secondaryLabel}</SubtitleText>
          </View>
        ) : null}
      </View>
    </View>
  );
}
